<p align="center">
  <img src="assets/app-icon/formweb-256.png" width="128" height="128" alt="FormWeb icon: a dark window with a gradient page layout and a selection cursor">
</p>

<h1 align="center">FormWeb</h1>

<p align="center">
  <b>Website building; a visual editor for the Form family.</b><br>
  Pages, design systems, a CMS, a vector editor and static export,<br>
  driven by you or by your agents. Local-first, no account.
</p>

<p align="center">
  <img alt="version 0.50.2" src="https://img.shields.io/badge/version-0.50.2-eef0f4?style=flat-square">
  <img alt="TypeScript 7" src="https://img.shields.io/badge/TypeScript-7-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Rust engine" src="https://img.shields.io/badge/Rust-engine-b7410e?style=flat-square">
  <img alt="macOS, Linux, Windows" src="https://img.shields.io/badge/macOS%20%C2%B7%20Linux%20%C2%B7%20Windows-native-2f7bf5?style=flat-square">
  <img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-3a3a3a?style=flat-square">
  <img alt="Status: Live - v0.50.2" src="https://img.shields.io/badge/status-Live%20--%20v0.50.2-2ea043?style=flat-square">
</p>

<p align="center">
  <a href="https://formweb.formai.tools/"><b>Download FormWeb on formai.tools</b></a> ·
  <a href="https://github.com/nodemode-dev/formcompiler/releases?q=formweb-v&expanded=true">Latest release</a> ·
  <a href="docs/guide/README.md">User guide</a> ·
  <a href="#run-it-from-source">Run it from source</a>
</p>

<br>

<p align="center">
  <img src="docs/images/formweb-hero.png" alt="FormWeb editing a travel landing page: layers on the left, the page on the canvas, and the properties of the selected photo on the right" width="100%">
  <br>
  <sub>A small travel site open in the editor: layers, canvas and properties.</sub>
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#everything-in-the-box">In the box</a> ·
  <a href="#built-for-agents">Agents</a> ·
  <a href="#under-the-hood">Under the hood</a> ·
  <a href="#download">Download</a> ·
  <a href="#run-it-from-source">Run from source</a>
</p>

<br>

<table>
  <tr>
    <td width="25%" valign="top"><h3>One engine</h3>A Rust engine owns the site, validation, history and static compilation, so every client edits the same document.</td>
    <td width="25%" valign="top"><h3>Real CMS</h3>Typed collections, bindings, detail routes, queries and exact CSV round trips live beside your pages.</td>
    <td width="25%" valign="top"><h3>Static export</h3>Compile portable HTML, CSS and runtime ZIPs, or publish local releases with promotion and rollback.</td>
    <td width="25%" valign="top"><h3>Agent-ready</h3>The same document is open to an MCP server and a command line, and agent edits show on the canvas at once.</td>
  </tr>
</table>

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/formweb-responsive.png" alt="The travel page at the mobile breakpoint with the layer tree and the selected button's mobile overrides" width="100%">
      <br><sub>The same page at 390 px, editing a mobile override.</sub>
      <h3>Responsive by breakpoint</h3>Switch between desktop, tablet and mobile and edit each override in place.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/formweb-audit.png" alt="The SEO and accessibility audit dialog listing warnings over the editor" width="100%">
      <br><sub>The audit lists issues you can jump straight to.</sub>
      <h3>SEO and accessibility audit</h3>Check meta descriptions, base URL and text contrast before you publish.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/formweb-library.png" alt="The Library panel searching for a filmstrip section, with the inserted section on the canvas" width="100%">
      <br><sub>The Library panel, filtered by search, with the section inserted on the canvas.</sub>
      <h3>Section library</h3>Start from 35 animated, restylable sections, a design preset and a starter site, each inserted as one undo step.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/formweb-library-detail.png" alt="A library section's detail with its re-castable fields beside the inserted section" width="100%">
      <br><sub>Re-cast the tint, name and copy before you insert.</sub>
      <h3>Fields before insert</h3>Each section opens with the few fields a designer changes first; everything else is edited on the canvas.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Send to FormPublisher</h3>File > Send to FormPublisher exports the open site and hands it to FormPublisher on the same computer, live when it is running (found through its engine.json, so any port works) or into its inbox when it is not. Sending again files a new revision of the same site.
    </td>
    <td width="50%" valign="top">
      <h3>Agent tools for motion and the library</h3>16 MCP tools set motion and variables, build and place components, start a blank site, insert and re-cast library sections, and send the result to FormPublisher, each as one undo step.
    </td>
  </tr>
</table>

## .fig import

.fig import and conversion support has been added. **File > Import .fig file...** brings the pages of a `.fig` design file in as design board pages: frames, layers, auto layout, components, images, vectors, variables with their modes and prototype links, in one undo step. FormWeb reads `.fig` files; it does not export them. See [Importing](docs/guide/09-importing.md#design-files-import-fig-file).

## Everything in the box

<table>
  <tr>
    <td width="33%" valign="top"><h4>Authoring</h4>Pages and layers · Flex and grid layout · Custom breakpoints · Design tokens · Components with variants and slots · Pen and shape tools · Pathfinder · Trace Image</td>
    <td width="33%" valign="top"><h4>Content and delivery</h4>CMS collections · Forms and inbox · Localized content and routes · JSON-LD · Redirects · Local releases · Signed webhooks · Review branches and comments</td>
    <td width="33%" valign="top"><h4>Formats</h4>Opens: <code>.fweb</code>, <code>.fpub</code> (from a FormWeb site), CSV, SVG, PNG, JPEG, WebP, GIF · Saves: HTML, CSS, JSON, ZIP · Native: <code>.fweb</code></td>
  </tr>
</table>

The editor runs in 26 languages, switched live in Preferences (Edit > Settings..., Ctrl+comma, or Cmd+comma on macOS).

A built-in library adds 35 section templates from the formai.tools sites, 21 first-party page components, a design-system preset, a product-site starter and Import HTML; see [docs/LIBRARY.md](docs/LIBRARY.md).

Eight finished demo sites come with the app, on Home and under Help > Demos: Lowlight (a studio site made from library sections, with scroll scenes and animated components), Looking Back (a photo essay told in pinned scroll scenes, with a filterable gallery and a lightbox), Harbour Ferries (a service site with a fare calculator, CMS route pages, site search and redirects), and five whole-site starters, one per common kind of site: Coldmere Plumbing (business and services), Northfold Studio (portfolio), The Slow Allotment (blog), Wenlow Type Day (a one-day event) and Fernhollow Pottery (a shop window that takes orders by email). Each demo folder has a `demo.json` with its name, description and site type (`business`, `portfolio`, `blog`, `event` or `shop`). Each opens as a new, unsaved site to take apart, and Preview shows the finished site, every page, without replacing the site you are working on. Picture credits are in [frontend/public/demos/CREDITS.md](frontend/public/demos/CREDITS.md).

## Built for agents

One MCP server and one command line reach the same running document as the editor.

```sh
./formweb run --list                              # list the engine commands
./formweb run node.update id=headline 'patch={"text":"Hello"}'   # edit the open site
./formweb agents sync --check                     # check the skill mirrors and agents/manifest.json for drift
./formweb run mcp                                 # MCP server on stdio for Claude Code, Codex, OpenCode, Grok Build, Cursor and Antigravity (mcp alone works too)
./formweb run mcp --check                         # its version and number of tools as one JSON line
./formweb library list scroll                     # find library sections (also: insert, preset, starter)
./formweb library insert formcut-proxy-monitor tint=#ff9a3c   # insert one, re-cast, as one undo step
```

Agents can also start a blank site, set native motion and variables, build and place page components, insert, re-cast and import library sections, import a whole static site from a zip, and send the site to FormPublisher, and copy and paste an element between pages, with 17 authoring tools, `copy_element` and `paste_element` among them (104 MCP tools in all), described in [docs/ADVANCED_SCHEMA.md](docs/ADVANCED_SCHEMA.md).

`.mcp.json`, `.codex/config.toml` and `.cursor/mcp.json` are already wired in this repo; Grok Build reads `.mcp.json` like Claude Code. In the editor's dock, Claude Code, Codex, OpenCode, Grok Build, Cursor and Antigravity each open in a tab with FormWeb's tools, Ollama opens on the model chosen in Preferences, the AI providers tab says which provider writes, and a program that is not on the computer yet has an Install button that runs its maker's installer in a tab, with the command shown. Start with the [agent quick start](docs/AGENT_QUICKSTART.md) and [`AGENTS.md`](AGENTS.md).

## Under the hood

- **Rust engine:** atomic commands, revisions, undo and redo, component propagation and the static compiler.
- **Python service:** FastAPI bridge for persistence, forms, local releases, HTTP and the official-SDK MCP server.
- **Vanilla TypeScript:** a Vite editor with one command registry behind every menu, button and shortcut.
- **Local data:** SQLite autosave and portable `.fweb` projects with history and assets; projects over 64 MiB save as a version 2 zip.
- **Editing:** Edit > Copy, Cut and Paste element (`Mod+C`, `Mod+X`, `Mod+V`) move an element with its motion, code, variables, design tokens, CMS collections and pictures between pages and sites (and, through 15-minute clip links for large pictures and videos, between FormWeb installations on the same computer), Edit > Duplicate element (`Mod+D`, or `Shift+Mod+D` always) copies it in place, and agents do the same with `copy_element` and `paste_element`; code components can carry a light-theme poster.
- **Tested:** backend tests in `backend/tests` and engine tests in `native/crates/*/tests`, run in CI.

## AI providers, menus and the titlebar

- **AI providers.** AI copy and Generate pages write with the provider chosen in Preferences > Plugins > AI providers: OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio or your own OpenAI-compatible service, or, as before, the family setting in FormVis. Keys stay in the system keychain (or FormWeb's encrypted key file where there is none) and go only to that provider.
- **Menus and the titlebar.** On Linux and Windows FormWeb draws its own titlebar: icon, menus, the site's name, and minimise, maximise and close. On Linux, Preferences > Interface > Window can hand the titlebar back to the desktop. On macOS the menus live only in the system menu bar.

## Android

FormWeb for Android is the same window and the same engine: the engine's Python runs inside the app (Chaquopy), the Rust document engine and FormSlot run as their own programs, and the window lays itself out for the device (the desktop layout on a large screen with a mouse, touch-sized on tablets, one column on phones). It needs Android 14 or newer on a 64-bit ARM device.

- `.fweb` projects and `.fpub` packages open in FormWeb from a file manager or another app's Share; downloads and exports are saved where you choose.
- Claude Code, Codex, OpenCode and Grok Build run in [Termux](https://termux.dev): the dock's Termux agents tab lists the ones Termux has, or the two setup steps (the "Run commands in Termux environment" permission and `allow-external-apps=true`).
- Desktop only, and the app says so: terminal tabs, building code components (Node.js and TypeScript), `.fig` files compressed with Zstandard.
- Build it with `setup/build_android`; see [android/README.md](android/README.md). Releases come from FormCompiler like the desktop builds.

<!-- formbench:start -->
## FormBench

<p>
  <a href="https://formai.tools/benchmarks/formweb/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://formai.tools/benchmarks/formweb/score-dark.svg">
      <img src="https://formai.tools/benchmarks/formweb/score.svg" alt="FormWeb's current FormBench scores: Parity and Beyond" width="720">
    </picture>
  </a>
</p>

How FormWeb compares with what it replaces and with its open rivals, check by check: [formai.tools/benchmarks/formweb](https://formai.tools/benchmarks/formweb/). The picture always shows the newest scores.
<!-- formbench:end -->

## Download

| Platform | Download | Release |
|---|---|---|
| macOS | [Download FormWeb for macOS](https://formai.tools/get/formweb/macos) | [FormWeb releases on FormCompiler](https://github.com/nodemode-dev/formcompiler/releases?q=formweb-v&expanded=true) |
| Windows | [Download FormWeb for Windows](https://formai.tools/get/formweb/windows) | [FormWeb releases on FormCompiler](https://github.com/nodemode-dev/formcompiler/releases?q=formweb-v&expanded=true) |
| Linux | [Download FormWeb for Linux](https://formai.tools/get/formweb/linux) | [FormWeb releases on FormCompiler](https://github.com/nodemode-dev/formcompiler/releases?q=formweb-v&expanded=true) |

All FormWeb builds are compiled and released from [FormCompiler](https://github.com/nodemode-dev/formcompiler); this repo holds the source.

## Run it from source

Prefer it in your browser, or want to contribute? Run the web UI straight from this repo.

**Requires:** Node 22.12 or newer, Python 3.12 or newer, Rust stable and git.

```sh
git clone git@github.com:nodemode-dev/formweb.git
cd formweb
./formweb install   # builds the Rust engine, installs the backend venv and frontend packages
./formweb boot      # web UI at http://localhost:5240, API at http://127.0.0.1:8240
```

`./formweb build` then `./formweb serve` runs the compiled editor on http://127.0.0.1:8240. `./formweb doctor` checks your setup, and `./build_app` builds the desktop app.

On Windows use `formweb.bat install` and `formweb.bat boot`. The MCP endpoint is http://127.0.0.1:8240/mcp once Agents is enabled.

**Desktop shell on Linux.** Install the WebKitGTK packages, then build the shell:

```sh
sudo apt-get install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libsoup-3.0-dev libjavascriptcoregtk-4.1-dev
cd src-tauri && cargo build --release   # about 6 minutes; binary at src-tauri/target/release/formweb
```

The [manual](docs/MANUAL.md#desktop-shell-on-linux) has the run steps and two WebKitGTK notes.

Settings live in `backend/.env` (see `backend/.env.example`): `FORMWEB_DATA_DIR`, `FORMWEB_CORE_BIN`, `FORMWEB_AGENTS`, `FORMWEB_AUTH_TOKEN`, `FORMWEB_PORT` and `FORMWEB_ORIGINS`. `FORMWEB_CLIP_SECONDS` (10 to 3600, default 900) sets how long a copy's clip link lives.

> [!IMPORTANT]
> **Status:** live. FormWeb is built and released for macOS, Windows and Linux. Provider adapters need server credentials. See the [Studio guide](docs/ADVANCED_GUIDE.md).

**Contributing:** branch from `main`, keep changes to source here, and leave packaging and releases to formcompiler. See [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), [`.docs/BRANCHING.md`](.docs/BRANCHING.md) and [`AGENTS.md`](AGENTS.md). Report security issues privately as [`SECURITY.md`](SECURITY.md) describes.

## Repository

| Path | What it is |
|---|---|
| `native/crates/` | Rust model, engine, exporter, core process and GPU renderer |
| `backend/app/` | Process bridge, persistence, forms, local releases, HTTP and MCP |
| `frontend/src/` | The editor: canvas, layers, inspector and commands |
| `src-tauri/` | The desktop shell |
| `setup/` | Install, build, doctor, stdio proxy and skill mirroring |
| `docs/` | Manual, guides and parity comparisons |

Docs: [`.docs/wiki`](.docs/wiki) · Agents: [`CLAUDE.md`](CLAUDE.md), [`AGENTS.md`](AGENTS.md) · Contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), [`SECURITY.md`](SECURITY.md), [`.docs/BRANCHING.md`](.docs/BRANCHING.md)

<br>

---

## Maintainers

| Maintainer | Role |
|---|---|
| [@nodemode-ai](https://github.com/nodemode-ai) | Owner |
| [@gbarnai](https://github.com/gbarnai) | Co-owner |

Code owners are set in [`.github/CODEOWNERS`](.github/CODEOWNERS).

## License

FormWeb is licensed under the Apache License 2.0 ([`LICENSE`](LICENSE), SPDX `Apache-2.0`). Copyright 2026 NodeAgentc, Inc. Third-party notices: [`NOTICE.md`](NOTICE.md), [`LICENSES.md`](LICENSES.md) (what each component is and why it is there) and [`THIRD-PARTY-NOTICES.txt`](THIRD-PARTY-NOTICES.txt) (the full licence texts of everything the app ships, also in Settings > About).

<sub>Screenshot content: CC0 photos from Poly Haven, cropped.</sub>

<sub>Framer is a trademark of Framer B.V. Webflow is a trademark of Webflow, Inc. Adobe and Illustrator are trademarks of Adobe. They are named only to describe what FormWeb was researched against; FormWeb is not affiliated with or endorsed by them.</sub>
