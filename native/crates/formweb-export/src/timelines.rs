//! Timelines in exported pages (issue #66 part 3). A page with a main timeline gets the installed anime.js version as
//! `assets/vendor/anime-<version>.umd.min.js` (the service adds that file with its licence comment) and `assets/timelines.js`,
//! which builds the timelines from the page's `fw-config`. Pages without one get nothing. The exporter never holds
//! anime.js itself: without the `animeJs` parameter the timelines are left out with a warning.
use crate::escape;
use formweb_model::Site;
use serde_json::{json, Map, Value};

pub const RUNTIME: &str = include_str!("timelines.js");
pub const MISSING: &str = "Timelines were left out of this export because the Timeline (anime.js) plugin is not installed. Install it in Preferences > Plugins and export again.";

/// The installed anime.js version the service passed in, if any.
pub fn library(params: &Value) -> Result<Option<String>, String> {
    let Some(found) = params.get("animeJs") else { return Ok(None) };
    let version = found.get("version").and_then(Value::as_str).ok_or("animeJs.version must be a string")?;
    if version.is_empty() || version.len() > 32 || !version.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'-')) { return Err("animeJs.version is not a version".into()); }
    Ok(Some(version.to_string()))
}

pub fn path(version: &str) -> String { format!("assets/vendor/anime-{version}.umd.min.js") }

pub fn used(site: &Site) -> bool {
    site.extensions.get("timelines").and_then(|g| g.get("timelines")).and_then(Value::as_object).map(|m| m.values().any(|t| t.get("page").is_some() && t.get("tracks").is_some())).unwrap_or(false)
}

/// The page's main timeline and every timeline nested in it, with node ids as the route renders them.
pub fn page_data(site: &Site, page: &str, suffix: &str) -> Option<Value> {
    let all = site.extensions.get("timelines")?.get("timelines")?.as_object()?;
    let (main, _) = all.iter().find(|(_, t)| t.get("page").and_then(Value::as_str) == Some(page))?;
    let mut picked = Map::new();
    let mut pending = vec![main.clone()];
    while let Some(id) = pending.pop() {
        let Some(entry) = all.get(&id) else { continue };
        let mut entry = entry.clone();
        if let Some(object) = entry.as_object_mut() {
            object.remove("name");
            if !suffix.is_empty() {
                if let Some(tracks) = object.get_mut("tracks").and_then(Value::as_object_mut) { *tracks = std::mem::take(tracks).into_iter().map(|(k, v)| (format!("{k}{suffix}"), v)).collect(); }
                if let Some(node) = object.get_mut("trigger").and_then(|t| t.get_mut("node")) { if let Some(text) = node.as_str() { *node = json!(format!("{text}{suffix}")); } }
            }
        }
        picked.insert(id.clone(), entry);
        pending.extend(all.iter().filter(|(_, t)| t.get("parent").and_then(Value::as_str) == Some(id.as_str())).map(|(k, _)| k.clone()));
    }
    let has_tracks = picked.values().any(|t| t.get("tracks").is_some());
    has_tracks.then(|| json!({"main": main, "timelines": picked}))
}

/// The head of a page with timelines: its animated elements stay hidden until timelines.js has drawn the first frame
/// (at most four seconds, so a blocked script never hides them for good), then the library and the runtime.
pub fn head(data: &Value, version: &str, prefix: &str) -> String {
    let mut ids: Vec<String> = vec![];
    if let Some(list) = data.get("timelines").and_then(Value::as_object) {
        for entry in list.values() { if let Some(tracks) = entry.get("tracks").and_then(Value::as_object) { for id in tracks.keys() { if !ids.contains(id) { ids.push(id.clone()); } } } }
    }
    let selector = ids.iter().map(|id| format!("html.fw-tlw [data-fw-node=\"{}\"]", escape(id))).collect::<Vec<_>>().join(",");
    let wait = if selector.is_empty() { String::new() } else { format!("<style>{selector}{{visibility:hidden}}</style><script>document.documentElement.classList.add(\"fw-tlw\");setTimeout(function(){{document.documentElement.classList.remove(\"fw-tlw\")}},4000)</script>") };
    format!("{wait}<script src=\"{prefix}{}\" defer></script><script src=\"{prefix}assets/timelines.js\" defer></script>", escape(&path(version)))
}
