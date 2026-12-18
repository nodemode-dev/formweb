//! Style sources (issue #66): named tokens, each a reusable set of styles with optional states and per-breakpoint
//! values, the ordered list of tokens each element uses, and an element's own state styles. They live in the `design`
//! group as `sources`, `uses` and `localStates`.
use crate::advanced::{keys, maps, node, object, string};
use crate::{identifier, safe_style, Site};
use serde_json::Value;
use std::collections::BTreeSet;

pub const STATES: &[&str] = &[":hover", ":focus-visible", ":focus-within", ":active", "::before", "::after"];
pub const MAX_SOURCES: usize = 500;
pub const MAX_PER_NODE: usize = 32;
pub const MAX_NAME: usize = 64;

pub fn name_ok(name: &str) -> Result<(), String> {
    let count = name.chars().count();
    if count == 0 || count > MAX_NAME { return Err(format!("a token name has 1 to {MAX_NAME} characters")); }
    if name != name.trim() || name.chars().any(|c| c.is_control() || matches!(c, '<' | '>' | '"' | '\\' | '{' | '}' | ';')) { return Err("a token name cannot start or end with a space or hold control characters or < > \" \\ { } ;".into()); }
    Ok(())
}

fn style_map(value: &Value) -> Result<(), String> {
    let map = object(value)?;
    if map.len() > 400 { return Err("a style source holds at most 400 properties per breakpoint".into()); }
    for (key, content) in map {
        if !content.as_str().map(|content| safe_style(key, content)).unwrap_or(false) { return Err(format!("unsafe style source style {key}")); }
    }
    Ok(())
}

fn style_set(site: &Site, value: &Value) -> Result<(), String> {
    if let Some(styles) = value.get("styles") { style_map(styles)?; }
    for (breakpoint, styles) in maps(value, "breakpoints")? {
        if !site.breakpoints.iter().any(|b| &b.id == breakpoint) { return Err(format!("style source breakpoint {breakpoint} is not a breakpoint of the site")); }
        style_map(styles)?;
    }
    Ok(())
}

fn state_sets(site: &Site, value: &Value) -> Result<(), String> {
    for (state, set) in value.as_object().ok_or("states must be an object")? {
        if !STATES.contains(&state.as_str()) { return Err(format!("unknown style source state {state}")); }
        keys(set, &["styles", "breakpoints"])?;
        style_set(site, set)?;
    }
    Ok(())
}

pub fn validate(site: &Site, design: &Value) -> Result<(), String> {
    let sources = maps(design, "sources")?;
    if sources.len() > MAX_SOURCES { return Err(format!("a site holds at most {MAX_SOURCES} tokens")); }
    let mut names = BTreeSet::new();
    for (id, source) in &sources {
        if !identifier(id) { return Err("invalid token id".into()); }
        keys(source, &["name", "locked", "styles", "breakpoints", "states"])?;
        let name = string(source, "name")?;
        name_ok(name)?;
        if !names.insert(name.to_lowercase()) { return Err(format!("two tokens are named {name}")); }
        if source.get("locked").map(|locked| !locked.is_boolean()).unwrap_or(false) { return Err("locked must be boolean".into()); }
        style_set(site, source)?;
        if let Some(states) = source.get("states") { state_sets(site, states)?; }
    }
    for (id, list) in maps(design, "uses")? {
        node(site, id)?;
        let list = list.as_array().filter(|list| (1..=MAX_PER_NODE).contains(&list.len())).ok_or_else(|| format!("an element uses 1 to {MAX_PER_NODE} tokens"))?;
        let mut seen = BTreeSet::new();
        for entry in list {
            let entry = entry.as_str().ok_or("a token reference is the token id")?;
            if !sources.iter().any(|(source, _)| source.as_str() == entry) { return Err(format!("element {id} uses unknown token {entry}")); }
            if !seen.insert(entry) { return Err("an element lists a token twice".into()); }
        }
    }
    for (id, states) in maps(design, "localStates")? {
        node(site, id)?;
        if object(states)?.is_empty() { return Err("an element's state styles cannot be empty".into()); }
        state_sets(site, states)?;
    }
    Ok(())
}
