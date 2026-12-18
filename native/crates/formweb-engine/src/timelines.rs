// Timeline commands (issue #66 part 3): the `timelines` group holds a main timeline per page and nested timelines
// owned by a group or component. Each command is one undo step; gestures in the window send one command or one batch.
use super::string;
use formweb_model::advanced::subtree;
use formweb_model::timelines::{ease_ok, frames_of, name_ok, page_of, value_ok, MAX_FRAMES, PROPS, TRIGGERS};
use formweb_model::{identifier, Site};
use serde_json::{json, Map, Value};
use std::collections::BTreeSet;

fn list(site: &mut Site) -> Result<&mut Map<String, Value>, String> {
    site.extensions.entry("timelines".into()).or_insert_with(|| json!({})).as_object_mut().ok_or("timelines must be an object")?
        .entry("timelines").or_insert_with(|| json!({})).as_object_mut().ok_or_else(|| "timelines.timelines must be an object".into())
}

fn read<'a>(site: &'a Site, id: &str) -> Result<&'a Value, String> {
    site.extensions.get("timelines").and_then(|g| g.get("timelines")).and_then(|t| t.get(id)).ok_or_else(|| format!("unknown timeline {id}"))
}

fn entry<'a>(site: &'a mut Site, id: &str) -> Result<&'a mut Map<String, Value>, String> {
    list(site)?.get_mut(id).and_then(Value::as_object_mut).ok_or_else(|| format!("unknown timeline {id}"))
}

fn frame(params: &Value, key: &str, max: u64) -> Result<u64, String> {
    params.get(key).and_then(Value::as_u64).filter(|f| *f <= max).ok_or_else(|| format!("{key} must be a whole frame from 0 to {max}"))
}

fn whole(value: &Value, min: u64, max: u64, key: &str) -> Result<u64, String> {
    value.as_u64().filter(|n| (min..=max).contains(n)).ok_or_else(|| format!("{key} must be a whole number from {min} to {max}"))
}

fn free_id(site: &Site) -> String {
    let taken: BTreeSet<String> = site.extensions.get("timelines").and_then(|g| g.get("timelines")).and_then(Value::as_object).map(|m| m.keys().cloned().collect()).unwrap_or_default();
    (1..).map(|n| format!("timeline-{n}")).find(|id| !taken.contains(id)).unwrap()
}

fn main_of(site: &Site, page: &str) -> Option<String> {
    site.extensions.get("timelines")?.get("timelines")?.as_object()?.iter().find(|(_, v)| v.get("page").and_then(Value::as_str) == Some(page)).map(|(k, _)| k.clone())
}

fn page_of_node(site: &Site, id: &str) -> Option<String> {
    site.pages.iter().find(|p| subtree(site, &p.root).contains(id)).map(|p| p.id.clone())
}

fn prop<'a>(params: &'a Value) -> Result<&'a str, String> {
    let name = string(params, "prop")?;
    if !PROPS.contains(&name) { return Err(format!("{name} is not a timeline property")); }
    Ok(name)
}

fn keys_mut<'a>(site: &'a mut Site, timeline: &str, node: &str, prop: &str) -> Result<&'a mut Vec<Value>, String> {
    let tracks = entry(site, timeline)?.entry("tracks").or_insert_with(|| json!({})).as_object_mut().ok_or("tracks must be an object")?;
    let props = tracks.entry(node).or_insert_with(|| json!({})).as_object_mut().ok_or("a track must be an object")?;
    props.entry(prop).or_insert_with(|| json!([])).as_array_mut().ok_or_else(|| "keys must be a list".into())
}

fn tidy(site: &mut Site, timeline: &str, node: &str) -> Result<(), String> {
    let found = entry(site, timeline)?;
    if let Some(tracks) = found.get_mut("tracks").and_then(Value::as_object_mut) {
        if let Some(props) = tracks.get_mut(node).and_then(Value::as_object_mut) { props.retain(|_, v| v.as_array().map(|a| !a.is_empty()).unwrap_or(false)); }
    }
    Ok(())
}

fn put_key(list: &mut Vec<Value>, at: u64, value: Option<&str>, ease: Option<&Value>) -> Result<(), String> {
    let index = list.iter().position(|k| k.get("frame").and_then(Value::as_u64).map(|f| f >= at).unwrap_or(false));
    let existing = index.filter(|i| list[*i].get("frame").and_then(Value::as_u64) == Some(at));
    let mut key = match existing { Some(i) => list[i].clone(), None => json!({"frame": at}) };
    if let Some(value) = value { key["value"] = json!(value); }
    if key.get("value").is_none() { return Err("a new key needs its value".into()); }
    match ease { Some(Value::Null) => { key.as_object_mut().unwrap().remove("ease"); } Some(found) => { key["ease"] = found.clone(); } None => {} }
    match (existing, index) { (Some(i), _) => list[i] = key, (None, Some(i)) => list.insert(i, key), (None, None) => list.push(key) }
    Ok(())
}

fn check_key(prop: &str, value: Option<&str>, ease: Option<&Value>) -> Result<(), String> {
    if let Some(v) = value { if !value_ok(prop, v) { return Err(format!("{v} is not a value for {prop}")); } }
    if let Some(e) = ease { if !e.is_null() && !e.as_str().map(ease_ok).unwrap_or(false) { return Err("unknown ease; use linear, inOutQuad, outBack(1.7), steps(4), cubicBezier(.2,.8,.2,1), spring(100,10) and the like".into()); } }
    Ok(())
}

fn trigger(site: &Site, value: &Value) -> Result<Value, String> {
    let on = value.get("on").and_then(Value::as_str).ok_or("trigger.on is required")?;
    if !TRIGGERS.contains(&on) { return Err("trigger.on must be load, scroll, view, click or hover".into()); }
    let mut out = json!({"on": on});
    if let Some(node) = value.get("node").and_then(Value::as_str) { if !site.nodes.contains_key(node) { return Err(format!("unknown node {node}")); } out["node"] = json!(node); }
    if on == "scroll" { for key in ["start", "end"] { if let Some(v) = value.get(key) { out[key] = json!(whole(v, 0, 100, key)?); } } }
    Ok(out)
}

fn descendants(site: &Site, id: &str) -> Vec<String> {
    let all = site.extensions.get("timelines").and_then(|g| g.get("timelines")).and_then(Value::as_object).cloned().unwrap_or_default();
    let mut out = vec![id.to_string()];
    let mut index = 0;
    while index < out.len() {
        let current = out[index].clone();
        out.extend(all.iter().filter(|(_, v)| v.get("parent").and_then(Value::as_str) == Some(current.as_str())).map(|(k, _)| k.clone()));
        index += 1;
    }
    out
}

pub fn apply(site: &mut Site, command: &str, params: &Value) -> Result<(), String> {
    match command {
        "timeline.create" => {
            let id = match params.get("id") { Some(v) => v.as_str().filter(|s| identifier(s)).ok_or("id is letters, digits, - and _")?.to_string(), None => free_id(site) };
            if read(site, &id).is_ok() { return Err(format!("a timeline {id} already exists")); }
            let mut made = json!({"name": params.get("name").and_then(Value::as_str).unwrap_or("Main"), "fps": 30, "frames": 60});
            name_ok(made["name"].as_str().unwrap())?;
            if let Some(owner) = params.get("owner").and_then(Value::as_str) {
                if !site.nodes.contains_key(owner) { return Err(format!("unknown node {owner}")); }
                let parent = match params.get("parent").and_then(Value::as_str) { Some(p) => p.to_string(), None => page_of_node(site, owner).and_then(|p| main_of(site, &p)).ok_or("make the page's main timeline first")? };
                let length = frames_of(read(site, &parent)?);
                made["parent"] = json!(parent);
                made["owner"] = json!(owner);
                made["start"] = json!(params.get("start").map(|v| whole(v, 0, length, "start")).transpose()?.unwrap_or(0));
                if params.get("name").is_none() { made["name"] = json!(Some(site.nodes[owner].name.clone()).filter(|n| name_ok(n).is_ok()).unwrap_or_else(|| "Clip".into())); }
            } else {
                let page = string(params, "page")?;
                if !site.pages.iter().any(|p| p.id == page) { return Err(format!("unknown page {page}")); }
                if main_of(site, page).is_some() { return Err("this page already has its main timeline".into()); }
                made["page"] = json!(page);
                made["trigger"] = json!({"on": "load"});
            }
            if let Some(fps) = params.get("fps") { made["fps"] = json!(whole(fps, 1, 120, "fps")?); }
            if let Some(frames) = params.get("frames") { made["frames"] = json!(whole(frames, 1, MAX_FRAMES, "frames")?); }
            list(site)?.insert(id, made);
        }
        "timeline.update" => {
            let id = string(params, "id")?;
            let current = read(site, id)?.clone();
            let patch = params.get("patch").and_then(Value::as_object).ok_or("patch must be an object")?.clone();
            let nested = current.get("parent").is_some();
            let mut next = current.as_object().cloned().unwrap_or_default();
            for (key, value) in &patch {
                match key.as_str() {
                    "name" => { let name = value.as_str().ok_or("name must be text")?; name_ok(name)?; next.insert(key.clone(), json!(name)); }
                    "fps" => { next.insert(key.clone(), json!(whole(value, 1, 120, "fps")?)); }
                    "frames" => {
                        let length = whole(value, 1, MAX_FRAMES, "frames")?;
                        let last = current.get("tracks").and_then(Value::as_object).into_iter().flat_map(|t| t.values()).filter_map(Value::as_object).flat_map(|p| p.values()).filter_map(Value::as_array).flat_map(|a| a.iter()).filter_map(|k| k.get("frame").and_then(Value::as_u64)).max().unwrap_or(0);
                        if last > length { return Err(format!("keys sit up to frame {last}; move them before shortening the timeline")); }
                        next.insert(key.clone(), json!(length));
                        if next.get("range").and_then(|r| r.get(1)).and_then(Value::as_u64).map(|b| b > length).unwrap_or(false) { next.remove("range"); }
                    }
                    "loop" | "yoyo" => { next.insert(key.clone(), json!(value.as_bool().ok_or_else(|| format!("{key} must be true or false"))?)); }
                    "range" => { if value.is_null() { next.remove("range"); } else { next.insert(key.clone(), value.clone()); } }
                    "trigger" => { if nested { return Err("a nested timeline plays inside its parent".into()); } if value.is_null() { next.insert(key.clone(), json!({"on": "load"})); } else { next.insert(key.clone(), trigger(site, value)?); } }
                    "start" => { if !nested { return Err("only a nested timeline has a start in its parent".into()); } let parent = current["parent"].as_str().unwrap_or_default(); let length = frames_of(read(site, parent)?); next.insert(key.clone(), json!(whole(value, 0, length, "start")?)); }
                    _ => return Err(format!("{key} cannot be changed with timeline.update")),
                }
            }
            *entry(site, id)? = next;
        }
        "timeline.delete" => {
            let id = string(params, "id")?;
            read(site, id)?;
            for gone in descendants(site, id) { list(site)?.remove(&gone); }
        }
        "timeline.track.add" => {
            let timeline = string(params, "timeline")?;
            let node = string(params, "node")?;
            if !site.nodes.contains_key(node) { return Err(format!("unknown node {node}")); }
            read(site, timeline)?;
            entry(site, timeline)?.entry("tracks").or_insert_with(|| json!({})).as_object_mut().ok_or("tracks must be an object")?.entry(node).or_insert_with(|| json!({}));
        }
        "timeline.track.remove" => {
            let timeline = string(params, "timeline")?;
            let node = string(params, "node")?;
            let tracks = entry(site, timeline)?.get_mut("tracks").and_then(Value::as_object_mut).ok_or("the timeline has no tracks")?;
            if tracks.remove(node).is_none() { return Err(format!("{node} has no row on this timeline")); }
        }
        "timeline.key.set" => {
            let timeline = string(params, "timeline")?;
            let node = string(params, "node")?;
            let name = prop(params)?;
            if !site.nodes.contains_key(node) { return Err(format!("unknown node {node}")); }
            let at = frame(params, "frame", frames_of(read(site, timeline)?))?;
            let value = params.get("value").map(|v| v.as_str().ok_or("value must be text")).transpose()?;
            check_key(name, value, params.get("ease"))?;
            put_key(keys_mut(site, timeline, node, name)?, at, value, params.get("ease"))?;
        }
        "timeline.key.remove" => {
            let timeline = string(params, "timeline")?;
            let node = string(params, "node")?;
            let name = prop(params)?;
            let at = frame(params, "frame", MAX_FRAMES)?;
            let keys = keys_mut(site, timeline, node, name)?;
            let before = keys.len();
            keys.retain(|k| k.get("frame").and_then(Value::as_u64) != Some(at));
            if keys.len() == before { return Err(format!("no {name} key at frame {at}")); }
            tidy(site, timeline, node)?;
        }
        "timeline.keys.move" => {
            let timeline = string(params, "timeline")?;
            let length = frames_of(read(site, timeline)?);
            let moves = params.get("keys").and_then(Value::as_array).filter(|m| !m.is_empty() && m.len() <= 20000).ok_or("keys is a list of {node, prop, frame, to}")?.clone();
            let mut lifted = vec![];
            let mut targets = BTreeSet::new();
            for item in &moves {
                let node = string(item, "node")?;
                let name = prop(item)?;
                let from = frame(item, "frame", MAX_FRAMES)?;
                let to = frame(item, "to", length)?;
                if !targets.insert((node.to_string(), name.to_string(), to)) { return Err("two keys cannot land on the same frame".into()); }
                let keys = keys_mut(site, timeline, node, name)?;
                let at = keys.iter().position(|k| k.get("frame").and_then(Value::as_u64) == Some(from)).ok_or_else(|| format!("no {name} key at frame {from}"))?;
                lifted.push((node.to_string(), name.to_string(), to, keys.remove(at)));
            }
            for (node, name, to, mut key) in lifted {
                key["frame"] = json!(to);
                let keys = keys_mut(site, timeline, &node, &name)?;
                keys.retain(|k| k.get("frame").and_then(Value::as_u64) != Some(to));
                let index = keys.iter().position(|k| k.get("frame").and_then(Value::as_u64).map(|f| f > to).unwrap_or(false)).unwrap_or(keys.len());
                keys.insert(index, key);
            }
        }
        "timeline.label.set" => {
            let timeline = string(params, "timeline")?;
            let name = string(params, "name")?;
            name_ok(name)?;
            let at = frame(params, "frame", frames_of(read(site, timeline)?))?;
            let labels = entry(site, timeline)?.entry("labels").or_insert_with(|| json!({})).as_object_mut().ok_or("labels must be an object")?;
            if let Some(old) = params.get("rename").and_then(Value::as_str) { if labels.remove(old).is_none() { return Err(format!("no label {old}")); } }
            labels.insert(name.into(), json!(at));
        }
        "timeline.label.remove" => {
            let timeline = string(params, "timeline")?;
            let name = string(params, "name")?;
            let labels = entry(site, timeline)?.get_mut("labels").and_then(Value::as_object_mut).ok_or("the timeline has no labels")?;
            if labels.remove(name).is_none() { return Err(format!("no label {name}")); }
            if labels.is_empty() { entry(site, timeline)?.remove("labels"); }
        }
        _ => return Err(format!("unknown command {command}")),
    }
    if let Some(found) = params.get("timeline").or_else(|| params.get("id")).and_then(Value::as_str) {
        if let Ok(map) = entry(site, found) { if map.get("tracks").and_then(Value::as_object).map(|t| t.is_empty()).unwrap_or(false) { map.remove("tracks"); } }
    }
    if site.extensions.get("timelines").and_then(|g| g.get("timelines")).and_then(Value::as_object).map(|m| m.is_empty()).unwrap_or(false) { site.extensions.remove("timelines"); }
    Ok(())
}

/// After any change: timelines whose page, owner or parent is gone go too (with their nested ones), and rows, triggers
/// and keys that name a removed element, or one no longer inside the timeline's page or group, are dropped.
pub fn prune(site: &mut Site) {
    let Some(group) = site.extensions.get("timelines").cloned() else { return };
    let Some(all) = group.get("timelines").and_then(Value::as_object) else { return };
    let pages: BTreeSet<String> = site.pages.iter().map(|p| p.id.clone()).collect();
    let mut gone: BTreeSet<String> = BTreeSet::new();
    loop {
        let before = gone.len();
        for (id, entry) in all {
            if gone.contains(id) { continue; }
            let lost = match (entry.get("page").and_then(Value::as_str), entry.get("parent").and_then(Value::as_str)) {
                (Some(page), _) => !pages.contains(page),
                (None, Some(parent)) => gone.contains(parent) || !all.contains_key(parent) || !entry.get("owner").and_then(Value::as_str).map(|o| site.nodes.contains_key(o)).unwrap_or(false),
                _ => false,
            };
            if lost { gone.insert(id.clone()); }
        }
        if gone.len() == before { break; }
    }
    let mut scopes = std::collections::BTreeMap::new();
    for (id, entry) in all {
        if gone.contains(id) { continue; }
        let root = match entry.get("owner").and_then(Value::as_str) { Some(owner) => Some(owner.to_string()), None => page_of(&group, id).and_then(|p| site.pages.iter().find(|x| x.id == p)).map(|p| p.root.clone()) };
        if let Some(root) = root { scopes.insert(id.clone(), subtree(site, &root)); }
    }
    let Some(target) = site.extensions.get_mut("timelines").and_then(|g| g.get_mut("timelines")).and_then(Value::as_object_mut) else { return };
    target.retain(|id, _| !gone.contains(id));
    for (id, entry) in target.iter_mut() {
        let Some(scope) = scopes.get(id) else { continue };
        if let Some(tracks) = entry.get_mut("tracks").and_then(Value::as_object_mut) { tracks.retain(|node, _| scope.contains(node)); if tracks.is_empty() { entry.as_object_mut().unwrap().remove("tracks"); } }
        if entry.get("trigger").and_then(|t| t.get("node")).and_then(Value::as_str).map(|n| !scope.contains(n)).unwrap_or(false) { entry["trigger"] = json!({"on": "load"}); }
    }
    if target.is_empty() { site.extensions.remove("timelines"); }
}
