# User Manual

This is the user manual for FormWeb. FormWeb is a visual website builder: you place sections, text, pictures and buttons on a page, style them, and see the page as you work. It runs on your own computer, needs no account, keeps your work as an editable project file (`.fweb`), and exports the finished site as plain HTML, CSS and JavaScript in a zip that any web host can serve.

A step by step guide with a screenshot for every step is in the repository: [the FormWeb guide](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/README.md). The [full reference](https://github.com/nodemode-dev/formweb/blob/main/docs/MANUAL.md) spells out every rule.

## A map of the window

| Area | What it holds |
| --- | --- |
| Top bar, first row | The menus File, Edit, View, Insert, Page, Arrange, Vector, CMS, Window and Help, then buttons for Terminal, Claude Code, Chat with Claude, Undo, Redo, Settings, light or dark theme and Search commands, a workspace picker (Design, Content, Build, Focus), **Preview**, the button that opens or refreshes the live responsive preview, and **Publish** |
| Top bar, second row | The site name, the Desktop, Tablet and Mobile buttons with the breakpoint list and the width box, the language list, **Export** and **Audit** |
| Left panel | The icon rail (Pages and layers, Insert, Library, Assets, Design system, Brand kit, Team libraries, CMS, Localization, Website studio, SEO and accessibility, Publish, Agent Connect, Terminal and Settings), then the **PAGES** and **LAYERS** lists |
| Canvas | The open page at the width of the picked breakpoint, with the selection path above it and two buttons that show the page's own dark or light theme |
| Right panel | The **Design**, **Motion**, **Content** and **Page** tabs, the **Inspect** button and the **Search properties** field |
| Bottom toolbar | Select several, Frame, Quick insert, Vector panel, Edit text, Stock icons and photos and Search commands, then Design, Motion, Play prototype and Inspect (View > Bottom toolbar turns it off or on) |
| Status line | The last line of the window: what FormWeb just did, for example "Section inserted. The operation is one undo step." |
| Agent dock | Terminal, Claude Code, Chat and the other agent tabs (View > Toggle agent dock, Ctrl+J) |

On a narrow window, menus that do not fit move into a **More menus** button (three dots) at the end of the menu row.

## Chapters

| Chapter | What it covers |
| --- | --- |
| [[Manual-Start-and-Files]] | Home, the eight demos, new sites, opening, saving, importing, `.fweb` and `.fpub` files |
| [[Manual-Pages-Layers-and-Canvas]] | The Pages and Layers lists, selecting, dragging, the right-click menus, the Edit, Insert, Page and Arrange menus |
| [[Manual-Design-and-Inspector]] | The right panel tabs, breakpoints, design tokens, variables, the brand kit, Assets and Inspect |
| [[Manual-Timeline]] | The optional Timeline (anime.js) plugin: keys, eases, labels, nested timelines, triggers and export |
| [[Manual-Vector-and-Boards]] | The Vector menu and tools, design board pages, frames and Play prototype |
| [[Manual-CMS-Library-and-Components]] | CMS collections, localization, the Library, components, stock icons and photos, team libraries, Website studio |
| [[Manual-Preview-Audit-and-Export]] | Preview as published, the Live responsive preview, the audit, export, Publish and Send to FormPublisher |
| [[Manual-Agents-and-AI]] | The agent dock, Claude Code, Chat, Codex, OpenCode, Grok Build, Cursor, Antigravity, Ollama, Agent Connect and AI providers |
| [[Manual-Menus]] | Every menu and what each command in it does |
| [[Manual-Settings-and-Shortcuts]] | Preferences, themes, interface size, languages, every keyboard shortcut, and how the desktop app differs |
| [[Manual-Android]] | FormWeb on Android phones and tablets, touch, opening and saving files, Termux agents |
| [[Troubleshooting]] | What to do when something goes wrong |

## Common tasks

Make a site from a starter:

1. Open **Help > Demos** and pick one of the five starters (Coldmere Plumbing, Northfold Studio, The Slow Allotment, Wenlow Type Day or Fernhollow Pottery).
2. Change the text by double-clicking it on the canvas.
3. **File > Save** (Ctrl+S, Cmd+S on a Mac) to keep it as a project.
4. **Page > Run SEO and accessibility audit**, fix what it lists.
5. **File > Export static site** to get the zip.

Add a page: **Page > Add page...** (or the plus in the PAGES heading) opens the Add page dialog; fill it in and press **Add page**. Change the home page: right-click the page in PAGES and choose **Set as home page**.

Undo anything: **Edit > Undo** (Ctrl+Z, Cmd+Z). Every change, including an agent's, is one undo step.

Find any command: **View > Search commands** (Ctrl+K, Cmd+K) and type part of its name, in your interface language or in English.

## Related

[[Guide]] · [The full reference](https://github.com/nodemode-dev/formweb/blob/main/docs/MANUAL.md) · [Website studio guide](https://github.com/nodemode-dev/formweb/blob/main/docs/ADVANCED_GUIDE.md) · [The section library](https://github.com/nodemode-dev/formweb/blob/main/docs/LIBRARY.md) · [[Troubleshooting]]
