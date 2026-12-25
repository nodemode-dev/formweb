use formweb_model::{advanced::subtree, Node, Site};
use serde_json::{Map, Value};
use std::collections::{BTreeMap, BTreeSet};

type Nodes = BTreeMap<String, Node>;

fn map_mut<'a>(extensions: &'a mut BTreeMap<String, Value>, group: &str, field: &str) -> Option<&'a mut Map<String, Value>> {
    extensions.get_mut(group)?.get_mut(field)?.as_object_mut()
}

fn field_name(node: &Node) -> Option<&str> {
    if !["input", "select", "textarea"].contains(&node.tag.as_str()) || node.attrs.contains_key("disabled") { return None; }
    node.attrs.get("name").map(String::as_str)
}

/// Takes out what other elements' entries say about an element this change removed: a list's empty state, a behavior's
/// target, track or overlay, a form rule, a component property or variant patch. A reference to an element that never
/// existed is left for validation to refuse.
pub fn prune(site: &mut Site, before: &Nodes) {
    let removed: Vec<&Node> = before.values().filter(|node| !site.nodes.contains_key(&node.id)).collect();
    if removed.is_empty() { return; }
    let fields: BTreeSet<&str> = removed.iter().filter_map(|node| field_name(node)).collect();
    let forms: Vec<String> = if fields.is_empty() { vec![] } else { site.extensions.get("forms").and_then(|g| g.get("forms")).and_then(Value::as_object).map(|m| m.keys().cloned().collect()).unwrap_or_default() };
    for form in forms {
        let held: BTreeSet<String> = subtree(site, &form).iter().filter_map(|id| site.nodes.get(id)).filter_map(field_name).map(String::from).collect();
        if let Some(rules) = map_mut(&mut site.extensions, "forms", "forms").and_then(|m| m.get_mut(&form)).and_then(|f| f.get_mut("constraints")).and_then(Value::as_object_mut) {
            rules.retain(|name, _| held.contains(name) || !fields.contains(name.as_str()));
        }
    }
    let Site { nodes, extensions, .. } = site;
    let lost = |id: &str| !nodes.contains_key(id) && before.contains_key(id);
    let gone = |value: Option<&Value>| value.and_then(Value::as_str).map(lost).unwrap_or(false);
    if let Some(lists) = map_mut(extensions, "cms", "lists") {
        for list in lists.values_mut().filter_map(Value::as_object_mut) { if gone(list.get("emptyNode")) { list.remove("emptyNode"); } }
    }
    let mut dropped: BTreeSet<(&str, String)> = BTreeSet::new();
    if let Some(overlays) = map_mut(extensions, "behaviors", "overlays") {
        overlays.retain(|id, overlay| { let keep = !gone(overlay.get("node")); if !keep { dropped.insert(("overlay", id.clone())); } keep });
    }
    if let Some(timelines) = map_mut(extensions, "behaviors", "timelines") {
        timelines.retain(|id, timeline| {
            let Some(tracks) = timeline.get_mut("tracks").and_then(Value::as_array_mut) else { return true };
            tracks.retain(|track| !gone(track.get("node")));
            if tracks.is_empty() { dropped.insert(("timeline", id.clone())); }
            !tracks.is_empty()
        });
    }
    if let Some(entries) = map_mut(extensions, "behaviors", "nodes") {
        let names_dropped = |action: &Value| ["overlay", "timeline"].iter().any(|kind| action.get(*kind).and_then(Value::as_str).map(|id| dropped.contains(&(*kind, id.to_string()))).unwrap_or(false));
        for actions in entries.values_mut().filter_map(|entry| entry.get_mut("actions")).filter_map(Value::as_array_mut) {
            actions.retain(|action| !gone(action.get("target")) && !names_dropped(action));
        }
    }
    let mut props: BTreeSet<(String, String)> = BTreeSet::new();
    if let Some(definitions) = map_mut(extensions, "components", "definitions") {
        for (component, definition) in definitions.iter_mut() {
            if let Some(map) = definition.get_mut("props").and_then(Value::as_object_mut) {
                map.retain(|name, prop| { let keep = !gone(prop.get("target")); if !keep { props.insert((component.clone(), name.clone())); } keep });
            }
            if let Some(variants) = definition.get_mut("variants").and_then(Value::as_object_mut) {
                for patches in variants.values_mut().filter_map(|variant| variant.get_mut("nodes")).filter_map(Value::as_object_mut) { patches.retain(|id, _| !lost(id)); }
            }
        }
    }
    if props.is_empty() { return; }
    if let Some(instances) = map_mut(extensions, "components", "instances") {
        for (id, data) in instances.iter_mut() {
            let Some(component) = nodes.get(id).and_then(|node| node.component_id.as_ref()) else { continue };
            if let Some(values) = data.get_mut("props").and_then(Value::as_object_mut) { values.retain(|name, _| !props.contains(&(component.clone(), name.clone()))); }
        }
    }
}

/// A component's properties, variants and slots work on elements inside its source; a change that would leave one of
/// them without its element is refused with the component's name.
pub fn component_parts(site: &Site, before: &Nodes) -> Result<(), String> {
    let Some(definitions) = site.extensions.get("components").and_then(|g| g.get("definitions")).and_then(Value::as_object) else { return Ok(()) };
    for (id, definition) in definitions {
        let Some(component) = site.components.get(id) else { continue };
        let members = subtree(site, &component.root);
        let inside = |node: &str, part: String| match site.nodes.get(node).or_else(|| before.get(node)) {
            Some(found) if !members.contains(node) => {
                let name = if found.name.is_empty() { &found.id } else { &found.name };
                Err(format!("\"{name}\" has to stay inside the component \"{}\": {part}. Take that out of the component first.", component.name))
            }
            _ => Ok(()),
        };
        let part = |field: &str| definition.get(field).and_then(Value::as_object).into_iter().flatten();
        for (name, prop) in part("props") { if let Some(node) = prop.get("target").and_then(Value::as_str) { inside(node, format!("its property \"{name}\" changes this element"))?; } }
        for (name, variant) in part("variants") {
            for node in variant.get("nodes").and_then(Value::as_object).into_iter().flat_map(|m| m.keys()) { inside(node, format!("its variant \"{name}\" changes this element"))?; }
        }
        for (name, slot) in part("slots") { if let Some(node) = slot.get("target").and_then(Value::as_str) { inside(node, format!("its slot \"{name}\" puts content in this element"))?; } }
    }
    Ok(())
}
