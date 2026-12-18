// Style sources (issue #66). Each token used on the page is one class, written before the elements' own rules so an
// element's own styles win; its states and breakpoint values follow the same order. An element's own state styles
// come after the element rules.
use formweb_model::{Node, Site, Strings};
use serde_json::{Map, Value};
use std::collections::{BTreeMap, BTreeSet};

fn table<'a>(site: &'a Site, key: &str) -> Option<&'a Map<String, Value>> {
    site.extensions.get("design").and_then(|d| d.get(key)).and_then(Value::as_object)
}

// An element's tokens: its own list, or for a linked instance without one, the list of the element it copies.
pub fn uses(site: &Site, node: &Node) -> Vec<String> {
    let Some(uses) = table(site, "uses") else { return vec![] };
    let list = uses.get(&node.id).or_else(|| node.component_source_id.as_ref().and_then(|source| uses.get(source)));
    let known = table(site, "sources");
    list.and_then(Value::as_array).map(|l| l.iter().filter_map(Value::as_str).filter(|id| known.map(|k| k.contains_key(*id)).unwrap_or(false)).map(String::from).collect()).unwrap_or_default()
}

fn slug(name: &str) -> String {
    let mut out = String::new();
    for c in name.to_lowercase().chars() {
        if c.is_ascii_alphanumeric() { out.push(c); } else if !out.ends_with('-') && !out.is_empty() { out.push('-'); }
    }
    out.trim_end_matches('-').to_string()
}

// One class per token, from its name; a name that gives no class of its own, starts with a digit or with the
// editor's fw- prefix, or repeats another token's class, uses the token id instead.
pub fn class_names(site: &Site) -> BTreeMap<String, String> {
    let mut out = BTreeMap::new();
    let mut taken = BTreeSet::new();
    for (id, source) in table(site, "sources").into_iter().flatten() {
        let base = slug(source.get("name").and_then(Value::as_str).unwrap_or(""));
        let name = if base.is_empty() || base.starts_with(|c: char| c.is_ascii_digit()) || base.starts_with("fw-") || taken.contains(&base) { format!("t-{id}") } else { base };
        taken.insert(name.clone());
        out.insert(id.clone(), name);
    }
    out
}

pub fn attrs(site: &Site, node: &Node, attrs: &mut Strings) {
    let list = uses(site, node);
    if list.is_empty() { return; }
    let names = class_names(site);
    let mut classes: Vec<String> = list.iter().filter_map(|id| names.get(id).cloned()).collect();
    for own in attrs.get("class").map(|c| c.split_whitespace().map(String::from).collect::<Vec<_>>()).unwrap_or_default() {
        if !classes.contains(&own) { classes.push(own); }
    }
    attrs.insert("class".into(), classes.join(" "));
}

// The order tokens are written in: every element's list read as "this one before the next", sorted so each element's
// later token wins; ties go by id, and a loop (two elements listing the same tokens in opposite orders) is broken by id.
pub fn order(site: &Site) -> Vec<String> {
    let mut lists = vec![];
    for node in site.nodes.values() {
        let list = uses(site, node);
        if !list.is_empty() { lists.push(list); }
    }
    let mut ids: BTreeSet<String> = lists.iter().flatten().cloned().collect();
    let mut after: BTreeMap<String, BTreeSet<String>> = BTreeMap::new();
    for list in &lists { for pair in list.windows(2) { if pair[0] != pair[1] { after.entry(pair[1].clone()).or_default().insert(pair[0].clone()); } } }
    let mut out = vec![];
    while !ids.is_empty() {
        let ready = ids.iter().find(|id| after.get(*id).map(|before| before.iter().all(|b| !ids.contains(b))).unwrap_or(true)).cloned();
        let next = ready.unwrap_or_else(|| ids.iter().next().cloned().unwrap());
        ids.remove(&next);
        out.push(next);
    }
    out
}

fn declarations(map: Option<&Value>, extra: &[Option<&Value>]) -> String {
    let mut merged: BTreeMap<String, String> = BTreeMap::new();
    for part in std::iter::once(map).chain(extra.iter().copied()).flatten() {
        for (key, value) in part.as_object().into_iter().flatten() { if let Some(value) = value.as_str() { merged.insert(key.clone(), value.to_string()); } }
    }
    merged.iter().map(|(k, v)| format!("{k}:{v};")).collect()
}

// Rules for one set (a token, a token state or an element state): the base and full-width breakpoints, then a list of
// (breakpoint, rule) for the narrower ones.
fn rules(site: &Site, selector: &str, set: &Value, base: &mut String, media: &mut BTreeMap<String, String>) {
    let wide: Vec<Option<&Value>> = site.breakpoints.iter().filter(|b| b.max_width == 100000).map(|b| set.get("breakpoints").and_then(|m| m.get(&b.id))).collect();
    let text = declarations(set.get("styles"), &wide);
    if !text.is_empty() { base.push_str(&format!("{selector}{{{text}}}\n")); }
    for bp in site.breakpoints.iter().filter(|b| b.max_width < 100000) {
        let text = declarations(set.get("breakpoints").and_then(|m| m.get(&bp.id)), &[]);
        if !text.is_empty() { media.entry(bp.id.clone()).or_default().push_str(&format!("{selector}{{{text}}}\n")); }
    }
}

fn wrap(site: &Site, mut base: String, media: BTreeMap<String, String>) -> String {
    let mut breakpoints: Vec<_> = site.breakpoints.iter().filter(|b| b.max_width < 100000).collect();
    breakpoints.sort_by(|a, b| b.max_width.cmp(&a.max_width));
    for bp in breakpoints { if let Some(inner) = media.get(&bp.id) { base.push_str(&format!("@media(max-width:{}px){{\n{inner}}}\n", bp.max_width)); } }
    base
}

pub fn css(site: &Site) -> String {
    let Some(sources) = table(site, "sources") else { return String::new() };
    let names = class_names(site);
    let (mut base, mut media) = (String::new(), BTreeMap::new());
    for id in order(site) {
        let (Some(source), Some(class)) = (sources.get(&id), names.get(&id)) else { continue };
        rules(site, &format!(".{class}"), source, &mut base, &mut media);
        for (state, set) in source.get("states").and_then(Value::as_object).into_iter().flatten() { rules(site, &format!(".{class}{state}"), set, &mut base, &mut media); }
    }
    wrap(site, base, media)
}

pub fn local_css(site: &Site) -> String {
    let Some(states) = table(site, "localStates") else { return String::new() };
    let (mut base, mut media) = (String::new(), BTreeMap::new());
    for (id, entry) in states {
        if !site.nodes.contains_key(id) { continue; }
        for (state, set) in entry.as_object().into_iter().flatten() { rules(site, &format!("[data-fw-node=\"{id}\"]{state}"), set, &mut base, &mut media); }
    }
    wrap(site, base, media)
}
