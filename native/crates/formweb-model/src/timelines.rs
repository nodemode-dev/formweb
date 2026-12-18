//! Timelines (issue #66 part 3): a main timeline per page and nested timelines owned by a group or component, each a
//! set of per-property keys on elements, played in exported pages by the optional anime.js plugin. They live in the
//! `timelines` extension group as `timelines.<id>`.
use crate::advanced::{keys, maps, node, object, subtree};
use crate::{identifier, safe_style, Site};
use serde_json::Value;
use std::collections::BTreeSet;

pub const PROPS: &[&str] = &[
    "translateX", "translateY", "rotate", "scale", "scaleX", "scaleY", "skewX", "skewY",
    "opacity", "width", "height", "top", "left", "color", "backgroundColor", "borderColor", "borderRadius", "letterSpacing", "filter", "boxShadow",
];
pub const TRANSFORMS: &[&str] = &["translateX", "translateY", "rotate", "scale", "scaleX", "scaleY", "skewX", "skewY"];
pub const TRIGGERS: &[&str] = &["load", "scroll", "view", "click", "hover"];
pub const MAX_TIMELINES: usize = 200;
pub const MAX_TRACKS: usize = 500;
pub const MAX_KEYS: usize = 1000;
pub const MAX_FRAMES: u64 = 36000;
pub const MAX_DEPTH: usize = 8;
pub const MAX_LABELS: usize = 64;
const EASE_NAMES: &[&str] = &["Quad", "Cubic", "Quart", "Quint", "Sine", "Circ", "Expo", "Bounce", "Back", "Elastic"];
const EASE_TYPES: &[&str] = &["in", "out", "inOut", "outIn"];

/// The CSS property a timeline property writes to (transform parts all write `transform`).
pub fn css_name(prop: &str) -> String {
    if TRANSFORMS.contains(&prop) { return "transform".into(); }
    prop.chars().fold(String::new(), |mut out, c| { if c.is_ascii_uppercase() { out.push('-'); out.push(c.to_ascii_lowercase()); } else { out.push(c); } out })
}

fn numbers(text: &str) -> Option<Vec<f64>> {
    if text.trim().is_empty() { return Some(vec![]); }
    text.split(',').map(|part| part.trim().parse::<f64>().ok().filter(|n| n.is_finite())).collect()
}

/// anime.js eases: linear, in/out/inOut/outIn with an optional power, the named eases (Back and Elastic take
/// parameters), steps(n), cubicBezier(x1,y1,x2,y2) and spring(stiffness,damping), which keeps the tween's length.
pub fn ease_ok(ease: &str) -> bool {
    if ease.len() > 64 { return false; }
    let (name, args) = match ease.split_once('(') {
        Some((name, rest)) => match rest.strip_suffix(')') { Some(inner) => match numbers(inner) { Some(v) => (name, Some(v)), None => return false }, None => return false },
        None => (ease, None),
    };
    let count = args.as_ref().map(Vec::len);
    if name == "linear" { return args.is_none(); }
    if EASE_TYPES.contains(&name) { return match args { None => true, Some(v) => v.len() == 1 && (0.1..=10.0).contains(&v[0]) }; }
    if name == "steps" { return matches!(args.as_deref(), Some([n]) if n.fract() == 0.0 && (1.0..=1000.0).contains(n)); }
    if name == "cubicBezier" { return matches!(args.as_deref(), Some([a, _, c, _]) if (0.0..=1.0).contains(a) && (0.0..=1.0).contains(c)); }
    if name == "spring" { return matches!(args.as_deref(), Some([s, d]) if (1.0..=1000.0).contains(s) && (1.0..=100.0).contains(d)); }
    for kind in EASE_TYPES {
        if let Some(rest) = name.strip_prefix(kind) {
            if !EASE_NAMES.contains(&rest) { continue; }
            return match rest { "Back" => count.unwrap_or(0) <= 1, "Elastic" => count.unwrap_or(0) <= 2, _ => args.is_none() } && args.map(|v| v.iter().all(|n| (0.0..=10.0).contains(n))).unwrap_or(true);
        }
    }
    false
}

fn unit_number(value: &str, units: &[&str]) -> bool {
    let body = units.iter().find_map(|u| value.strip_suffix(u)).unwrap_or(value);
    let unit_less = body.len() == value.len();
    !body.is_empty() && body.parse::<f64>().map(|n| n.is_finite() && n.abs() <= 1.0e6).unwrap_or(false) && (unit_less || !units.is_empty())
}

/// A key value: transform parts are a number with their units, the rest must be a safe style for the CSS property.
pub fn value_ok(prop: &str, value: &str) -> bool {
    if value.is_empty() || value.len() > 200 || value != value.trim() { return false; }
    match prop {
        "translateX" | "translateY" => unit_number(value, &["px", "%", "rem", "em", "vw", "vh"]),
        "rotate" | "skewX" | "skewY" => unit_number(value, &["deg", "turn", "rad"]),
        "scale" | "scaleX" | "scaleY" => unit_number(value, &[]),
        "opacity" => value.parse::<f64>().map(|n| (0.0..=1.0).contains(&n)).unwrap_or(false),
        _ => PROPS.contains(&prop) && !value.contains("var(") && safe_style(&css_name(prop), value),
    }
}

pub fn name_ok(name: &str) -> Result<(), String> {
    let count = name.chars().count();
    if count == 0 || count > 64 || name != name.trim() || name.chars().any(|c| c.is_control() || matches!(c, '<' | '>' | '"' | '\\')) { return Err("a timeline or label name has 1 to 64 characters without < > \" or \\".into()); }
    Ok(())
}

fn whole(value: &Value, key: &str, min: u64, max: u64) -> Result<Option<u64>, String> {
    match value.get(key) { None => Ok(None), Some(v) => v.as_u64().filter(|n| (min..=max).contains(n)).map(Some).ok_or_else(|| format!("{key} must be a whole number from {min} to {max}")) }
}
fn flag(value: &Value, key: &str) -> Result<(), String> { if value.get(key).map(Value::is_boolean).unwrap_or(true) { Ok(()) } else { Err(format!("{key} must be true or false")) } }

pub fn frames_of(entry: &Value) -> u64 { entry.get("frames").and_then(Value::as_u64).unwrap_or(60) }

/// The page whose content a timeline animates: its own `page`, or its root's through `parent`.
pub fn page_of<'a>(group: &'a Value, id: &str) -> Option<&'a str> {
    let list = group.get("timelines")?;
    let mut current = id;
    for _ in 0..=MAX_DEPTH {
        let entry = list.get(current)?;
        if let Some(page) = entry.get("page").and_then(Value::as_str) { return Some(page); }
        current = entry.get("parent").and_then(Value::as_str)?;
    }
    None
}

fn trigger(site: &Site, value: &Value, scope: &BTreeSet<String>) -> Result<(), String> {
    keys(value, &["on", "node", "start", "end"])?;
    let on = value.get("on").and_then(Value::as_str).ok_or("trigger.on is required")?;
    if !TRIGGERS.contains(&on) { return Err("trigger.on must be load, scroll, view, click or hover".into()); }
    if let Some(id) = value.get("node") { let id = id.as_str().ok_or("trigger.node must be a node id")?; node(site, id)?; if !scope.contains(id) { return Err("a trigger element must be on the timeline's page".into()); } }
    if matches!(on, "click" | "hover") && value.get("node").is_none() { return Err("a click or hover trigger needs its element".into()); }
    whole(value, "start", 0, 100)?;
    whole(value, "end", 0, 100)?;
    if on != "scroll" && (value.get("start").is_some() || value.get("end").is_some()) { return Err("start and end markers belong to a scroll trigger".into()); }
    Ok(())
}

fn tracks(site: &Site, value: &Value, scope: &BTreeSet<String>, length: u64, total: &mut usize) -> Result<(), String> {
    for (id, props) in maps(value, "tracks")? {
        node(site, id)?;
        if !scope.contains(id) { return Err(format!("the element {id} is outside the timeline's page or group")); }
        *total += 1;
        if *total > MAX_TRACKS { return Err(format!("timelines hold at most {MAX_TRACKS} element rows")); }
        for (prop, list) in object(props)? {
            if !PROPS.contains(&prop.as_str()) { return Err(format!("{prop} is not a timeline property")); }
            let list = list.as_array().ok_or("a property's keys are a list")?;
            if list.is_empty() || list.len() > MAX_KEYS { return Err(format!("a property has 1 to {MAX_KEYS} keys")); }
            let mut last: Option<u64> = None;
            for key in list {
                keys(key, &["frame", "value", "ease"])?;
                let frame = whole(key, "frame", 0, length)?.ok_or("a key needs its frame")?;
                if last.map(|l| frame <= l).unwrap_or(false) { return Err("keys are in frame order, one per frame".into()); }
                last = Some(frame);
                let text = key.get("value").and_then(Value::as_str).ok_or("a key value is text")?;
                if !value_ok(prop, text) { return Err(format!("{text} is not a value for {prop}")); }
                if let Some(ease) = key.get("ease") { if !ease.as_str().map(ease_ok).unwrap_or(false) { return Err("unknown ease".into()); } }
            }
        }
    }
    Ok(())
}

pub fn validate(site: &Site, value: &Value) -> Result<(), String> {
    keys(value, &["timelines"])?;
    let list = maps(value, "timelines")?;
    if list.len() > MAX_TIMELINES { return Err(format!("a site holds at most {MAX_TIMELINES} timelines")); }
    let mut pages = BTreeSet::new();
    let mut owners = BTreeSet::new();
    let mut total = 0;
    for (id, entry) in &list {
        if !identifier(id) { return Err("a timeline id is letters, digits, - and _".into()); }
        keys(entry, &["name", "page", "parent", "owner", "start", "fps", "frames", "loop", "yoyo", "range", "trigger", "labels", "tracks"])?;
        name_ok(entry.get("name").and_then(Value::as_str).ok_or("a timeline needs its name")?)?;
        whole(entry, "fps", 1, 120)?;
        let length = whole(entry, "frames", 1, MAX_FRAMES)?.unwrap_or(60);
        flag(entry, "loop")?;
        flag(entry, "yoyo")?;
        if let Some(range) = entry.get("range") {
            let pair = range.as_array().filter(|r| r.len() == 2).ok_or("range is [start, end]")?;
            let (a, b) = (pair[0].as_u64().ok_or("range frames are whole numbers")?, pair[1].as_u64().ok_or("range frames are whole numbers")?);
            if a >= b || b > length { return Err("a play range runs forward inside the timeline".into()); }
        }
        let scope = match (entry.get("page").and_then(Value::as_str), entry.get("parent").and_then(Value::as_str)) {
            (Some(page), None) => {
                if entry.get("owner").is_some() || entry.get("start").is_some() { return Err("a page's main timeline has no owner or start".into()); }
                let found = site.pages.iter().find(|p| p.id == page).ok_or_else(|| format!("unknown page {page}"))?;
                if !pages.insert(page.to_string()) { return Err("a page has one main timeline".into()); }
                subtree(site, &found.root)
            }
            (None, Some(parent)) => {
                let up = list.iter().find(|(k, _)| k.as_str() == parent).map(|(_, v)| *v).ok_or_else(|| format!("unknown parent timeline {parent}"))?;
                let owner = entry.get("owner").and_then(Value::as_str).ok_or("a nested timeline needs its owner element")?;
                node(site, owner)?;
                if !owners.insert(owner.to_string()) { return Err("an element owns at most one timeline".into()); }
                if entry.get("trigger").is_some() { return Err("a nested timeline plays inside its parent".into()); }
                whole(entry, "start", 0, frames_of(up))?;
                let mut depth = 0;
                let mut current: &str = id;
                loop {
                    let at = list.iter().find(|(k, _)| k.as_str() == current).map(|(_, v)| *v).ok_or("broken timeline parent")?;
                    match at.get("parent").and_then(Value::as_str) { Some(next) => { depth += 1; if depth > MAX_DEPTH || next == id.as_str() { return Err(format!("timelines nest at most {MAX_DEPTH} deep and never in themselves")); } current = next; } None => break }
                }
                let page = page_of(value, id).ok_or("a nested timeline must lead up to a page's main timeline")?;
                let root = site.pages.iter().find(|p| p.id == page).map(|p| p.root.clone()).ok_or("unknown page")?;
                if !subtree(site, &root).contains(owner) { return Err("the owner element must be on the parent timeline's page".into()); }
                subtree(site, owner)
            }
            _ => return Err("a timeline has a page (main) or a parent and owner (nested)".into()),
        };
        if let Some(found) = entry.get("trigger") { trigger(site, found, &scope)?; }
        let labels = maps(entry, "labels")?;
        if labels.len() > MAX_LABELS { return Err(format!("a timeline holds at most {MAX_LABELS} labels")); }
        for (name, frame) in labels { name_ok(name)?; if !frame.as_u64().map(|f| f <= length).unwrap_or(false) { return Err("a label sits on a frame of its timeline".into()); } }
        tracks(site, entry, &scope, length, &mut total)?;
    }
    Ok(())
}
