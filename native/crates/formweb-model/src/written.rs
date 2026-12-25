//! Rules for what a change writes. `validate` leaves them out, so a document saved by an earlier version still opens:
//! the engine closes unfinished values when it loads one, and the audit names misplaced elements.

use crate::{vector, Site};
use serde_json::Value;
use std::collections::BTreeSet;

/// What a CSS value still needs to close its quotes and brackets, as a browser closes them where a value ends; empty
/// when nothing is open. In a stylesheet the value does not end there and takes the declarations after it along.
pub fn unclosed(value: &str) -> String {
    let (mut open, mut quote) = (Vec::new(), None);
    for c in value.chars() {
        match quote {
            Some(mark) => if c == mark { quote = None; },
            None => match c {
                '"' | '\'' => quote = Some(c),
                '(' => open.push(')'),
                '[' => open.push(']'),
                _ => if open.last() == Some(&c) { open.pop(); },
            },
        }
    }
    quote.into_iter().chain(open.into_iter().rev()).collect()
}

/// The extension values the export writes into a stylesheet.
const CSS_PATHS: &[(&str, &[&str])] = &[
    ("design", &["tokens", "*", "value"]),
    ("design", &["properties", "*", "initial"]),
    ("design", &["themes", "values", "*", "*"]),
    ("design", &["collections", "*", "values", "*", "*"]),
    ("design", &["textPresets", "*", "styles", "*"]),
    ("design", &["sources", "*", "styles", "*"]),
    ("design", &["sources", "*", "breakpoints", "*", "*"]),
    ("design", &["sources", "*", "states", "*", "styles", "*"]),
    ("design", &["sources", "*", "states", "*", "breakpoints", "*", "*"]),
    ("design", &["localStates", "*", "*", "styles", "*"]),
    ("design", &["localStates", "*", "*", "breakpoints", "*", "*"]),
    ("behaviors", &["nodes", "*", "states", "*", "*"]),
    ("motion", &["reveals", "*", "from", "*"]),
    ("motion", &["scenes", "*", "tracks", "*", "keyframes", "*", "styles", "*"]),
    ("motion", &["scenes", "*", "distribute", "*", "keyframes", "*", "styles", "*"]),
    ("components", &["definitions", "*", "variants", "*", "nodes", "*", "styles", "*"]),
];

type Visit<'a> = dyn FnMut(&dyn Fn() -> String, &mut String) + 'a;

fn walk(value: &mut Value, path: &[&str], trail: &mut Vec<String>, visit: &mut Visit) {
    let Some((step, rest)) = path.split_first() else {
        if let Value::String(text) = value { visit(&|| trail.join("."), text); }
        return;
    };
    let mut enter = |key: String, inner: &mut Value| { trail.push(key); walk(inner, rest, trail, visit); trail.pop(); };
    match value {
        Value::Object(map) if *step == "*" => for (key, inner) in map.iter_mut() { enter(key.clone(), inner); },
        Value::Object(map) => if let Some(inner) = map.get_mut(*step) { enter((*step).into(), inner); },
        Value::Array(list) if *step == "*" => for (index, inner) in list.iter_mut().enumerate() { enter(index.to_string(), inner); },
        _ => {}
    }
}

fn css_values(site: &mut Site, visit: &mut Visit) {
    for (name, value) in site.tokens.iter_mut() { visit(&|| format!("the CSS variable {name}"), value); }
    for node in site.nodes.values_mut() {
        let (id, name) = (&node.id, &node.name);
        for (key, value) in node.styles.iter_mut() { visit(&|| format!("{key} on \"{name}\" ({id})"), value); }
        for (breakpoint, styles) in node.breakpoints.iter_mut() {
            for (key, value) in styles.iter_mut() { visit(&|| format!("{key} on \"{name}\" ({id}) at {breakpoint}"), value); }
        }
    }
    for (group, path) in CSS_PATHS {
        if let Some(value) = site.extensions.get_mut(*group) { walk(value, path, &mut vec![(*group).into()], visit); }
    }
    let Site { nodes, extensions, .. } = site;
    let Some(components) = extensions.get_mut("components") else { return };
    let mut styled = BTreeSet::new();
    for (component, definition) in components.get_mut("definitions").and_then(Value::as_object_mut).into_iter().flatten() {
        for (name, prop) in definition.get_mut("props").and_then(Value::as_object_mut).into_iter().flatten() {
            if !prop.get("field").and_then(Value::as_str).map(|field| field.starts_with("styles.")).unwrap_or(false) { continue; }
            if let Some(Value::String(text)) = prop.get_mut("default") { visit(&|| format!("the property {name} of the component {component}"), text); }
            styled.insert((component.clone(), name.clone()));
        }
    }
    for (id, instance) in components.get_mut("instances").and_then(Value::as_object_mut).into_iter().flatten() {
        let Some(component) = nodes.get(id).and_then(|node| node.component_id.clone()) else { continue };
        for (name, value) in instance.get_mut("props").and_then(Value::as_object_mut).into_iter().flatten() {
            if !styled.contains(&(component.clone(), name.clone())) { continue; }
            if let Value::String(text) = value { visit(&|| format!("the property {name} on {id}"), text); }
        }
    }
}

/// Where a value is unfinished, and the value.
pub fn unfinished(site: &mut Site) -> BTreeSet<(String, String)> {
    let mut found = BTreeSet::new();
    css_values(site, &mut |place, value| if !unclosed(value).is_empty() { found.insert((place(), value.clone())); });
    found
}

/// Closes every unfinished value the way a browser reads it on the canvas, and says where; the same values are found in
/// linked copies and typed variables, so they stay equal.
pub fn close(site: &mut Site) -> Vec<String> {
    let mut closed = vec![];
    css_values(site, &mut |place, value| {
        let rest = unclosed(value);
        if !rest.is_empty() { value.push_str(&rest); closed.push(place()); }
    });
    closed
}

fn heading(tag: &str) -> bool {
    matches!(tag, "h1" | "h2" | "h3" | "h4" | "h5" | "h6")
}

fn ends_paragraph(tag: &str) -> bool {
    heading(tag) || matches!(tag, "article" | "aside" | "blockquote" | "dd" | "details" | "div" | "dl" | "dt" | "fieldset" | "figcaption" | "figure" | "footer" | "form" | "header" | "hr" | "li" | "main" | "nav" | "ol" | "p" | "pre" | "section" | "summary" | "table" | "ul")
}

fn plain(tag: &str) -> bool {
    matches!(tag, "div" | "p" | "a" | "b" | "code" | "em" | "i" | "label" | "legend" | "option" | "small" | "span" | "strong" | "sub" | "sup" | "time" | "video" | "audio")
}

#[derive(Clone, Copy, Default)]
struct Around<'a> {
    paragraph: Option<&'a str>,
    link: Option<&'a str>,
    button: Option<&'a str>,
    form: Option<&'a str>,
    item: Option<&'a str>,
    term: Option<&'a str>,
}

impl<'a> Around<'a> {
    fn within(mut self, tag: &str, id: &'a str) -> Self {
        if matches!(tag, "td" | "th" | "caption") { self.link = None; }
        if matches!(tag, "td" | "th" | "caption" | "table") { self.button = None; self.paragraph = None; }
        if !plain(tag) { self.item = None; self.term = None; }
        match tag {
            "p" => self.paragraph = Some(id),
            "a" => self.link = Some(id),
            "button" => { self.button = Some(id); self.paragraph = None; }
            "form" => self.form = Some(id),
            "li" => self.item = Some(id),
            "dt" | "dd" => self.term = Some(id),
            _ => {}
        }
        self
    }

    /// The element around that a browser reading the published HTML takes this one out of.
    fn breaks(&self, tag: &str, parent_tag: &str, parent: &'a str) -> Option<&'a str> {
        let table = |tag: &str| matches!(tag, "table" | "thead" | "tbody" | "tfoot");
        let kept = match tag {
            "td" | "th" => table(parent_tag) || parent_tag == "tr",
            "tr" => table(parent_tag),
            "thead" | "tbody" | "tfoot" | "caption" => parent_tag == "table",
            "select" | "input" if parent_tag == "select" => false,
            "option" if parent_tag == "option" => false,
            _ => !table(parent_tag) && !matches!(parent_tag, "tr" | "textarea") && !(heading(tag) && heading(parent_tag)),
        };
        if !kept { return Some(parent); }
        let same = match tag { "a" => self.link, "button" => self.button, "form" => self.form, "li" => self.item, "dt" | "dd" => self.term, _ => None };
        same.or(if ends_paragraph(tag) { self.paragraph } else { None })
    }
}

/// Elements the published page would not keep inside the element the canvas shows them in, each with that element: a
/// block in a paragraph, a link in a link, a table cell outside a row. Drawings have their own rules in `vector`.
pub fn misplaced(site: &Site) -> Vec<(String, String)> {
    let mut found = vec![];
    let mut pending: Vec<(&str, Around)> = site.pages.iter().map(|page| (page.root.as_str(), Around::default())).collect();
    while let Some((id, around)) = pending.pop() {
        let Some(node) = site.nodes.get(id) else { continue };
        let within = around.within(&node.tag, id);
        for child in &node.children {
            let Some(inner) = site.nodes.get(child) else { continue };
            if vector::is_tag(&inner.tag) { continue; }
            if let Some(holder) = within.breaks(&inner.tag, &node.tag, id) { found.push((child.clone(), holder.to_string())); }
            pending.push((child, within));
        }
    }
    found
}

pub fn misplaced_message(site: &Site, child: &str, holder: &str) -> String {
    let named = |id: &str| site.nodes.get(id).map(|node| format!("\"{}\" ({})", if node.name.is_empty() { &node.id } else { &node.name }, node.tag)).unwrap_or_else(|| id.into());
    format!("{} cannot stay inside {}: a browser takes it out on the published page. Put it beside that element, or change one of the two to another kind of element.", named(child), named(holder))
}
