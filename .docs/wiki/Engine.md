# Rust engine

The engine owns the website document independently of the browser. It accepts a line-oriented request protocol through the core executable and returns one response per request. Logs belong on stderr; stdout contains protocol responses only.

| Source | Role |
| --- | --- |
| `native/Cargo.toml` | Workspace and shared release metadata |
| `native/crates/formweb-model/` | Typed document data and validation |
| `native/crates/formweb-engine/` | Command application, revision and history |
| `native/crates/formweb-export/` | Website files and audit |
| `native/crates/formweb-core/` | stdin/stdout bridge |
| `backend/app/engine.py` | Serialized subprocess client |

A request is `{id, method, params}`. A reply carries `{id, ok, result, rev}` or an error. Methods are `hello`, `state`, `new`, `load`, `validate`, `checkpoint`, `restore`, `exec`, `batch`, `export` and `audit`. `state` contains `site`, `revision`, `canUndo` and `canRedo`; `hello` supplies the actual command list. Checkpoints preserve bounded undo/redo snapshots; restore validates every document and restores acknowledged history. `validate` checks a candidate without mutating the active site.

The engine has 91 commands (v0.48.1). Obtain the live list, with parameters, from `formweb://commands` or the core's `hello` response before extending clients.

| Family | Commands |
| --- | --- |
| `node` | `add`, `update`, `remove`, `move`, `duplicate`, `paste` |
| `page` | `add`, `update`, `remove`, `duplicate`, `bulk`, `move` |
| `token`, `textpreset`, `design` | `token.set`, `token.define`, `textpreset.set`, `textpreset.apply`, `design.set` |
| `stylesource` | `create`, `rename`, `duplicate`, `delete`, `lock`, `apply`, `remove`, `reorder`, `detach`, `convert`, `update`, `local`, `clear` |
| `variables` | `set`, `remove` |
| `breakpoint` | `set`, `remove` |
| `component` | `create`, `insert`, `detach`, `configure`, `props`, `reset`, `variant`, `slot` |
| `library` | `import`, `update`, `detach` |
| `collection`, `cms` | `collection.create`, `collection.update`; `cms.upsert`, `remove`, `query`, `binding`, `localize`, `replace`, `reorder`, `move`, `folder`, `list` |
| `locale` | `set` |
| `motion` | `set`, `remove`, `track` |
| `timeline` | `create`, `update`, `delete`, `track.add`, `track.remove`, `key.set`, `key.remove`, `keys.move`, `label.set`, `label.remove` |
| `code` | `instance.set`, `instance.remove`, `section.set`, `section.remove`, `sections.allow` |
| `table` | `insert`, `row.add`, `row.remove`, `col.add`, `col.remove` |
| Other content | `slider.create`, `layout.convert`, `text.script`, `form.steps` |
| `site`, `extension` | `site.update`, `site.replace`, `extension.set`, `extension.remove` |
| `history` | `undo`, `redo` |

## Creative commands (v0.7.0)

| Command | Effect |
| --- | --- |
| `cms.list` | `{node, patch}` merges `facets`, `sortOptions`, `slider`, `pageSize` and the older query keys into `extensions.cms.lists[node]`; null removes a key |
| `slider.create` | `{parent, collection, perView?}` inserts a bound slide card and its slider config |
| `cms.reorder`, `cms.move` | manual item order; the stored order is the default list order |
| `cms.folder` | collection folders in `extensions.cms.folders`, one folder per collection |
| `table.insert`, `table.row.add`, `table.row.remove`, `table.col.add`, `table.col.remove` | semantic tables (caption, thead with th, tbody, td) |
| `layout.convert` | flex or grid using site settings `layoutGap`, `layoutPadding`, `layoutColumns` |
| `text.script` | span to `sup` or `sub`, signed baseline shift |
| `form.steps` | group form children into validated steps |

Facets and sort options are validated against field paths (reference paths such as `author.name` included). The exporter renders them as a labelled form plus per-item data, and `runtime` filters, sorts and keeps state in the URL. Collection list nesting is capped at 6 levels and a page may render 250000 nodes. `audit` adds `a11y.link-empty`, `a11y.button-empty`, `a11y.heading-order`, `a11y.contrast`, `a11y.svg-title`, `a11y.svg-decorative`, `a11y.table-header` and `a11y.table-caption`. A site that uses form steps or file inputs always takes the extension export path, which carries the runtime for them.

## Duplicating (0.19.4)

`node.duplicate {id, parent?, index?}` copies an element and its subtree, by default right after the original, in one undo step. `page.duplicate` and `node.duplicate` share `duplicate_node_entries`, which copies every node-keyed extension entry, now including `motion.scripts` (remapped, since steps target nodes), `code.sections`, `variables.inputs` and `variables.outputs` (copied as they are). Since v0.20.1 a copy (paste, `node.duplicate`, `page.duplicate`) replaces a `-copy-N` or `-page-N` id ending with its own instead of appending another when the result is free; since v0.20.2 only when copy-N or page-N is the copied element itself or one of its ancestors at the source (inside the fragment for a paste), so an author id like `x-copy-5` is appended to (`x-copy-5-copy-N`), and behavior timeline and overlay ids swap their leading `copy-N-` under the same condition, links inside the copy follow to its ids, and the node's `behaviors.nodes` entry is kept. It refuses a page root, a node or destination inside a linked component instance, more than 2,000 nodes and an index outside the children. The editor's Edit > Duplicate element (`Mod+D`, and `Shift+Mod+D`, which always duplicates) and the layers context menu run it.

## Page order (0.29.0)

`page.move {id, index}` moves a page to `index` in `site.pages` (0 is first), shifting the pages between, in one undo step. It refuses an unknown page, an index outside the list and the index the page already has, so a no-op never adds an undo entry. The first page is the home page in the editor (it opens first and is marked Home; paste, the section library and releases default to it). The exported `index.html` is chosen by slug `/`, not by order.

Page addresses are compared ignoring capital letters and leading or trailing slashes (`address_key` in `formweb-engine`): `page.add`, `page.duplicate` (and so `page.bulk`) and a `page.update` that changes a slug refuse an address another page has, with a sentence naming that page, because the export's `two/index.html` and `TWO/index.html` are one folder on macOS and Windows. `cms.upsert` does the same for a new or changed item slug in its collection. The check runs per command, not in `validate`, so a site saved earlier with such a pair still loads; `audit` reports `page.address-case` on the later page and the exporters warn when two output paths differ only in case. Slugs are ASCII by `formweb_model::slug`, so case is the only folding needed.

`formweb-model/src/written.rs` (0.50.0) holds the rules that apply to what a change writes and not to what a site already holds: `unclosed` finds a bracket or quote left open in a CSS value, `misplaced` finds elements a browser takes out of the element the canvas shows them in (a block in a paragraph, a link in a link, a table cell outside a row). `Engine::batch` compares both with the site before the change and refuses only what is new; elements that arrive together with the element around them (a paste, a copy, an import) raise a line in `warnings` instead. `validate` does not know these rules, so every older project opens: `load` and `restore` close open values as a browser does on the canvas, and `audit` reports `html.nesting`.

`formweb-engine/src/references.rs` (0.50.0) takes out what other entries say about removed elements (`emptyNode`, behavior targets, overlays and tracks, form constraints, component props and variant patches). It looks only at elements the change removed, so a reference to an element that never existed is still refused. Slots stay protected, with a message that names the component.

The read-only core method `fragment {id}` returns an element fragment (`com.nodemode.formweb.fragment`, version 1: `root`, `nodes`, `entries`, `codeComponents`, `variables`, `locales`, `assets`, `source`; since 0.19.6 also `design: {tokens, textPresets, themes}` and `collections`, with the collections that carried collections reference, the variables `set-variable` actions name and the form configuration; past 500 items a collection keeps its first 500 plus every item a binding, list filter or reference names; paste adds when the site lacks them and keeps the site's own on a clash, with a warning). Since 0.20.3 it also carries an optional `ancestors`: the ids of the copied element's ancestors at the source, nearest first, which paste adds to the ids that can have made an ending (read only as at most 256 strings of at most 128 bytes, ignored otherwise, never able to add, rename or remove nodes), so a child of an earlier copy swaps its ending at the first paste. Its `design` also carries the `design.fonts` faces whose family the copied styles or carried tokens name (their woff2 files travel as assets), and `inheritedFont`, the nearest ancestor's `font-family` when the copied element has none of its own; paste adds the faces the site lacks (at most 16, a warning for each one left out) and sets `inheritedFont` on the pasted root when the destination would resolve another font. Its entries come from the one `NODE_KEYED` list that `duplicate`, page copy, `fragment` and paste share. It refuses a page root, a node in or holding a linked component instance, and more than 2,000 nodes. `node.paste {fragment, parent?, index?}` checks format, version, size, tree and entries, inserts under fresh ids (last under `parent`, the first page root by default, or at `index`) with suffixed html ids, adds missing code component definitions and variables, keeps the site's own when they differ and reports that in a `warnings` list on the batch state, refuses code sections into a site that has not allowed them, validates, and is one undo step. `remap_json` remaps values only and never renames object keys, so a node called `stage` inside a scene survives a copy; `remap_definition` does the one real key rename (variant node maps in component definitions) for library import and update.

## Timelines (0.48.0)

The `timelines` extension group holds a main timeline per page and nested timelines owned by group or component elements (`formweb-model/src/timelines.rs` validates it; `formweb-engine/src/timelines.rs` has the ten `timeline.*` commands and `prune`, which `synchronize` runs after every change so removed elements, owners and pages take their rows and timelines with them). `formweb-export/src/timelines.rs` adds the page's timelines to `fw-config` and links `assets/vendor/anime-<version>.umd.min.js` and `assets/timelines.js` only for pages with a main timeline and only when the `export` request carries `animeJs:{version}`; the exporter never holds anime.js, the service adds the file. Without the parameter it warns and leaves timelines out. `timelines.js` builds one anime.js timeline per FormWeb timeline, seeks nested ones from their parent's time (loop and yoyo included) and drives the main one with an anime.js animation (load, view, click, hover) or the scroll position.

## Style sources (0.47.0)

Reusable style tokens live in the `design` extension group: `sources` (each token's name, lock, styles, breakpoint values and states), `uses` (each element's ordered list) and `localStates` (an element's own `:hover`, `:focus-visible`, `:focus-within`, `:active`, `::before` and `::after` styles). `formweb-model/src/style_sources.rs` validates them like element styles. `formweb-engine/src/style_sources.rs` has the thirteen `stylesource.*` commands (create, rename, duplicate, delete, lock, apply, remove, reorder, detach, convert, update, local, clear), each one undo step; element styles change only through `node.update`, and after every batch removed nodes, tokens and breakpoints are pruned from the group. `formweb-export/src/style_sources.rs` writes one class per used token before the element rules (states and `@media` blocks included) and puts the classes on the element, so the element's own styles win and, between tokens, the later one in the element's list. The parameters are in `docs/ADVANCED_SCHEMA.md`.

## Mutation contract

`exec` applies one command. `batch` validates and applies several commands as one undoable transaction. Include `expectedRevision` when acting on state read earlier. A revision conflict requires another state read before retrying. Invalid parentage, broken references, unsupported data or unsafe export values must fail before history is committed.

Since 0.19.3 a batch defers the extension-group checks to one validate at its end and synchronizes text presets, linked components and pruning once at its end, except when it contains a `component.*` command, whose instances must materialize between steps. The document it leaves is byte-identical to the per-command path, failures are still atomic with the same messages, and a whole starter site now fits inside the backend's 30 second engine limit.

Undo and redo change the authoritative document and revision. They must remain usable through the UI and through MCP. Failed operations must not consume an undo step.

`export` returns a manifest of path/content pairs and warnings. Output paths are relative to the site root and must never traverse outside that root. Rust emits the website behavior; Python persists the files or packages them into a ZIP.

`audit` reports observable issues and counts. It is an authoring aid, not a claim of complete browser accessibility or vendor parity. Visual and keyboard checks remain part of [[Verification]].

## Wider vocabulary (0.19.3)

`native/crates/formweb-model/src/css.rs` holds the value checks for the properties added in 0.19.3: logical margins, paddings, insets, sizes and borders, `background-clip` (text included) with `-webkit-text-fill-color`, `writing-mode`, `text-orientation`, the scrollbar properties, text underline and decoration properties, `overflow-wrap`, `hyphens`, `appearance`, `resize`, `text-rendering`, `-webkit-user-select`, `fill`, `stroke` and `stroke-width`. Each runs after the shared safety check and accepts only its keywords, lengths, colours, `var(--ident)` and, where lengths are allowed, `calc()`, `min()`, `max()` and `clamp()`. `lib.rs` adds the attributes `enterkeyhint`, `inputmode`, `spellcheck`, `autocomplete` and svg `focusable`; `vector.rs` adds the svg tags `rect`, `circle`, `ellipse`, `line`, `polyline` and `polygon` with numeric geometry. A scene `offset` may be `var(--token)` or a `calc()` of lengths and tokens; `motion.js` reads the stage's computed `top`. The exact rules are in [ADVANCED_SCHEMA.md](https://github.com/nodemode-dev/formweb/blob/main/docs/ADVANCED_SCHEMA.md).
