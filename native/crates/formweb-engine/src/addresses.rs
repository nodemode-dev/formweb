use formweb_model::Site;
use serde_json::{json, Value};
use std::collections::BTreeSet;

fn bare(path: &str) -> &str { path.trim_matches('/') }

/// A URL inside the site as its page address and what follows it; None for another host, a bare fragment or a bare query.
fn parts(url: &str) -> Option<(&str, &str)> {
    if url.is_empty() || url.starts_with(['#', '?']) || url.starts_with("//") || url.contains(':') { return None; }
    let end = url.find(['?', '#']).unwrap_or(url.len());
    Some((bare(&url[..end]), &url[end..]))
}

fn each(site: &mut Site, group: &str, field: &str, mut visit: impl FnMut(&str, &mut Value)) {
    if let Some(map) = site.extensions.get_mut(group).and_then(|g| g.get_mut(field)).and_then(Value::as_object_mut) {
        for (id, entry) in map.iter_mut() { visit(id, entry); }
    }
}

fn values(map: Option<&mut Value>) -> impl Iterator<Item = &mut Value> {
    map.and_then(Value::as_object_mut).into_iter().flat_map(|map| map.values_mut())
}

/// Moves everything that names a page by its address along with the page: links, actions, form redirects, redirect targets,
/// robots paths and member gates. The home address is not followed: a link to / means whichever page is there.
pub fn follow(site: &mut Site, page: &str, from: &str, to: &str) -> Result<(), String> {
    let (from, to) = (bare(from), bare(to));
    if from.is_empty() || from == to { return Ok(()); }
    let below = format!("{from}/");
    let kept = site.pages.iter().any(|p| bare(&p.slug).starts_with(&below));
    let moved = |url: &mut String| {
        if let Some((_, rest)) = parts(url).filter(|(route, _)| *route == from) { *url = format!("/{to}{rest}"); }
    };
    let put = |value: Option<&mut Value>| if let Some(Value::String(url)) = value { moved(url); };
    for node in site.nodes.values_mut() {
        if let Some(href) = node.attrs.get_mut("href") { moved(href); }
        for interaction in &mut node.interactions { if let Some(url) = &mut interaction.url { moved(url); } }
    }
    for collection in site.collections.values_mut() {
        let fields: Vec<String> = collection.fields.iter().filter(|f| f.kind == "url").map(|f| f.name.clone()).collect();
        for item in &mut collection.items { for field in &fields { put(item.values.get_mut(field)); } }
        if let Some(items) = site.extensions.get_mut("cms").and_then(|g| g.get_mut("localized")).and_then(|m| m.get_mut(&collection.id)) {
            for locales in values(Some(items)) {
                for data in values(Some(locales)) {
                    if let Some(own) = data.get_mut("values") { for field in &fields { put(own.get_mut(field)); } }
                }
            }
        }
    }
    each(site, "behaviors", "nodes", |_, node| {
        for action in node.get_mut("actions").and_then(Value::as_array_mut).into_iter().flatten() { put(action.get_mut("url")); }
    });
    each(site, "forms", "forms", |_, form| put(form.get_mut("successRedirect")));
    let mut linked = BTreeSet::new();
    each(site, "components", "definitions", |component, definition| {
        for (name, prop) in definition.get_mut("props").and_then(Value::as_object_mut).into_iter().flatten() {
            if prop.get("field").and_then(Value::as_str) != Some("attrs.href") { continue; }
            linked.insert((component.to_string(), name.clone()));
            put(prop.get_mut("default"));
        }
        for variant in values(definition.get_mut("variants")) {
            for patch in values(variant.get_mut("nodes")) { put(patch.get_mut("attrs").and_then(|attrs| attrs.get_mut("href"))); }
        }
    });
    let nodes = std::mem::take(&mut site.nodes);
    each(site, "components", "instances", |id, instance| {
        let Some(component) = nodes.get(id).and_then(|n| n.component_id.clone()) else { return };
        for (name, value) in instance.get_mut("props").and_then(Value::as_object_mut).into_iter().flatten() {
            if linked.contains(&(component.clone(), name.clone())) { put(Some(value)); }
        }
    });
    site.nodes = nodes;
    let target = format!("/{to}");
    if let Some(redirects) = site.extensions.get_mut("seo").and_then(|g| g.get_mut("redirects")).and_then(Value::as_object_mut) {
        if !redirects.keys().any(|path| bare(path) == to) {
            for entry in redirects.values_mut() { if entry.is_string() { put(Some(entry)); } else { put(entry.get_mut("to")); } }
        }
    }
    if let Some(robots) = site.extensions.get_mut("seo").and_then(|g| g.get_mut("robots")) {
        for list in values(Some(robots)).filter_map(Value::as_array_mut) {
            let Some(at) = list.iter().position(|path| path.as_str().map(|p| bare(p) == from).unwrap_or(false)) else { continue };
            if list.iter().any(|path| path.as_str().map(|p| bare(p) == to).unwrap_or(false)) { continue; }
            if kept { list.insert(at + 1, json!(target)); } else { list[at] = json!(target); }
        }
    }
    if let Some(gates) = site.extensions.get_mut("integrations").and_then(|g| g.get_mut("gates")).and_then(Value::as_array_mut) {
        let route = |gate: &Value| gate.get("route").and_then(Value::as_str).map(bare).unwrap_or("").to_string();
        if let Some(at) = gates.iter().position(|gate| route(gate) == from) {
            if !gates.iter().any(|gate| route(gate) == to) {
                if to.is_empty() { return Err(format!("{page} is for members only through the gate on /{from}. At / it would be open to everyone. Remove that gate first, or put a gate on / for the whole site.")); }
                let mut gate = gates[at].clone();
                gate["route"] = json!(target);
                if kept { gates.insert(at + 1, gate); } else { gates[at] = gate; }
            }
        }
    }
    Ok(())
}

struct Known { exact: BTreeSet<String>, under: Vec<String> }

impl Known {
    fn add(&mut self, address: &str) {
        match address.find('{') {
            Some(at) => self.under.push(address[..at].trim_start_matches('/').into()),
            None => { self.exact.insert(bare(address).into()); }
        }
    }

    fn of(site: &Site) -> Self {
        let mut known = Known { exact: BTreeSet::new(), under: vec![] };
        let group = |name: &str, field: &str| site.extensions.get(name).and_then(|g| g.get(field));
        let mut addresses: Vec<String> = vec![];
        for page in &site.pages {
            if let Some(template) = group("cms", "templates").and_then(|t| t.get(&page.id)) {
                let slug = template.get("slug").and_then(Value::as_str).unwrap_or("");
                let collection = template.get("collection").and_then(Value::as_str).unwrap_or("");
                for item in site.collections.get(collection).into_iter().flat_map(|c| &c.items) {
                    let own = group("cms", "localized").and_then(|l| l.get(collection)).and_then(|l| l.get(&item.id)).and_then(Value::as_object);
                    let published = |data: Option<&Value>| data.and_then(|d| d.get("status")).and_then(Value::as_str).unwrap_or(&item.status) == "published";
                    if published(None) { addresses.push(slug.replace("{item.slug}", &item.slug)); }
                    for data in own.into_iter().flat_map(|map| map.values()).filter(|data| published(Some(*data))) {
                        addresses.push(slug.replace("{item.slug}", data.get("slug").and_then(Value::as_str).unwrap_or(&item.slug)));
                    }
                }
            } else {
                addresses.push(page.slug.clone());
                let own = group("localization", "pageSlugs").and_then(|slugs| slugs.get(&page.id)).and_then(Value::as_object);
                addresses.extend(own.into_iter().flat_map(|map| map.values()).filter_map(Value::as_str).map(String::from));
            }
        }
        for address in &addresses {
            known.add(address);
            for locale in site.locales.keys() { known.add(&format!("{locale}/{}", bare(address))); }
        }
        for path in group("seo", "redirects").and_then(Value::as_object).into_iter().flat_map(|map| map.keys()) {
            match path.strip_suffix('*') {
                Some(base) => known.under.push(base.trim_start_matches('/').into()),
                None => known.add(path),
            }
        }
        known
    }

    /// The address a URL names when no page of the published site has it. A path with a dot names a file, not a page.
    fn missing(&self, url: &str) -> Option<String> {
        let (route, _) = parts(url)?;
        if route.contains(['.', '{']) || self.exact.contains(route) || self.under.iter().any(|base| route.starts_with(base)) { return None; }
        Some(format!("/{route}"))
    }
}

pub fn audit(site: &Site, issues: &mut Vec<Value>) {
    let known = Known::of(site);
    let entry = |group: &str, field: &str, id: &str| site.extensions.get(group).and_then(|g| g.get(field)).and_then(|map| map.get(id));
    let mut report = |node: &str, what: &str, url: &str| {
        if let Some(address) = known.missing(url) {
            issues.push(json!({"severity":"warning","code":"link.unknown-page","node":node,"message":format!("{what} {address}, and this site publishes no page at that address.")}));
        }
    };
    for node in site.nodes.values() {
        let bound = entry("cms", "bindings", &node.id).and_then(|b| b.get("target")).and_then(Value::as_str) == Some("href");
        if node.tag == "a" && !bound && node.attrs.get("data-fw-slot").map(String::as_str) != Some("link") {
            if let Some(href) = node.attrs.get("href") { report(&node.id, "This link points at", href); }
        }
        for interaction in node.interactions.iter().filter(|i| i.action == "navigate") {
            if let Some(url) = &interaction.url { report(&node.id, "An interaction here goes to", url); }
        }
        for action in entry("behaviors", "nodes", &node.id).and_then(|n| n.get("actions")).and_then(Value::as_array).into_iter().flatten() {
            if action.get("action").and_then(Value::as_str) != Some("navigate") { continue; }
            if let Some(url) = action.get("url").and_then(Value::as_str) { report(&node.id, "An action here goes to", url); }
        }
        if let Some(url) = entry("forms", "forms", &node.id).and_then(|f| f.get("successRedirect")).and_then(Value::as_str) {
            report(&node.id, "After sending, this form goes to", url);
        }
    }
}
