// Style source commands (issue #66): tokens in `design.sources`, each element's ordered list in `design.uses`, and an
// element's own state styles in `design.localStates`. Element styles change only through `node.update`, so linked
// instances record their overrides as they do for any other style edit.
use super::{apply as base_apply, string};
use formweb_model::style_sources::{name_ok, MAX_PER_NODE, MAX_SOURCES, STATES};
use formweb_model::{identifier, Site};
use serde_json::{json, Map, Value};
use std::collections::BTreeSet;

fn design(site: &mut Site) -> Result<&mut Map<String, Value>, String> {
    site.extensions.entry("design".into()).or_insert_with(|| json!({})).as_object_mut().ok_or_else(|| "design must be an object".into())
}

fn table<'a>(site: &'a mut Site, key: &str) -> Result<&'a mut Map<String, Value>, String> {
    design(site)?.entry(key).or_insert_with(|| json!({})).as_object_mut().ok_or_else(|| format!("design.{key} must be an object"))
}

fn read<'a>(site: &'a Site, key: &str) -> Option<&'a Map<String, Value>> {
    site.extensions.get("design").and_then(|d| d.get(key)).and_then(Value::as_object)
}

fn source<'a>(site: &'a Site, id: &str) -> Result<&'a Value, String> {
    read(site, "sources").and_then(|s| s.get(id)).ok_or_else(|| format!("unknown token {id}"))
}

fn label(site: &Site, id: &str) -> String {
    source(site, id).ok().and_then(|s| s.get("name")).and_then(Value::as_str).unwrap_or(id).to_string()
}

fn unlocked(site: &Site, id: &str) -> Result<(), String> {
    if source(site, id)?.get("locked").and_then(Value::as_bool) == Some(true) { return Err(format!("The token {} is locked. Unlock it first.", label(site, id))); }
    Ok(())
}

fn uses(site: &Site, node: &str) -> Vec<String> {
    read(site, "uses").and_then(|u| u.get(node)).and_then(Value::as_array).map(|list| list.iter().filter_map(Value::as_str).map(String::from).collect()).unwrap_or_default()
}

fn set_uses(site: &mut Site, node: &str, list: Vec<String>) -> Result<(), String> {
    let map = table(site, "uses")?;
    if list.is_empty() { map.remove(node); } else { map.insert(node.into(), json!(list)); }
    Ok(())
}

fn element(site: &Site, id: &str) -> Result<(), String> {
    if site.nodes.contains_key(id) { Ok(()) } else { Err(format!("unknown node {id}")) }
}

fn taken(site: &Site, name: &str, except: Option<&str>) -> bool {
    let lower = name.to_lowercase();
    read(site, "sources").map(|s| s.iter().any(|(id, v)| Some(id.as_str()) != except && v.get("name").and_then(Value::as_str).map(|n| n.to_lowercase() == lower).unwrap_or(false))).unwrap_or(false)
}

fn new_name(site: &Site, params: &Value, except: Option<&str>) -> Result<String, String> {
    let name = string(params, "name")?.trim().to_string();
    name_ok(&name)?;
    if taken(site, &name, except) { return Err(format!("A token named {name} already exists. Choose another name.")); }
    Ok(name)
}

fn new_id(site: &Site, params: &Value) -> Result<String, String> {
    let have = read(site, "sources");
    if have.map(|s| s.len()).unwrap_or(0) >= MAX_SOURCES { return Err(format!("A site holds at most {MAX_SOURCES} tokens.")); }
    if let Some(id) = params.get("id").and_then(Value::as_str) {
        if !identifier(id) || have.map(|s| s.contains_key(id)).unwrap_or(false) { return Err("token id must be a new identifier".into()); }
        return Ok(id.into());
    }
    (1..=100000).map(|n| format!("token-{n}")).find(|id| !have.map(|s| s.contains_key(id)).unwrap_or(false)).ok_or_else(|| "no free token id".into())
}

fn copy_name(site: &Site, base: &str) -> String {
    let stem: String = base.chars().take(56).collect();
    let first = format!("{stem} copy");
    if !taken(site, &first, None) { return first; }
    (2..10000).map(|n| format!("{stem} copy {n}")).find(|name| !taken(site, name, None)).unwrap_or(first)
}

fn state_of(params: &Value) -> Result<Option<String>, String> {
    match params.get("state") {
        None | Some(Value::Null) => Ok(None),
        Some(Value::String(state)) if state.is_empty() => Ok(None),
        Some(Value::String(state)) if STATES.contains(&state.as_str()) => Ok(Some(state.clone())),
        _ => Err(format!("state is one of {}", STATES.join(", "))),
    }
}

fn merge(target: &mut Value, patch: &Value) -> Result<(), String> {
    if !target.is_object() { *target = json!({}); }
    let map = target.as_object_mut().unwrap();
    for (key, value) in patch.as_object().ok_or("styles must be an object")? {
        if value.is_null() { map.remove(key); } else { map.insert(key.clone(), json!(value.as_str().ok_or("style values must be strings or null")?)); }
    }
    Ok(())
}

fn tidy_set(set: &mut Map<String, Value>) {
    if let Some(breakpoints) = set.get_mut("breakpoints").and_then(Value::as_object_mut) { breakpoints.retain(|_, v| v.as_object().map(|m| !m.is_empty()).unwrap_or(false)); }
    for key in ["styles", "breakpoints", "states"] {
        if set.get(key).and_then(Value::as_object).map(|m| m.is_empty()).unwrap_or(false) { set.remove(key); }
    }
}

// Merges {styles?, breakpoints?} into a set the way node.update merges an element: null removes a property, and a null breakpoint removes that breakpoint's values.
fn patch_set(set: &mut Map<String, Value>, patch: &Value) -> Result<(), String> {
    let patch = patch.as_object().ok_or("patch must be an object")?;
    if patch.keys().any(|k| k != "styles" && k != "breakpoints") { return Err("a token patch holds styles and breakpoints only".into()); }
    if let Some(styles) = patch.get("styles") { merge(set.entry("styles").or_insert_with(|| json!({})), styles)?; }
    if let Some(breakpoints) = patch.get("breakpoints") {
        for (id, values) in breakpoints.as_object().ok_or("breakpoints must be an object")? {
            let target = set.entry("breakpoints").or_insert_with(|| json!({})).as_object_mut().ok_or("breakpoints must be an object")?;
            if values.is_null() { target.remove(id); } else { merge(target.entry(id.clone()).or_insert_with(|| json!({})), values)?; }
        }
    }
    tidy_set(set);
    Ok(())
}

fn tidy(site: &mut Site) {
    let Some(group) = site.extensions.get_mut("design").and_then(Value::as_object_mut) else { return };
    if let Some(states) = group.get_mut("localStates").and_then(Value::as_object_mut) {
        for entry in states.values_mut() { if let Some(map) = entry.as_object_mut() { map.retain(|_, set| set.as_object().map(|s| !s.is_empty()).unwrap_or(false)); } }
        states.retain(|_, entry| entry.as_object().map(|m| !m.is_empty()).unwrap_or(false));
    }
    if let Some(uses) = group.get_mut("uses").and_then(Value::as_object_mut) { uses.retain(|_, list| list.as_array().map(|l| !l.is_empty()).unwrap_or(false)); }
    for key in ["sources", "uses", "localStates"] {
        if group.get(key).and_then(Value::as_object).map(|m| m.is_empty()).unwrap_or(false) { group.remove(key); }
    }
    if group.is_empty() { site.extensions.remove("design"); }
}

fn clear_local(site: &mut Site, node: &str) -> Result<(), String> {
    let current = site.nodes.get(node).ok_or_else(|| format!("unknown node {node}"))?.clone();
    let styles: Map<String, Value> = current.styles.keys().map(|k| (k.clone(), Value::Null)).collect();
    let breakpoints: Map<String, Value> = current.breakpoints.keys().map(|k| (k.clone(), Value::Null)).collect();
    if !styles.is_empty() || !breakpoints.is_empty() { base_apply(site, "node.update", &json!({"id": node, "patch": {"styles": styles, "breakpoints": breakpoints}}))?; }
    Ok(())
}

fn local_states(site: &Site, node: &str) -> Map<String, Value> {
    read(site, "localStates").and_then(|m| m.get(node)).and_then(Value::as_object).cloned().unwrap_or_default()
}

pub fn apply(site: &mut Site, command: &str, params: &Value) -> Result<(), String> {
    match command {
        "stylesource.create" => {
            let name = new_name(site, params, None)?;
            let id = new_id(site, params)?;
            let mut entry = json!({"name": name});
            for key in ["styles", "breakpoints", "states"] { if let Some(value) = params.get(key) { entry[key] = value.clone(); } }
            if let Some(map) = entry.as_object_mut() { tidy_set(map); }
            table(site, "sources")?.insert(id.clone(), entry);
            if let Some(node) = params.get("node").and_then(Value::as_str) { attach(site, node, &id, None)?; }
        }
        "stylesource.rename" => {
            let id = string(params, "id")?;
            unlocked(site, id)?;
            let name = new_name(site, params, Some(id))?;
            table(site, "sources")?.get_mut(id).ok_or("unknown token")?["name"] = json!(name);
        }
        "stylesource.duplicate" => {
            let id = string(params, "id")?.to_string();
            let mut copy = source(site, &id)?.clone();
            let name = if params.get("name").is_some() { new_name(site, params, None)? } else { copy_name(site, &label(site, &id)) };
            let fresh = new_id(site, &json!({}))?;
            copy["name"] = json!(name);
            if let Some(map) = copy.as_object_mut() { map.remove("locked"); }
            table(site, "sources")?.insert(fresh.clone(), copy);
            if let Some(node) = params.get("node").and_then(Value::as_str) {
                element(site, node)?;
                let mut list = uses(site, node);
                let at = list.iter().position(|s| s == &id).ok_or("the element does not use that token")?;
                list[at] = fresh;
                set_uses(site, node, list)?;
            }
        }
        "stylesource.delete" => {
            let id = string(params, "id")?;
            unlocked(site, id)?;
            table(site, "sources")?.remove(id);
            for list in table(site, "uses")?.values_mut() { if let Some(items) = list.as_array_mut() { items.retain(|v| v.as_str() != Some(id)); } }
        }
        "stylesource.lock" => {
            let id = string(params, "id")?;
            let locked = params.get("locked").and_then(Value::as_bool).ok_or("locked must be a boolean")?;
            let entry = table(site, "sources")?.get_mut(id).and_then(Value::as_object_mut).ok_or_else(|| format!("unknown token {id}"))?;
            if locked { entry.insert("locked".into(), json!(true)); } else { entry.remove("locked"); }
        }
        "stylesource.apply" => {
            let node = string(params, "node")?;
            let id = string(params, "id")?;
            source(site, id)?;
            let index = params.get("index").map(|v| v.as_u64().and_then(|n| usize::try_from(n).ok()).ok_or("index must be a nonnegative integer")).transpose()?;
            attach(site, node, id, index)?;
        }
        "stylesource.remove" => {
            let node = string(params, "node")?;
            let id = string(params, "id")?;
            element(site, node)?;
            let mut list = uses(site, node);
            if !list.iter().any(|s| s == id) { return Err("the element does not use that token".into()); }
            list.retain(|s| s != id);
            set_uses(site, node, list)?;
        }
        "stylesource.reorder" => {
            let node = string(params, "node")?;
            element(site, node)?;
            let ids: Vec<String> = serde_json::from_value(params.get("ids").ok_or("ids are required")?.clone()).map_err(|e| e.to_string())?;
            let mut have = uses(site, node);
            let mut wanted = ids.clone();
            have.sort();
            wanted.sort();
            if have != wanted { return Err("ids must list every token of the element once".into()); }
            set_uses(site, node, ids)?;
        }
        "stylesource.detach" => {
            let node = string(params, "node")?.to_string();
            let id = string(params, "id")?.to_string();
            element(site, &node)?;
            let mut list = uses(site, &node);
            if !list.iter().any(|s| s == &id) { return Err("the element does not use that token".into()); }
            let token = source(site, &id)?.clone();
            let current = site.nodes[&node].clone();
            let mut styles = Map::new();
            for (key, value) in token.get("styles").and_then(Value::as_object).into_iter().flatten() { if !current.styles.contains_key(key) { styles.insert(key.clone(), value.clone()); } }
            let mut breakpoints = Map::new();
            for (bp, values) in token.get("breakpoints").and_then(Value::as_object).into_iter().flatten() {
                let own = current.breakpoints.get(bp);
                let kept: Map<String, Value> = values.as_object().into_iter().flatten().filter(|(k, _)| !own.map(|o| o.contains_key(*k)).unwrap_or(false)).map(|(k, v)| (k.clone(), v.clone())).collect();
                if !kept.is_empty() { breakpoints.insert(bp.clone(), Value::Object(kept)); }
            }
            if !styles.is_empty() || !breakpoints.is_empty() { base_apply(site, "node.update", &json!({"id": node, "patch": {"styles": styles, "breakpoints": breakpoints}}))?; }
            if let Some(states) = token.get("states").and_then(Value::as_object) {
                let mut mine = local_states(site, &node);
                for (state, set) in states {
                    let target = mine.entry(state.clone()).or_insert_with(|| json!({})).as_object_mut().ok_or("state styles must be an object")?;
                    let mut fill = json!({});
                    for (key, value) in set.get("styles").and_then(Value::as_object).into_iter().flatten() { if target.get("styles").and_then(|s| s.get(key)).is_none() { fill["styles"][key] = value.clone(); } }
                    for (bp, values) in set.get("breakpoints").and_then(Value::as_object).into_iter().flatten() {
                        for (key, value) in values.as_object().into_iter().flatten() { if target.get("breakpoints").and_then(|b| b.get(bp)).and_then(|b| b.get(key)).is_none() { fill["breakpoints"][bp][key] = value.clone(); } }
                    }
                    patch_set(target, &fill)?;
                }
                table(site, "localStates")?.insert(node.clone(), Value::Object(mine));
            }
            list.retain(|s| s != &id);
            set_uses(site, &node, list)?;
        }
        "stylesource.convert" => {
            let node = string(params, "node")?.to_string();
            element(site, &node)?;
            let name = new_name(site, params, None)?;
            let id = new_id(site, params)?;
            let current = site.nodes[&node].clone();
            let states = local_states(site, &node);
            if current.styles.is_empty() && current.breakpoints.values().all(|b| b.is_empty()) && states.is_empty() { return Err("This element has no local styles to turn into a token.".into()); }
            let mut entry = json!({"name": name, "styles": current.styles, "breakpoints": current.breakpoints, "states": states});
            if let Some(map) = entry.as_object_mut() { tidy_set(map); }
            table(site, "sources")?.insert(id.clone(), entry);
            clear_local(site, &node)?;
            table(site, "localStates")?.remove(&node);
            attach(site, &node, &id, None)?;
        }
        "stylesource.update" => {
            let id = string(params, "id")?.to_string();
            unlocked(site, &id)?;
            let state = state_of(params)?;
            let patch = params.get("patch").ok_or("patch is required")?;
            let entry = table(site, "sources")?.get_mut(&id).and_then(Value::as_object_mut).ok_or("unknown token")?;
            match state {
                None => patch_set(entry, patch)?,
                Some(state) => {
                    let states = entry.entry("states").or_insert_with(|| json!({})).as_object_mut().ok_or("states must be an object")?;
                    let set = states.entry(state.clone()).or_insert_with(|| json!({})).as_object_mut().ok_or("state styles must be an object")?;
                    patch_set(set, patch)?;
                    if set.is_empty() { states.remove(&state); }
                    tidy_set(entry);
                }
            }
        }
        "stylesource.local" => {
            let node = string(params, "node")?.to_string();
            element(site, &node)?;
            let state = state_of(params)?.ok_or("state is required: an element's own base styles change through node.update")?;
            let patch = params.get("patch").ok_or("patch is required")?;
            let mine = table(site, "localStates")?.entry(node.clone()).or_insert_with(|| json!({})).as_object_mut().ok_or("state styles must be an object")?;
            let set = mine.entry(state).or_insert_with(|| json!({})).as_object_mut().ok_or("state styles must be an object")?;
            patch_set(set, patch)?;
        }
        "stylesource.clear" => {
            let state = state_of(params)?;
            match (params.get("id").and_then(Value::as_str), params.get("node").and_then(Value::as_str)) {
                (Some(id), None) => {
                    let id = id.to_string();
                    unlocked(site, &id)?;
                    let entry = table(site, "sources")?.get_mut(&id).and_then(Value::as_object_mut).ok_or("unknown token")?;
                    match state {
                        Some(state) => { if let Some(states) = entry.get_mut("states").and_then(Value::as_object_mut) { states.remove(&state); } tidy_set(entry); }
                        None => { entry.remove("styles"); entry.remove("breakpoints"); entry.remove("states"); }
                    }
                }
                (None, Some(node)) => {
                    let node = node.to_string();
                    element(site, &node)?;
                    match state {
                        Some(state) => { if let Some(mine) = table(site, "localStates")?.get_mut(&node).and_then(Value::as_object_mut) { mine.remove(&state); } }
                        None => { clear_local(site, &node)?; table(site, "localStates")?.remove(&node); }
                    }
                }
                _ => return Err("stylesource.clear takes a token id or a node, not both".into()),
            }
        }
        _ => return Err(format!("unknown command {command}")),
    }
    tidy(site);
    Ok(())
}

fn attach(site: &mut Site, node: &str, id: &str, index: Option<usize>) -> Result<(), String> {
    element(site, node)?;
    let mut list = uses(site, node);
    if list.iter().any(|s| s == id) { return Err(format!("The element already uses {}.", label(site, id))); }
    if list.len() >= MAX_PER_NODE { return Err(format!("An element uses at most {MAX_PER_NODE} tokens.")); }
    let at = index.unwrap_or(list.len());
    if at > list.len() { return Err("index is outside the element's tokens".into()); }
    list.insert(at, id.into());
    set_uses(site, node, list)
}

// After every batch: references to removed elements, tokens and breakpoints go, so removing any of them never leaves
// the design group invalid.
pub fn prune(site: &mut Site) {
    if site.extensions.get("design").map(|d| d.get("sources").is_none() && d.get("uses").is_none() && d.get("localStates").is_none()).unwrap_or(true) { return; }
    let nodes: BTreeSet<String> = site.nodes.keys().cloned().collect();
    let breakpoints: BTreeSet<String> = site.breakpoints.iter().map(|b| b.id.clone()).collect();
    let known: BTreeSet<String> = read(site, "sources").map(|s| s.keys().cloned().collect()).unwrap_or_default();
    let clean = |set: &mut Value| {
        if let Some(map) = set.as_object_mut() {
            if let Some(b) = map.get_mut("breakpoints").and_then(Value::as_object_mut) { b.retain(|id, _| breakpoints.contains(id)); }
            tidy_set(map);
        }
    };
    let Some(group) = site.extensions.get_mut("design").and_then(Value::as_object_mut) else { return };
    if let Some(sources) = group.get_mut("sources").and_then(Value::as_object_mut) {
        for entry in sources.values_mut() {
            clean(entry);
            if let Some(states) = entry.get_mut("states").and_then(Value::as_object_mut) { for set in states.values_mut() { clean(set); } states.retain(|_, s| s.as_object().map(|m| !m.is_empty()).unwrap_or(false)); }
            if let Some(map) = entry.as_object_mut() { tidy_set(map); }
        }
    }
    if let Some(uses) = group.get_mut("uses").and_then(Value::as_object_mut) {
        uses.retain(|id, _| nodes.contains(id));
        for list in uses.values_mut() {
            if let Some(items) = list.as_array_mut() {
                let mut seen = BTreeSet::new();
                items.retain(|v| v.as_str().map(|s| known.contains(s) && seen.insert(s.to_string())).unwrap_or(false));
                items.truncate(MAX_PER_NODE);
            }
        }
    }
    if let Some(states) = group.get_mut("localStates").and_then(Value::as_object_mut) {
        states.retain(|id, _| nodes.contains(id));
        for entry in states.values_mut() { if let Some(map) = entry.as_object_mut() { for set in map.values_mut() { clean(set); } } }
    }
    tidy(site);
}
