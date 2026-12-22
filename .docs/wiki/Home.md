# FormWeb

FormWeb is the form family's visual website authoring application. A Rust engine owns editable sites and exports browser-native HTML, CSS and JavaScript. A Python/FastAPI service supplies projects, local publications, forms and MCP. A vanilla TypeScript/Vite window displays and changes the same engine state.

Release version: 0.49.0. The same number is in `VERSION`, `src-tauri/tauri.conf.json` and every other version site in [[Releasing]].

**Stack:** Rust engine, Python 3.12 and FastAPI service, vanilla TypeScript and Vite window, Tauri 2 desktop shell, Kotlin and Chaquopy Android shell · **Platforms:** web (from source), macOS, Windows, Linux, Android (in testing) · **Author:** nodemode-ai

## Status at a glance

| Area | State |
| --- | --- |
| Visual editor, engine, export, local publishing | Stable, in daily use, covered by CI |
| Desktop apps (macOS, Windows, Linux) | Built and released by formcompiler; this repository's checks never launch a package |
| Android app (v0.45.0) | **In testing**: the APK is built by formcompiler's experimental android extra and has not been run on a device · see [[Android]] |
| AI providers, OpenCode and Ollama in the dock (v0.45.0) | **In testing**: no live provider calls or real installs were run · see [[Agents-and-MCP]] |
| `.fig` import | Working, read only; some gradients and nested instances are approximate |
| Prototype flows | Play only; the exported site does not run them |
| Timeline (anime.js) | Working; anime.js is an optional plugin a person installs · see [[Manual-Timeline]] |
| Outside hosting | **Not built**: no external hosting account is provisioned |

## Surfaces

| Surface | Current boundary |
| --- | --- |
| Visual editor | 303 commands behind the menus, shortcuts and search, 94 Website studio workflows, stable design canvas and isolated compiled Preview |
| Rust engine | Validated advanced groups, 91 atomic commands, persistent history, compiler and audit |
| Python service | Scoped projects/branches, releases/forms/delivery, visitor services and configured adapters |
| MCP | 106 official SDK tools (`TOOLS` in `backend/app/mcp_server.py`), 17 resources and 5 prompts over HTTP and stdio, with attributed project roles |
| Hosting | Versioned local publication; no external hosting account provisioned |
| Desktop | Browser application, plus desktop packages for macOS, Windows and Linux that formcompiler builds and releases (the README's Download table links them; the macOS build is signed there). `./build_app` builds the same desktop app locally with a frozen engine; this repository's checks do not launch a package, and the Windows launchers and native bundles stay unverified here |
| Editor | Agent dock (terminal, Claude Code, Chat, Codex, OpenCode, Grok Build, Cursor, Antigravity, Ollama, AI providers), vector tools, one command registry with real shortcuts, 26 interface languages ([[Languages]]) |
| Android | The same window and engine on Android 14 or later, arm64; Termux agents; saves through ACTION_CREATE_DOCUMENT ([[Android]]) |
| Vendor parity | `docs/comparisons/` holds the current `FormWeb-Parity_v[version].html` (Framer, Figma, Webflow and Canva, the only comparison targets, with every release's score) and the FormAI matrix beside it, both built from `docs/comparisons/data/formweb-parity.json` plus the vendor lanes in `vendor-lanes.json` by `./formweb comparisons build` and `embed`; research, audits and verification records ship in the planning sidecar |

## Where to go

- Using the app: [[User-Manual]], then [[Manual-Start-and-Files]] · [[Manual-Pages-Layers-and-Canvas]] · [[Manual-Design-and-Inspector]] · [[Manual-Timeline]] · [[Manual-Vector-and-Boards]] · [[Manual-CMS-Library-and-Components]] · [[Manual-Preview-Audit-and-Export]] · [[Manual-Agents-and-AI]] · [[Manual-Menus]] · [[Manual-Settings-and-Shortcuts]] · [[Manual-Android]]
- The pictured step by step guide: [[Guide]] (source in `docs/guide/`); the full reference is [docs/MANUAL.md](https://github.com/nodemode-dev/formweb/blob/main/docs/MANUAL.md)
- New machine or new contributor: [[Getting-Started]]
- How the parts fit: [[Architecture]]
- Subsystems: [[Engine]] · [[Advanced-Studio]] · [[Library]] · [[Agents-and-MCP]] · [[Languages]] · [[Project-Format]] · [[Publishing]] · [[Android]]
- Conventions, CI and branches: [[Development-Workflow]] · [[Verification]]
- Cutting a release: [[Releasing]]
- Something broke: [[Troubleshooting]]

The [agent quick start](https://github.com/nodemode-dev/formweb/blob/main/docs/AGENT_QUICKSTART.md) connects the operating skill with real MCP; the [Studio guide](https://github.com/nodemode-dev/formweb/blob/main/docs/ADVANCED_GUIDE.md) describes the consuming editor workflows.

## Editing this wiki

The source of truth for the wiki is `.docs/wiki/` in this code repository. Edit these files on a `docs/*` branch in a reviewed pull request. The `wiki` workflow (`.github/workflows/wiki.yml`) publishes the folder to the GitHub wiki on every push to main that changes `.docs/wiki/`, and can be run by hand from the Actions tab. It mirrors the folder, so a page removed here is removed there, and direct edits in the GitHub wiki UI are overwritten by the next publish. The GitHub wiki must have one page created by hand once before the first publish, because the workflow clones the wiki repository and that repository does not exist until then.

The User Manual pages are also the FormWeb manual on [formai.tools](https://formai.tools/manuals/formweb/), which reads this wiki about every ten minutes. It shows the pages listed under User Manual in `_Sidebar.md`, in that order, and names each chapter after its page's first heading. A page's Related section is left out there when it holds only links.

Links from a page into the repository are full `https://github.com/nodemode-dev/formweb/blob/main/...` addresses: a relative path works in the repository and breaks in the wiki.

Changing a subsystem's contract means updating its page in the same pull request.

Formatting rule for every page: no emoji, and no em dash (use the interpunct `·`, a comma, a colon or parentheses). Full words, real paths, versions written `v1.2.3`, times in US Eastern.
