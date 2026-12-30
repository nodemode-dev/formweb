# Changelog

## 0.50.2 · 2026-12-29

- The live responsive preview stays off when you switch it off in the moment it finishes loading. Before, it could still appear and cover the design canvas until your next change.
- Preview as published shows the whole phone or tablet when you pick its width before the page has loaded. Before, the top and bottom could be cut off until you picked the width again.

## 0.50.1 · 2026-12-29

A small release for Android. On macOS, Windows and Linux nothing changes.

- On Android the service answers only FormWeb's own window. Previews, published sites and their forms work as before, and outside agents still need Agents turned on.

## 0.50.0 · 2026-12-25

- Every project you save opens again. A large site with a long undo history could be saved and was then refused with "Native history exceeds 32 MiB."; files saved that way open now, and a history that is too long loses its oldest steps instead.
- Editing no longer slows down with every undo step. An edit stores the site alone; the undo history follows about 3 seconds after the last edit, and on saving, opening another project and closing. After a crash the newest site comes back, with the last few edits as one undo step.
- Large sites in Cyrillic and other non-Latin scripts save, reopen and start, and a project file holds up to 5,000 pictures (it was 500).
- A page's password belongs to the page and stays with it when the address changes, in the releases you published before as well. A deleted page with a password no longer stops an export, and Remove also works for a password on an address that has no page of its own.
- A new page address takes the links, click actions, form redirects, redirect targets, robots paths and members-only gate that name the old one along, in the same undo step. Addresses inside code sections do not follow.
- The audit lists links, actions and form redirects to an address where the site publishes no page (`link.unknown-page`), and elements a browser does not keep where the canvas shows them (`html.nesting`). Sites that already have them show new rows.
- Components can be deleted with the bin in the Insert panel once no linked instance is left, and then the original and its page can be deleted too. For agents: the `component.remove` command, through `edit_components` or `apply_commands`.
- Deleting an element that a CMS list, a click action, an overlay, a timeline, a form rule or a component property points at works, and takes that reference along in one undo step. An element that a component slot fills stays protected, and the message names the component.
- Drop-downs in forms can be sent from translated pages; the inbox gets the default language's label from every language.
- A color, size or variable with a bracket or quote left open is refused with a sentence that says what is missing, because on the published site it switched off the styles after it. Older projects open as before: FormWeb closes such a value and says where.
- An element can no longer be put where a browser would take it out again, such as a box in a paragraph or a link in a link. Pastes and imports keep theirs, with a note.
- A second FormWeb window shows the site, says that another window has it open and has its editing controls switched off. When the first window is closed, start FormWeb again to edit in another one.
- Send to FormPublisher puts the site in FormPublisher's inbox when something else answers at its address.
- `CONTRIBUTING.md` says how contributors keep the credit for their commits.
- Not done yet: a drop-down whose options come from a CMS list cannot be sent, and renaming a form field that has a rule is still refused.
- Not run here: the desktop app, Windows and macOS, Android, a real `.fig` file and a screen reader.

## 0.49.1 · 2026-12-23

- Right-clicking the window no longer opens the browser's menu (Back, Refresh, Save as, Print), and neither does the canvas, the Play window or a demo's preview. Text fields and the terminal keep Cut, Copy and Paste, and FormWeb's own right-click menus work as before. Exported and published sites are unchanged.
- Desktop app: the live responsive preview and Preview as published no longer open the browser's menu either. With FormWeb open in a browser from source, those two previews still do.
- Not run here: the desktop app, Windows and macOS.

## 0.49.0 · 2026-12-21

- `formweb run mcp` starts the MCP server, from the source folder and from the installed app (`formweb-engine run mcp`). `mcp` alone and `--mcp` still work, and `run mcp --check` prints the version and the number of tools. The tool list answers with the app closed; a tool call then says that FormWeb is not open.
- Windows: two ways a start could hang are closed. The engine no longer asks a Windows service (WMI) that may never answer, and nothing it loads or starts can wait on the pipe to its window, which stopped FormWav on one PC. Neither was reported for FormWeb. The engine ships as one folder, so it does not unpack itself at each start.
- All 26 family themes are in Preferences > Interface: Ember, Violet Haze, Slate, Mono Ink, Deep Ocean, Rose Noir, Terminal Green, High Contrast, Graphite, Dusk, Fjord, Aurora and Cocoa join the list. FormWeb's own looks follow under More looks.
- The agent dock's tour shows once. Skip, Done or closing the dock ends it for good, and Preferences > Plugins has Show agent dock tour again.
- The desktop app keeps your theme, panel widths and other choices when its engine gets another address at the next start.
- Home: the side panel's edge can be dragged, moved with the arrow keys and reset with a double-click; Agents opens Agent Connect; Back to Editor has a fixed row at the top.
- Preferences: arrow keys, Home and End move through the sections, and the window can be dragged by its title and remembers its place. The gear is the family's, at the right end of the title bar.
- Every drop-down list now looks like FormWeb's menus in every theme, with a search field in long lists.
- Preferences shows which AI provider keys are saved without opening the system keychain. A keychain that refuses a new key no longer loses it: it goes to FormWeb's encrypted key file.
- Not run here: the desktop app, Windows and macOS, Android, a real keychain and a screen reader.

## 0.48.1 · 2026-12-18

- Issue #66 follow-ups on the compact Design pane. Weight shows its names again: "400 Normal" and "700 Bold" in the list and in the try list, and the try bar says "Trying: 400 Normal". Search properties finds 700 under "bold".
- The flex picker has Justify and Align menu buttons beside Row, Column, Reverse and Wrap. Justify reaches Space between, Space around and Space evenly, Align reaches Stretch and Baseline, and the 3 by 3 grid shows a spread axis as a whole row and a stretched axis as a whole column.
- A copied element now carries the tokens it uses. Pasting it into another site reuses a token with the same name and values, adds a missing one, and leaves out breakpoints that site does not have. Before, such a paste was refused ("uses unknown token"), or picked up a different token that happened to have the same id. When a token of the same name has other values, one dialog asks whether to use this site's tokens or add the copies under new names ("Brand 2"). Agents pass the same choice as `styleSources` to `/api/paste` and as `style_sources` to `paste_element`.
- While you edit a token, a field where the element's own value wins over it is marked: its label turns red, its value is struck through, and the tooltip names the value. A small x button, and Remove from element in the label's menu, clear the element's value at this breakpoint and the wider ones, so the token's value shows.
- Each Search properties result has an arrow that opens its tab, unfolds its section and Advanced part, and puts you in the field. A click on the row's text still does nothing.
- Unused Design pane CSS rules and an unused search label option are removed.
- Not done yet: the guide's search screenshots still show the old sentence above the results, the grid picker's justify-items and align-items still offer start, center and end only, and unlabeled toggle groups are marked when overridden but have no x button of their own.
- Not run here: the desktop app, Windows and macOS, Android, a screen reader, and the keyring and QR code tests (their modules were not installed).

## 0.48.0 · 2026-12-18

- Issue #66 part 3, a Flash-style Timeline driven by anime.js. Window > Timeline (Ctrl+Alt+L) opens a panel under the canvas: the page's main timeline with a row per element and a row per property under it, keys, tweens with their ease, a ruler with labels and the play range, and a playhead you drag to see that frame on the canvas. Space plays, arrows step frames, FPS and Length set the timing, Loop and Yoyo repeat it.
- Keys: add a key at the playhead (K) or pick a property from the element's + list; select with a click, Shift, Ctrl or a lasso; drag to move them together, or hold Alt to stretch them; copy and paste them at the playhead; Delete removes them. Each gesture is one undo step. Eases are anime.js eases: linear, the in, out, inOut and outIn families (Quad to Bounce, Back and Elastic with settings), steps, cubicBezier and spring. Properties are Move X and Y, Rotate, Scale, Skew, Opacity, Width, Height, Top, Left, Color, Background, Border color, Radius, Letter spacing, Filter and Shadow.
- Nested timelines: a group or component can hold its own timeline with its own length, loop and start. It plays inside its parent as one bar; double-click it to open it, and the path above (or Esc) takes you back out.
- Each main timeline plays on load, on scroll (scrubbed between a start and an end marker), in view, or on click or hover of an element. Exported pages that use a timeline get the installed anime.js as its own file with its MIT licence at the top and a small `assets/timelines.js` that builds the timelines; other pages get nothing extra. Animated elements stay hidden until the first frame is drawn, and reduced motion shows the end state without playing. Reveals, scenes, loops and the rest of the Motion tab are unchanged.
- anime.js is an optional plugin, not part of FormWeb's source or installers. Preferences > Plugins or the Timeline panel checks the npm registry for the latest anime.js, shows its version and sha512 hash, and installs exactly that after checking the download against the hash; a mismatch is refused. Nothing updates on its own: Check for update shows a newer version before Install replaces the old one. Settings > About lists the installed licence. Without the plugin everything else works, a project with timelines offers to install it and keeps its timelines, and an export leaves timelines out and says so.
- For agents: ten `timeline.*` engine commands through `apply_commands` and the new `edit_timelines` tool (106 tools), in `docs/AGENT_QUICKSTART.md` and `docs/ADVANCED_SCHEMA.md`. Installing the plugin stays the person's step.
- Not done yet: copying an element does not copy a nested timeline it owns, and the canvas preview of springs and steps follows the same curves as anime.js but is drawn by FormWeb.
- Not run here: the desktop app, Windows and macOS, Android, a screen reader, and the window test files outside the Design pane, motion and export.

## 0.47.0 · 2026-12-17

- Issue #66, a compact Design pane. Layout, now the last of the compact sections so the fields above it keep their place from one element to the next, has the Display buttons (and a Display menu in Advanced for the rest); for flex, a 3 by 3 picker that sets both alignments at once, icon buttons for direction, reverse and wrap, and column and row gaps with a link button; for grid, a small preview of the tracks, Configure grid for the column and row tracks, the same picker and the fill order. An element inside a flex or grid parent gets Flex child or Grid child: sizing, Auto, Area or Manual placement with column and row spans, align, justify and order as icon buttons.
- Space is a box: margin outside, padding inside, each side typed in place or dragged. Alt changes the opposite side too, Shift all four, in one undo step. Size puts Width, Height, Min and Max of each and Aspect ratio in two columns, each with its unit (PX, %, REM and so on) and its keywords (auto, none, fit-content). Typography has Family, Weight, Color, then Font size, Line height and Letter spacing, icon buttons for alignment, underline and strikethrough, case and italic, and Text shadows with its +.
- The compact fields' labels say where a value comes from: blue when it is set here, orange when it comes from a wider breakpoint, green when it comes from a token, plain when it is not set. Click the label for Reset; drag the label or the number to change it. Opacity, Width, Height, Max width, Gap, Padding, Margin, Radius, Font size, Line height, Letter spacing, Top and Left keep their slim slider under the box, their unit list, Reset and the `</>` switch, and the sliders edit the picked token too. Rarer properties sit in each section's Advanced part, open at first, and Search properties finds them.
- Issue #66, Style sources. A bar at the top of the Design pane shows Local and the element's tokens. Type a name to create a token or pick an existing one; every Design field then edits that token, on every element that uses it, at the breakpoint you are on. A token's menu has Rename, Duplicate, Copy, Lock, Detach, Remove from element, Move left and right, Delete, and the states :hover, :focus-visible, :focus-within, :active, ::before and ::after; the Local menu has Copy, Convert to token, Clear styles and the same states. A line at the bottom of each menu says what the item under the pointer does. Each change is one undo step.
- Exported pages get one class per token, named after it, with its states and breakpoints, before the element's own rules, so the element's own styles win; when two tokens set the same property, the later one in the element's list wins. The canvas shows the same.
- The Design system dialog calls its custom properties CSS variables, so they are not mixed up with style tokens.
- For agents: thirteen `stylesource.*` engine commands through `apply_commands` and the new `edit_style_sources` tool, in `docs/AGENT_QUICKSTART.md` and `docs/ADVANCED_SCHEMA.md`.
- Not done yet: a copied element pasted into another site does not bring its tokens; the anime.js timeline from the same issue is planned separately.
- Not run here: the desktop app, Windows and macOS, and a screen reader.

## 0.46.0 · 2026-12-17

- Issue #64, SVG import. Drop an SVG on the window, paste one (the file or its markup), or pick it with File > Import SVG, image or font..., and choose how it comes in: as vector, editable paths in a vector element that you change with the Vector tools, or as an image. The file keeps its viewBox and its size. Scripts, foreignObject, event attributes such as onload, links and anything the file would load from elsewhere are removed before it reaches the page, and the dialog says how many parts were removed. Vector > Import SVG... uses the same cleaning and now also keeps the viewBox and size, takes fills set by class in the file's style sheet, and brings in shapes placed with `<use>`.
- More files come in by drop, paste and File > Import: PNG, JPEG, WebP and GIF images are inserted at their own size; AVIF, BMP and ICO images (and TIFF or HEIC where your browser reads them) are converted to WebP or PNG first; a WOFF2 font goes into the project's fonts, named from its file name (Inter-BoldItalic.woff2 is Inter, bold, italic); a .fweb or .fpub project and a .fig file open their usual import.
- Not added, and why: TTF, OTF and WOFF fonts (convert them to WOFF2 first; FormWeb's fonts and exports are WOFF2), PDF pages (nothing in FormWeb draws PDF pages), Lottie animations (no player), and pasting HTML, CSS or Markdown as elements (HTML comes in through Import HTML files and the section converter).
- Vite 8.3.8 for the editor's build (GHSA-p4f5-76q4-ffq7).
- Not run here: the desktop app, Windows and macOS, and a drop or paste in a real browser window.

## 0.45.0 · 2026-12-15

- FormWeb for Android. The same window and engine on Android 14 and newer (64-bit ARM): the desktop layout on a large screen with a mouse, touch-sized controls on tablets, one column on phones, and the full menu row on every one. `.fweb` projects and `.fpub` packages open from a file manager or another app's Share, and downloads and exports are saved where you choose. Claude Code, Codex, OpenCode and Grok Build run in Termux from the dock's Termux agents tab. Terminal tabs, building code components and `.fig` files compressed with Zstandard stay on the desktop, and the app says so.
- AI providers. AI copy and Generate pages can write with OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio or your own OpenAI-compatible service, chosen in Preferences > Plugins > AI providers, or with FormVis's setting as before (still the default). Keys stay in the system keychain, or in FormWeb's encrypted key file where there is none, and go only to that provider.
- OpenCode and Ollama in the dock, the View menu and More agents' Install buttons. OpenCode opens with FormWeb's tools; Ollama opens on the model chosen in Preferences, and the dock says when an Ollama server answers but the program is not installed. Grok is now labelled Grok Build. The dock has an AI providers tab on every system.
- FormWeb's own titlebar on Linux and Windows: icon, menus, the site's name, and minimise, maximise and close, with dragging, double-click to maximise and resize edges. On Linux, Preferences > Interface > Window can hand the titlebar back to the desktop. On macOS the menus are only in the system menu bar, and View > Menus in Window is gone.
- The formvis and formlit hints name where FormPortal installed them, honouring FormPortal's own apps folder setting.
- FormSlot, the family's codebase memory for agents, ships inside the Android app as its own program (GPL-3.0; see NOTICE.md).
- Not run here: the Android app (built by FormCompiler), the desktop window under Tauri, macOS and Windows, live provider calls, and real installs of OpenCode, Ollama and Termux.

## 0.44.0 · 2026-12-11

- Issue #59. A design board's name now moves with the board while you drag it; it used to travel twice as far and jump back on release.
- Value lists in the Design inspector. A field that showed only Auto / inherit and has known values (width, height, max width, gap, padding, margin, grid tracks, flex, radius, border, opacity, font size, line height, letter spacing, family and more) has a caret at its end, and Alt+Down opens the same menu: the CSS keywords and common values for that property, with the current one ticked. Family lists the site's own fonts first.
- Add buttons for effects. Filter, Backdrop filter and Shadow, and the new Transform, Transition and Text shadow fields in Effects, have a + in their label: pick a filter function, a transform, a shadow preset or the property to transition, and each layer gets its own row under the field to edit or remove. The field still holds the one CSS value, so typing it by hand works as before.
- Bottom toolbar: a bar under the canvas, like Figma's, that never covers the page you are editing, with Select several, Frame, Quick insert, Vector panel, Edit text, Stock icons and photos and Search commands, then the Design, Motion, Play prototype and Inspect buttons. View > Bottom toolbar turns it off or on; the choice is kept on this computer.
- Fixed: the selection, marked, text editing and hover outlines on the canvas follow the editor's accent instead of staying orange.
- Fixed: at large interface sizes the Home side panel's header no longer cuts "by nodemode.ai" short (it moves under FormWeb when the row is short), and the canvas width field shows four-digit widths in full.
- Not run here: the desktop app, Windows and macOS, and a screen reader.

## 0.43.0 · 2026-12-11

- Grok is the fifth agent program. Grok (xAI's `grok` program, Grok Build) opens in a dock tab with FormWeb's tools like Claude Code, Codex, Cursor and Antigravity; its tab gets FormWeb's entry in a `.mcp.json` of its own folder, readable only by you, taken out when the tab closes. The shared agent finder is 1.2.0 and the shared dock is module 2.3.0.
- Install buttons. A program that is not on the computer has an Install button in the dock's More agents menu (and Claude Code in its note); one click runs its maker's official installer in a new terminal tab, with the command shown, and the program opens when the install is done. View > Install Claude Code, Codex, Cursor, Antigravity and Grok do the same. Grok needs a SuperGrok or X Premium+ plan to sign in.
- The dock opens on Claude Code when it has no tab and Claude Code is installed.
- Windows: Claude Code starts in a tab even when the command interpreter would refuse its words: its note goes in a private file, paths with spaces use their short names, and a first prompt that cannot pass is typed into the tab once it is ready. Codex's settings take a form without quotes when needed. The shell tab starts your shell (COMSPEC, else PowerShell) when COMSPEC is quoted, in a spaced folder or missing.
- Chat sends your message to Claude Code on standard input instead of its command line, on every system.
- The Windows installer ends a running `formweb-engine.exe` before it replaces or removes its files, so an update no longer stops with a locked-file error.
- Linux AppImage no longer crashes at start on Wayland desktops; it uses the system's Wayland libraries when present; FORMWEB_BUNDLED_WAYLAND=1 keeps the AppImage's own copies; deb, rpm and Flatpak are not affected.
- The Linux AppImage adds itself to your applications menu, with its icon, the first time it starts. A notice says so once with a Remove button, and Preferences > General has "Add to the applications menu (AppImage)" to turn it off or on at any time.
- Interface size: Preferences > Interface has presets of 75, 90, 100, 110, 125 and 150% and a custom size from 50 to 200%, and View has Zoom In, Zoom Out and Actual Size (Ctrl or Cmd with =, - and 0). The desktop app uses the window's own page zoom, so text stays sharp, and the size is applied before the window paints.
- Themes: 26 themes, with FORM-DARK, Paper, Mist, Sage and Blossom new and AMOLED Black now true black on every surface. New people start on FORM-DARK with FormWeb's cyan accent; if you already chose a theme, your theme and accent stay as they were, and the new themes are in Preferences > Interface. Themes that left the menu still apply if you had picked one. Text on accent-coloured buttons and tabs is black or white, whichever reads better.
- The Home side panel names FormWeb by nodemode.ai, and Preferences > About shows the version.
- Fixed: a prompt sent to a running Claude Code tab arrives as one message even when it has line breaks; the engine reports dock contract 2.3.0.
- Not run here: Windows and macOS, a real Wayland desktop, real installs of the five agent programs, and signed builds.

## 0.42.1 · 2026-12-09

- The Intel Mac desktop app builds again. The 0.42.0 build stopped on Intel Macs because the bundled engine could not load its `cryptography` library, which the MCP server needs: cryptography stopped publishing Intel Mac wheels after 48.0.1, so it was compiled against Homebrew's OpenSSL, and the frozen engine picked up an older OpenSSL that lacks a function it calls. The Intel Mac app now uses cryptography 48.0.1, whose wheel carries its own OpenSSL; Apple silicon, Linux and Windows are unchanged.

## 0.42.0 · 2026-12-08

- The last of five releases for issue #52, interface design, which this release closes: `.fig` import. Together with 0.38.0 (variables with modes), 0.39.0 (design board pages), 0.40.0 (prototype flows and Play) and 0.41.0 (Inspect and Assets), FormWeb now has frames on a free canvas, prototyping, an Assets panel, an inspect view and design files coming in; team libraries were already there (**Window > Team libraries...**).
- **File > Import .fig file...** reads a `.fig` design file and lists its pages with their boards and layers. Each ticked page becomes a design board page, in one undo step, and the first one opens.
- Frames and other top-level layers become boards where they were; the frames in a section become boards of their own. Groups, rectangles, ellipses, text, images and vectors keep their size, place, fills, gradients, strokes, corner radii, shadows, blurs, opacity, rotation, flips and blend modes. Auto layout frames keep their direction, gap, padding, alignment, wrapping and stroke room; grid layouts stay grids.
- Hidden layers come in hidden; masks clip the layers above them; text keeps every style it mixes, run by run.
- Components and their instances are drawn as layers, with each instance's overrides, component properties, swapped components and shared styles. A component that changes to another variant on hover or click brings that variant in hidden, with a new **Change to** action in the Prototype section that Play runs. A layer that opens a web address on click becomes a link.
- Colour and number variables become tokens in Variables collections, with their modes; fills bound to a variable use it, and a frame that picks a mode keeps it.
- Prototype links (on click, on hover, after delay) that go to a frame, open one as an overlay, close it or go back become flows, with the starting frame as the starting board.
- Inter, used by many design files, ships with FormWeb and is added to the site's fonts when a file uses it; other fonts are named in the status line.
- Larger sites: up to 60,000 elements per site and per import (was 10,000 per site), 48 MiB of site content (was 8 MiB), `.fig` files up to 512 MiB, and flows on up to 5,000 elements. A saved project over 64 MiB is written as a version 2 `.fweb` instead of being refused.
- Checked with four community files saved by Figma (an auto layout playground, an icon set, a design system and an iOS kit). Every element of the two files with a REST export lands within 1 px of the boxes Figma reports, with the same text and fill colours; the design system and the iOS kit import, save, download, export and load back. Angular and diamond gradients and tiled images are drawn approximately, and some nested instances whose stored layout Figma had not recomputed are laid out by their auto layout rules instead.
- FormWeb reads `.fig` files; it does not write or export them. Agents have no tool for the import yet. Nothing was run in the desktop app, on Windows or macOS, in Firefox or Safari, or with a screen reader.

## 0.41.0 · 2026-12-08

- The fourth of five releases for issue #52, interface design: Inspect and Assets.
- **Inspect**, the code button beside the selected element's name (**Window > Inspect**, Ctrl+Alt+I, Cmd+Option+I on a Mac), shows a read-only spec of the element: its size as drawn, its X and Y from its board on a design board page (or from the page), its distance to its parent, the values the canvas uses grouped as Layout, Typography, Fill and stroke, Spacing and Effects with the token each one comes from, and its CSS with **Copy CSS**. Press it again, or pick a tab, to go back.
- **Assets**, a new panel in the left rail (**Window > Assets**, Ctrl+Alt+A, Cmd+Option+A on a Mac), lists the site's colors, text styles, components, variable collections and images with a search. A click fills the selected element with a color (Shift+click for its text color), applies a text style, or inserts a component or an image; each is one undo step.
- The four inspector tabs keep their place and width in every language; Inspect is a button rather than a fifth tab so they never wrap.
- Agents: `window.assets` and `window.inspect` are listed.
- Known gaps: Inspect measures what the canvas draws at the picked breakpoint and copies the CSS FormWeb stores, not the full computed CSS. Assets does not reach libraries of other sites yet. Nothing was run in the desktop app, on Windows or macOS, in Firefox or Safari, or with a screen reader.

## 0.40.0 · 2026-12-08

- The third of five releases for issue #52, interface design: prototype flows and Play.
- On a design board page, any element can lead somewhere: the **Prototype** section of the Motion tab adds interactions, each a trigger (On click, On hover, After delay), an action (Go to board, Open as overlay, Close overlay, Back), the board it goes to, and a transition (Instant, Dissolve, four slides, two pushes) with its duration. An element can have up to ten.
- **Starting board** marks the board Play opens with.
- **View > Play prototype** (Ctrl+Alt+Enter, Cmd+Option+Enter on a Mac) plays the page in a window over the editor, each board fitted to the window. Overlays open over the board with the board dimmed behind them; a click outside closes them. Restart goes back to the start and Escape leaves Play. With reduced motion turned on, transitions are instant.
- Removing a board removes the interactions that lead to it.
- Agents: `prototype.play` is listed, and the schema describes `boards.flows` and `boards.starts`; a flow whose target is not a board is refused when it is set.
- Known gaps: flows run in Play only; the exported site does not run them. Play shows the boards of the open page only, and the canvas draws no arrows between boards yet. Nothing was run in the desktop app, on Windows or macOS, in Firefox or Safari, or with a screen reader.

## 0.39.0 · 2026-12-08

- The second of five releases for issue #52, interface design: design board pages.
- **Page > New design board page** adds a free canvas for laying out screens side by side, with one Desktop frame to start. It is marked not to be indexed by search engines.
- Every element directly on a design board page is a board, with its name above it: frames, rectangles, ellipses and images alike. **Insert > Frame...** (F) adds one with a size preset (Desktop, Laptop, Tablet, Phone, Square, Presentation) or a typed size, to the right of the others.
- Drag a board, or its name, to move it anywhere; double-click the name to rename it. The canvas grows to keep room around the boards. Every move and rename is one undo step.
- The Design tab starts with a **Frame** section for boards and for any element placed by position: X, Y, W, H, rotation, corner radius, opacity, fill, stroke, stroke weight, Clip content and Frame size.
- Board sizes are free sizes, not breakpoints: picking a board never changes the breakpoint the canvas shows.
- Agents: `page.add-board` and `insert.board` are listed; the `boards` extension group is in the schema.
- Known gaps: the canvas fits all boards to the window and has no zoom yet, so many boards draw small. Nothing was run in the desktop app, on Windows or macOS, in Firefox or Safari, or with a screen reader.

## 0.38.0 · 2026-12-08

- The first of five releases for issue #52, interface design: variables with modes.
- **Window > Variables...** (Ctrl+Alt+K, Cmd+Option+K on a Mac) groups the site's tokens into collections, each with as many modes as you need, for example a Theme collection with Light and Dark. The table has one column per mode: the first column is the token itself, the others hold that mode's own value. Rename collections and modes in place, add and remove modes, create a variable, bring in a token the site already has, or take one out (the token stays).
- **Dark mode of the system** picks the mode visitors whose computer is set to dark see, when no element chooses one.
- The Design tab starts with **Variable modes**: one list per collection, with **Auto** (the mode of the element around it, named in brackets) and the collection's modes. Everything inside the element shows that mode, on the canvas and in the exported site. Every change is one undo step.
- Removing a token, a mode or a collection also removes it from every element that used it, in the same step.
- Agents: `design.set` is documented with its new `collections` and `modes` keys and listed with the design system tools; `window.variables` opens the window.
- Known gaps: nothing was run in the desktop app, on Windows or macOS, in Firefox or Safari, or with a screen reader. Variables hold CSS values only (no booleans or text content yet).

## 0.37.0 · 2026-11-30

- Menus in the menu bar always open just under their button and are at most three quarters of the window tall; what does not fit scrolls. Before, in a short window a menu could be moved up over the menu bar.
- Submenus, and the menus that open beside More menus when the bar is narrow, never go above the menu bar's bottom edge and take the same limit. They still open beside their row. Before, a long one could start at the top of the window, over the bar.
- Right-click menus (layers, pages and the canvas) still open at the pointer, but never above the menu bar and at most three quarters of the window tall; the same holds for the menu of hidden levels in the path above the canvas. Before, a long one could cover the menu bar.
- A menu that is cut off fades out at its bottom and shows a small pill with a down arrow while rows remain below. The pill is there as soon as the menu opens, goes away at the last row and comes back when you scroll up. With reduced motion it shows and hides without fading. A menu that fits shows nothing.
- The arrow keys, Home and End keep the chosen row in view and above the fade.
- Settings > About shows the licence texts of everything FormWeb ships, and the installers carry the same file.
- Agent Connect in the installed app writes client entries that reach the running app at its own address, and an Antigravity entry that needs a token it does not have is shown as changed, with the reason. On Windows, agent programs installed with npm start without cmd.exe, and starts that would go through cmd.exe with characters it would change are refused.
- The installed app accepts requests only from its own window by default.
- Agents: `send_to_formpublisher` works again, and a batch that replaces the whole site waits for approval when Agent Connect is set to ask.
- Known gaps: the right-click menus were not measured in a browser for this release, because they need an open site; the menu bar menus were. Type-ahead in a menu bar menu (typing a row's first letters) can leave the row inside the fade. The pickers beside the Design fields (the list fields, the color picker, the grid chooser) and the insert flyout keep their own size limits. Nothing of the menu change was run in the desktop app, on Windows or macOS, in Firefox or Safari, or with a screen reader.

## 0.36.0 · 2026-11-27

- The fifth of five releases that answer the follow-up on issue #36: imports that keep their look.
- The import review (Import site from zip and Import HTML files) lists, under each page that loads files from other websites, one row per file with a tick: what it is (Stylesheet, Script or Font file) and its host as plain text. Every tick is off at first, and a sentence above the rows says what a tick does: FormWeb on this computer downloads that file from its host now, and the file becomes part of the site. Nothing is downloaded without a tick. Unticking forgets the file again.
- While a ticked file downloads, its row says "Downloading" in place; once it has arrived, the row shows its size. Nothing else in the review moves. When the download is refused (too large, the wrong kind of file, a host that cannot be reached), the tick goes off and the row says why. Two pages that name the same file share one download and tick together.
- A ticked stylesheet that names font files lists them under it, indented, each with a tick of its own. Unticking the stylesheet removes its font rows.
- At Import, the ticked files become part of the site: a stylesheet's rules join the page's styles where its link stood, with its leading comment (its licence notice) and a line naming where it was downloaded from; a script joins the page's script, before the page's own; a WOFF2 font becomes a site asset that the stylesheet points to. Preview and the export then ask no outside host for them. The Import button waits for downloads still on their way and says so. The result says how many files from the web came along and, with fonts, that the fonts are now the site's. Pick another file, Back, Cancel or a finished import, and the downloads are forgotten.
- The download has fixed limits that nothing can switch off: https addresses only, on their usual port; only hosts whose every address is public; at most 256 KiB per stylesheet, 512 KiB per script and 2 MiB per font, and 10 seconds per file; at most 30 files and 8 MiB in one review. A stylesheet must arrive as a stylesheet, a script as a script, and a font must be WOFF2. A downloaded file is never run by FormWeb and never sent back to the editor.
- "Bring pages in as" still starts on Code sections when a page loads files from the web. The reason beside it now follows the ticks: with every file ticked and downloaded it says the pages keep their look either way, and otherwise it names the hosts whose files will be missing. Your choice is never changed for you.
- A page brought in as editable elements with ticked files has its script run first, in a sealed frame with no network, and is measured as it looks after the script ran: the classes the script gave its elements and the style rules it made are kept, so the converted elements look as they do in the browser. What only the script builds stays the script's. A script that does not finish within about 5 seconds is left out of the measuring and the result says so.
- For such pages the class and id of the page's body are kept on a wrapper around its content, so a look that hangs on the body (a background, a font) arrives too.
- Agents: `library_import_site` still never downloads anything; only a person's tick in the editor's review does.
- A downloaded stylesheet that names other addresses in a form that cannot be checked (escaped letters, `image-set`, an `@import` that survives) is left out whole, with a sentence, so the published page cannot be made to ask an outside host. A page script that tries to send the sealed frame to another address is stopped, and that page is then measured without running its script.
- Fixed: pressing Import in the site review no longer drops the focus to the page.
- Automated tests at four layers: 182 engine tests, 747 service tests, 746 editor function tests and 561 tests that drive the real editor window. Of these, 30 service tests, 9 editor function tests and 9 window tests are new and cover this release; the two new window files take under 20 seconds together. They were written after the features had been run and seen to work, by an agent that did not build them, and each was seen to fail once, against 0.35.0 where that release could run it and otherwise with a wrong expected value. No test reaches a real host: the service tests replace only the one place where a connection is made, so the checks above it still run.
- Known gaps: a page script that never stops freezes the editor window during the conversion in Chromium, because the sealed frame shares the window's process; reloading the window brings the site back with the page as code. Import HTML as a section has no ticks yet: its files from the web are still not brought along. Only WOFF2 fonts are taken, and an `@font-face` that also names another format is left out unless every file it names was downloaded. Addresses that start with `//` are listed but cannot be ticked into a download. The service's refusal sentences in the rows are English in every language. The real download path (name lookup, connection, certificate check) could not be run in the build workspace, which has no network; it was run against stand-in hosts only. Closing the Library does not forget the downloads at once; they are forgotten after 20 minutes. Nothing of this release was run in the desktop app, on Windows or macOS, in Firefox or Safari, on touch or with a screen reader. Where exports are saved (0.35.0) has still not been run in a launched desktop app; the owner's check is step 7 of docs/DESKTOP_TESTING.md, and the desktop shell's part of it has no automated tests. When the desktop app refuses a save it did not ask about, the notice says nothing was saved but the status line still says the site was exported. A marker does not follow its element while a motion preset plays. The audit's messages are in English in every language, and a result sentence joined from several parts does not follow a language switch until the next audit. Where a kept script builds content, the canvas stays blank there; Preview and the export show it. A picture of that content for the canvas is built and was seen working, but it is switched off: the export would copy the picture's file into its assets folder, and the moment it appears on the canvas was not checked for a shift. A button built by a kept script takes the page's font where the original page used the browser's own. With no trial on, a menu command chosen with the mouse leaves the focus on the page, so Delete and Backspace remove the selected element; a Layers row does the same. Moving the focus into Search properties ends a trial. While search results show, pressing Tab twice from the search box can leave the focus on the page. A kept line height in pixels that equals the one its section inherits is turned into a ratio on text a script builds. The translations are machine made and unread by native speakers.

## 0.35.0 · 2026-11-27

- The fourth of five releases that answer the follow-up on issue #36: find it, check it, save it where you want.
- Audit markers: the Audit dialog (Page > Run SEO and accessibility audit, or the Audit button) has a switch, "Show audit markers on the page", off at first, with a sentence that says what it does and that the markers show once the dialog is closed; View > Show audit markers turns it on or off from the menu, with a check mark and a sentence in the status line. With it on, each element of the open page that has an issue gets one small marker centred on its top right corner on the canvas, showing how many issues it has; half of the marker lies outside the element, so it does not hide the element's text. A warning is a yellow diamond and a note a blue circle. Issues about the whole page or site have no marker; the dialog says how many there are. At most 200 markers are drawn on a page, and the dialog says so when there are more elements with issues.
- A click on a marker, or Enter or Space on it, selects its element and shows the issue in the status line and the notice, the way Select in the Audit dialog does; with several issues a small list under the marker shows each sentence. Pointing at a marker shows the sentences in its tooltip and changes nothing else.
- Markers follow your changes without pressing Audit again: once a change is saved, the audit is asked again (at most once every 0.6 s), so an issue you fix loses its marker within a moment and a new one gets a marker. They follow the canvas when it scrolls, zooms or changes size, breakpoint or page; a marker whose corner is out of view is hidden, not pinned to the edge, and markers keep up with the window while it is resized. Markers are hidden in Live preview and Preview as published, while you drag on the canvas, try a choice or edit text, and while a dialog is open, and come back afterwards. If the audit cannot be run, they hide and the status line says so once. The choice is kept in this browser only, never in the site or the export; Reset All Preferences turns it off. With markers off, nothing is asked beyond what the editor asked before.
- Where exports are saved (desktop app): Edit > Settings... (Preferences), General, has "Where exports are saved" with three choices: The Downloads folder (chosen at first), A folder you choose (with Choose folder... and the chosen path shown), and Ask each time. Export static site, Download .fweb project, QR codes and picture exports all follow it. In a browser the row says that the browser decides where downloads go, and downloads work as before.
- After every save the notice names the real folder, for example "Exported harbour-ferries-site.zip to" the folder, with Show in folder. A file whose name is taken there gets " (1)", " (2)" and so on. A name the page suggests can never place a file outside the folder.
- If the chosen folder is missing or cannot be written when a file is saved, the file goes to your Downloads folder and a red notice says "The chosen folder ... is missing or cannot be written, so ... was saved to ...". With Ask each time the system's save dialog opens before anything is downloaded; Cancel saves nothing and the status line says "Nothing was saved.". The chosen folder is kept by the app itself, survives a restart, and Reset All Preferences puts the choice back to Downloads.
- The import review names the files a page loads from other websites: for each such page, for example, "This page loads files from the web: 2 stylesheets from styles.example.com and 1 script from scripts.example.org. These files are not brought along." Host names are plain text, never links. When at least one page loads such files, Bring pages in as starts on Code sections, with the reason under it ("Kept as code, because 1 of 2 pages loads files from the web. ..."); picking Editable elements says what will be missing, and the result after the import names those hosts. An import with no such files starts on Editable elements, as before. Nothing is downloaded from those websites during the review or the import.
- Agents: the review of `library_import_site` and of the site import route gives each page `outside`, a list of `{kind, host, url}` (kind `stylesheet` or `script`) in the order the page loads them, each address once, at most 20, with `outsideMore` counting the rest; `/api/library/import-html` adds the same two fields to its answer. Each page of the review also has `outsideWarnings`, the positions in `warnings` of the older outside-file warnings that `outside` already names in full; the review row in the window shows such a warning once, as the plain sentence. Every earlier field is unchanged.
- A page whose script builds part of its content, converted to editable elements with its script kept, now keeps the style rules that none of the converted elements use (and the rules for classes the script names) with the script, so what the script builds is styled in Preview and in the export. The converted elements keep their measured look. The result says so, for example "Kept 6 style rules for the content the page's script builds.". With the script not kept nothing changes. A line height the page sets as a ratio of the text size is kept as that ratio, so smaller or larger text the script builds gets a line height that follows its own size.
- A converted page that filled the window (a page with `height: 100%` or `min-height: 100vh`) now fills the canvas and Preview at least to their height, instead of shrinking to its content.
- Search properties lists what matches with the tab and section where it is, as in "Opacity · Design > Appearance", and now finds choices, list items and motion presets too, as in "800 · Design > Typography > Weight" and "Fade up · Motion > Presets". It no longer goes to a result: a click, Enter and the arrow keys do nothing, and a sentence above the list says "Each result shows where to find it. Open that tab and section to use it." The results are no longer grouped under headings. Escape clears the search; Escape in an empty search field moves to the tab buttons.
- Opening a menu in the menu bar while you try a choice no longer ends the trial. Copy, Save, Search commands, Try choices before keeping them, Show audit markers and Show hover outlines keep it, and the focus goes back to the choice you were trying; Edit > Undo puts the page back and undoes nothing else; any other command puts the page back first. The same holds while a list field's list is open.
- Fixed: after a command chosen from a menu opens a dialog, closing the dialog no longer leaves Delete and Backspace able to remove the selected element.
- Fixed: Edit > Undo from the menu while trying an item of an open list no longer undoes an earlier saved change.
- Fixed: a click on an audit marker whose element was just removed elsewhere drops the marker and says nothing.
- Fixed: after a click on a toolbar button, such as Audit, Export or a breakpoint button, Delete and Backspace no longer remove the selected element.
- Fixed: the Convert to editable elements window keeps the focus while it works. Before, a Backspace pressed during a conversion could remove the selected section, and the conversion then selected its result over an element you had picked meanwhile.
- Fixed: an import no longer stalls on a stylesheet with an `@import` that has no closing semicolon.
- Fixed: a conversion no longer fails when the page's code would be too large; the style rules kept for the script are left out and the result says so.
- Fixed: the Export button no longer drops the focus while it is busy.
- Automated tests at four layers: 182 engine tests, 717 service tests, 737 editor function tests and 552 tests that drive the real editor window. Of these, 105 service tests, 37 editor function tests and 90 window tests are new and cover this release. Each was written after its feature had been run and seen to work, by an agent that did not build it, and each was seen to fail against 0.34.0 and once with a wrong expected value before it was accepted. The list that Search properties shows has one new and one rewritten window test and one rewritten editor function test, written by the lead, which did not build it. In CI the window tests now run as eight parts side by side, each with a limit of 7 minutes.
- Known gaps: where exports are saved was compiled for Windows and macOS and its page side was run in a browser with a stand-in for the app, but it was not run in a launched desktop app on any system; the owner's check is step 7 of docs/DESKTOP_TESTING.md. The desktop shell's part of it has no automated tests. When the desktop app refuses a save it did not ask about, the notice says nothing was saved but the status line still says the site was exported. A marker does not follow its element while a motion preset plays. The audit's messages are in English in every language, and a result sentence joined from several parts does not follow a language switch until the next audit. Where a kept script builds content, the canvas stays blank there; Preview and the export show it. A button built by a kept script takes the page's font where the original page used the browser's own. With no trial on, a menu command chosen with the mouse leaves the focus on the page, so Delete and Backspace remove the selected element, as before this release; a Layers row does the same. Moving the focus into Search properties ends a trial. While search results show, pressing Tab twice from the search box can leave the focus on the page, where Backspace removes the selected element. A kept line height in pixels that equals the one its section inherits is turned into a ratio on text a script builds. The search was run in Chromium only, with a mouse and a keyboard, and not with a screen reader. The eight-part CI job was not run before this release. The translations are machine made and unread by native speakers.

## 0.34.0 · 2026-11-27

- The third of five releases that answer the follow-up on issue #36: try a choice before keeping it.
- In the Design tab, a click on a choice in Display, Direction, Align, Justify, Wrap or Text alignment now shows it on the page first, without saving it. A bar under the field, inside the right panel, names it, for example "Trying: Center", with Keep and Revert under the name; a long name ends in "..." and shows in full when you point at it. Keep, or Enter, saves it as one undo step; Keep on the choice that is already saved saves nothing and closes the bar. Revert, or Escape, puts the page back, and the status line says "Not kept: Text alignment is unchanged." Until you keep it, the revision, undo, other windows, the assistant and the export see nothing.
- Left and Right (or Up and Down) try the next choice, and Home and End the first and last; the page changes with each. Tab goes from the choices to Keep, then Revert. The choice being tried has an outline of its own, so it is never confused with the saved one. A click on the saved choice tries the field with no value of its own ("Trying: Inherit"): the page shows what the element would inherit, and Keep clears the value.
- The Design fields that are lists (Align self, Justify self, Object fit, Weight, Capitals, Kerning, Position and Overflow) open the editor's own list. A click on an item, an arrow key, Home, End or a typed letter tries it while the list stays open; the saved item has a tick. Enter or Keep keeps it and closes the list; Escape, Revert or a click outside puts the page back. Space, Enter, Up, Down or Alt+Down on the field opens the list without trying anything. The field itself always shows the saved value, and a value a program sets on it is saved at once, as before.
- A trial also ends without saving anything when you select another element (on the canvas, in Layers, with Select parent, or when the assistant selects one), click or double-click anywhere on the canvas, also on the element that is already selected, pick another breakpoint or page, turn on Live preview, open Preview as published, Home or a dialog, move into another field, try a choice in another field, start dragging a slider, or turn trying off. Running another command (a menu item, a shortcut, a toolbar button, a field's Reset) first puts the page back, then runs on the saved values; Save and Search commands leave the trial on. Scrolling, the mouse wheel, a click on empty space in the panel and switching to another app leave it on too.
- If the assistant or another window changes the same field of the same element during a trial, the trial is dropped and the status line says "The element was changed elsewhere, so the trial was dropped."; a change to anything else leaves the trial on, drawn over the new state.
- Undo during a trial (Ctrl+Z or Cmd+Z, the Undo button in the top bar, or Edit > Undo) only puts the page back; nothing earlier is undone, also when the keys are held down. The next Undo undoes as usual.
- On a slow computer, after Keep the page keeps showing the kept value until it is saved, and the bar shows that it is waiting; more clicks and keys on that field do nothing until then. If you select another element meanwhile, the bar goes at once and the value still lands on the first element. If the change is refused, the page goes back and the status line says why.
- Sliders, the color picker's square, hue bar and opacity bar, and the stops on the Gradient tab now show their value on the page while you drag them or hold a key, not only in the text box. Releasing saves it once, as one undo step, as before; Escape during the drag puts the page back, and the page never steps back to the old value between your release and the save. This works whether trying is on or off.
- Motion presets: a click on a preset sets it as before, then plays it once on the canvas, from its start to the element as saved. Fade up, Fade in, Scale in, Blur in, Slide from left, Slide from right and Stagger children play; Spin and Float show a short loop and stop where they began. Play again, under the presets, plays the selected element's motion once more and saves nothing. Selecting another element, another breakpoint or page, Preview, Undo, another preset or a change from outside stops it at once, and the element shows its saved look.
- A preset the canvas cannot show (Split words, Split characters, Typewriter, Count up, Marquee left and right, Tilt, Follow pointer and the classic effects) is still set. When the element has nothing the canvas can play, Play again is off and the row under the presets says "This effect plays in Preview and on the published site."; when it also has a preset that plays, Play again plays that one and the row stays empty. When your system asks for reduced motion, nothing plays, Play again is off, and the row says so.
- Edit > Settings... > Interface > Design fields has "Try choices on the page before keeping them", on at first. View > Try choices before keeping them turns it off or on from the menu, with a check mark and a sentence in the status line. With it off, a click on a choice or a pick in a list is saved at once, as in 0.33.0. The choice is kept in this browser only and never saved with the site; Reset All Preferences turns it on again.
- Hover outlines stay off while a choice is being tried or a value is being dragged.
- Agents: nothing changes in how styles are set; a trial is never sent to the engine, so an agent never sees one. `view.try-choices` (View > Try choices before keeping them) turns trying on or off. A command an agent runs in the window while a person is trying a choice first puts that person's page back, then runs; an Undo sent by an agent really undoes.
- Fixed: Blur in now shows as active once it is set. Before, it never did.
- Fixed: Ctrl+Z and Ctrl+Shift+Z (Cmd on a Mac) now undo and redo while one of the Design list fields, such as Weight, has the focus. Before, they did nothing there.
- Fixed: Delete and Backspace on the Design, Motion, Content and Page tab buttons and on a section title in the right panel (such as Layout or Typography) no longer remove the selected element, and neither do they on a segment button such as a Display choice.
- Fixed: after a click on a field's Reset, the focus moves to that field, so a Backspace pressed next no longer removes the selected element.
- Automated tests at four layers: 182 engine tests, 612 service tests, 701 editor function tests and 462 tests that drive the real editor window. Of these, 38 editor function tests and 134 window tests are new and cover this release. Each was written after its feature had been run and seen to work, by an agent that did not build it, and each was seen to fail against 0.33.0 and once with a wrong expected value before it was accepted.
- Known gaps: trying was run in Chromium only, with a mouse and a keyboard; touch, a pen, a screen reader, Firefox, Safari and the desktop app's web views on Windows and macOS were not used, and reduced motion was run with the test browser's setting, not a system switch. Undo pressed while a preset plays stops the playback when the undo has been answered, not at the key press. After a preset has played on an element whose children had no styles of their own, those children keep an empty style attribute on the canvas until the next reload; nothing is saved or exported from it. Delete and Backspace still remove the selected element while the focus is on a toolbar button, a Layers row or the page itself after a menu item, as before this release. The bar that names a trial sits over the row of fields under its field while the trial is on; at a 900 px window it covers that row fully. The Stagger children button is cut at its left edge. Other shortcuts than Undo and Redo, such as Ctrl+, for Settings, do nothing while a Design list field has the focus. The translations are machine made and unread by native speakers.

## 0.33.0 · 2026-11-27

- The second of five releases that answer the follow-up on issue #36: controls instead of typing in the Design tab.
- Seventeen Design fields now have a control beside their text box. The text box stays, and what it holds is always the value that is stored and exported: a control only writes into it. You can still type anything, such as `var(--accent)` or `calc(100% - 2rem)`, and press Enter, exactly as before.
- Sliders: Opacity, Width, Height, Max width, Gap, Padding, Margin, Radius, Font size, Line height, Letter spacing, Top and Left have a slider under the box when they hold one number, or nothing. Drag the thumb or click the track; the box shows the number while you drag, and the value is kept when you let go. Escape during the drag puts the old value back. A hollow thumb means the field is not set, and a grey one shows the value it inherits on Tablet or Mobile.
- Each slider's range is fixed for its property and unit (Opacity 0 to 1, Width 0 to 1600 px, Font size 8 to 96 px and so on). A value beyond the range puts the thumb at the end and stays exactly as typed.
- The unit chooser after the box (px, %, rem, em, vw, vh and others, depending on the field; × for Line height without a unit) changes the unit and keeps the number: 12px becomes 12rem. It does not convert.
- On the 13 fields with a slider, Arrow Up and Arrow Down in the text box step a single number by that slider's step and keep its unit (`12px` becomes `13px`, `1rem` becomes `1.25rem`, Opacity `0.5` becomes `0.51`); with Shift the step is ten times larger. A field switched to CSS text does not step.
- Color and Background have a swatch before the box. It shows the color, a site color by its own color, a gradient as a small gradient, and an unset field with a diagonal line. Click it for the color picker: a square for saturation and brightness, a hue bar, an opacity bar, a box for a hex or `rgb()` value, the site's colors, the brand and team colors, a button that picks a color from the screen where the browser offers one, and No color. A long list of colors scrolls in its own box, so No color always stays in view. On a field with no color, or a black, white or grey one, a click on the hue bar gives that hue at once, fairly strong and light. A color you mix is written as a hex code; a site, brand or team color is written as its name, such as `var(--accent)`, so it follows that color when it changes.
- With the brand restriction on (Window > Brand kit), the picker offers only the brand and team colors and No color, and says why.
- The Background picker has a Gradient tab: Linear or Radial, stops you add by clicking the bar, drag, recolor and remove (there are always at least two), Position, an angle or one of eight directions, Circle or Ellipse for a radial gradient, and Reverse. On a field without a gradient, Use gradient applies the one shown. It writes one plain CSS gradient, which the export keeps unchanged. A gradient you typed opens in the tab when the tab can show it all, and stays exactly as typed until you change it there; the tab then writes it in its own plain form, which looks the same (every stop gets a position, in order, rounded to two decimals). A conic or repeating gradient, or several layers, is left untouched and the picker shows Solid.
- Grid columns and Grid rows have a button that draws the current layout. It opens a chooser of drawn layouts with plain names: One column to 6 columns, Any number of columns, Narrow left, wide right, Fixed sidebar on the left, Wide middle, At least 200 px each and more (Header, content, footer and others for rows). Each layout shows the CSS it writes; choosing 3 columns writes `repeat(3, 1fr)`.
- On an element that is not a grid, the chooser says that Grid columns only takes effect when Display is Grid and offers Make this element a grid: it sets Display to Grid and the layout you picked in one undo step.
- A value a control cannot show (two values such as `8px 16px`, `calc()`, an unknown `var()`, a word such as `auto`, `url()`) hides that control and is left exactly as typed. The control comes back when the field holds a value it can show. Nothing in the panel moves either way.
- On a slow computer a field never steps back through older values while your changes are still being saved, a control opened right after you typed a value starts from that value, and the field always ends on what was saved, also when the assistant or another window changes it at the same moment. Changing the selection or the breakpoint during a drag drops the drag, and nothing is written.
- One drag, one click on a layout or color, or one held key is one undo step. Resting the pointer on a choice changes nothing on the page.
- Every control works with the keyboard: the arrow keys (Shift for bigger steps), Home and End on sliders, in the picker and on gradient stops; Enter or Space to open a swatch or the chooser and to choose; Escape to put a value back or close; Tab to move on. Ctrl+Z and Ctrl+Shift+Z (Cmd on a Mac) undo and redo the last change while the focus is on a slider, a swatch, a gradient stop, a button of a control, the picker's square and bars, or a layout in the chooser. In a text box they undo typing in that box; from a unit list, press Tab or click elsewhere first. Delete or Backspace never removes the selected element while the focus is on a swatch, a slider, a unit list, a layout button, the `</>` switch, or anything inside the color picker or the layout chooser.
- A switch in each of these fields' labels (the `</>` button) turns that one field back into a plain CSS text box, and turns its control on again. Preferences > Interface > Design fields sets the default for every field, Controls or CSS text; Use for all fields drops the choices made per field. View > Show controls in Design fields switches the default from the menu. These choices are kept in this browser and are never saved with the site.
- Agents: `view.design-controls` (View > Show controls in Design fields) shows or hides the controls for every field without a choice of its own. It changes only the editor; style values are set exactly as before.
- Fixed: clicking the name of a Design field that had a value, such as Order, pressed its Reset link and cleared the value. A click on the name now puts the cursor in the field.
- Fixed: in narrow windows, or with both side panels open, the selection path above the canvas was hidden, or the selected element's name was cut off on both sides without "...". The path now always shows, and a name that does not fit ends in "...".
- Automated tests at four layers: 182 engine tests, 612 service tests, 663 editor function tests and 328 tests that drive the real editor window. Of these, 272 editor function tests and 123 window tests are new and cover this release. Each was written after its feature had been run and seen to work, by an agent that did not build it, and each was seen to fail against 0.32.0 and once with a wrong expected value before it was accepted.
- Known gaps: the controls were run in Chromium only, with a mouse and a keyboard; touch, a pen, a screen reader, Firefox, Safari and the desktop app's web views on Windows and macOS were not used. The eyedropper could not be opened by the test browser, so picking a color from the screen was not run. Team library colors were run only through the brand group, which uses the same list. If the assistant or another window removes the selected element in the same second in which you release a drag, the window still sends that one change; the engine refuses it and the status line says the site changed. Delete and Backspace still remove the selected element while the focus is on a Reset link or on a button that was in the panel before this release, such as a Display choice. At a 900 px window with both side panels open, the page name above the canvas gives way to the selection path and the scene scrubber keeps only its Off button; widen the window or close a panel to get them back. In the grid chooser some layout names are cut after two lines in German, Brazilian Portuguese and Russian (the full name is in the tooltip). The translations are machine made and unread by native speakers.

## 0.32.0 · 2026-11-26

- The first of five releases that answer the follow-up on issue #36: what the reporter ran into when importing, on the canvas and at start-up.
- File > Import HTML files... (the menu item was Import HTML...) opens the file picker at once, from the File menu and from the command search, also while the Start screen is showing and when the left panel is closed. You can pick one or several `.html` files. They become new pages through the same review and one-undo-step import as a site zip, so no zip is needed; or, when you pick exactly one file, it can go into the open page as a section (As new pages or As a section of this page). A section brought in this way, or pasted, is selected and scrolled into view on the canvas, and so is a section inserted from the Library. Each file is read as UTF-8, or as Windows-1252 when it is not valid UTF-8, the same as a page inside a zip.
- The Library's import view is now three separate parts, each with one sentence: HTML files, A whole site in a .zip, and Paste HTML code. Import site from zip... also takes loose `.html` files.
- A site import counts only the files outside system and dependency folders (`node_modules`, `__MACOSX` and folders whose name starts with a dot): at most 1,000 such files, out of at most 40,000 entries in the whole zip. The 12-folder depth limit also applies only to those files, so a zip that holds a site and its dependencies is reviewed instead of refused, and the review says how many files in system and dependency folders it ignored. The other limits are unchanged: 64 MiB of zip, 100 pages and 128 MiB unpacked.
- A zip of a project's source rather than a finished site is refused with advice. That is a zip with a `package.json` and something only a build turns into a page: no HTML page, `.ts`, `.tsx`, `.jsx`, `.vue` or `.svelte` files in its `src` folder or loaded by a page, a `%PUBLIC_URL%` placeholder in a page, or a script that loads a package by name with no import map. The advice is: build it first, then zip the output folder (often `dist` or `build`) and import that. When the zip already holds a built copy in such a folder, the sentence names it. A finished site that only has a `package.json` beside its pages, or plain `.js` files, is imported, with `package.json` skipped.
- A refusal for too many files or too large a zip now says what to do, for example zip only the folder that holds the finished site.
- A script imported without any HTML of its own is now a Page script, with one name on the layer and on the canvas and its own icon in Layers. On the canvas it is a block that reads Page script, with "Runs in Preview and on the published site, not on this canvas." under it; click it to select its layer, and it shows the selection outline. The right panel then opens the Content tab on its code, and Design and Motion say that these settings do not apply to it. Its right-click menu no longer offers Text style, Background, Spacing or Size. Other code sections on the canvas now read Code section instead of Component.
- Hover outlines: while the mouse rests on a row in Layers, its element gets a light outline on the canvas, and while it rests on an element on the canvas, the element is outlined and its layer row is tinted. Nothing scrolls and nothing is selected. Nothing shows while you drag, edit text, have a menu open or are in Preview. View > Show hover outlines turns them off or on again; they are on at first and the choice is remembered in this browser.
- Desktop app: the window shows as soon as the editor is ready, after a minimum of 0.5 s instead of 2.6 s. The app writes one start-up line to its error output, `[formweb] start-up:` with the times at which the service started, the service was ready, the editor was ready and the window was shown; `docs/DESKTOP_TESTING.md` says how to read it on Windows and macOS.
- Agents: the `library_import_site` tool now states the new limits (1,000 files outside `node_modules`, `__MACOSX` and dot folders, 40,000 entries in all) and that a project's source is refused, and `file.import-html` in the command list describes the picker and the two choices.
- Fixed: a site zip that held its `node_modules` folder was refused as having too many entries, or folders nested too deep, although those folders are left out of the import.
- Fixed: a long warning in the site import review ran out of its box; it now wraps.
- Every refusal of a site import now ends by saying that nothing was imported.
- Automated tests at four layers: 182 engine tests, 612 service tests, 391 editor function tests and 205 tests that drive the real editor window. Of these, 99 service tests, 62 editor function tests and 34 window tests are new and cover this release. Each was written after its feature had been run and seen to work, and each was seen to fail against 0.31.2 before it was accepted. Six more tests in the desktop shell cover the start-up line.
- Known gaps: the desktop shell's changes were checked only by compiling them for Windows, and its six new unit tests are not run by CI or by `./formweb test` yet (they were run in a separate crate that includes the real file); the 0.5 s minimum, showing the window when the editor is ready and the 20 s fallback were not run in a launched app on any system; nothing in this release was run on Windows or macOS; the new strings are machine translated; an imported page whose look comes from files on the web (stylesheets or scripts on another site) still arrives unstyled, which a later release addresses; and five pictures in the user guide still show the earlier import view and the earlier block labels on the canvas, and will be retaken in a later release.

## 0.31.2 · 2026-11-25

- The editor no longer falls back to an older state of the site. When a change from outside the window (the assistant, the command line, another window) landed just after one of your own, the window could show the site as it was before the outside change, and stay that way until the next change. It now keeps the newest state it has received.
- Automated tests: 6 more editor function tests and 1 more window test cover this, which brings them to 329 and 171. The window test that failed once in the 0.31.1 checks failed for this reason.

## 0.31.1 · 2026-11-25

- Issue #36 is now covered ask by ask: the report was split into 49 separate asks, each one was checked in the app, and this release closes the last of them.
- Page background: a site background that every page can share. Page settings offers Site background, Same as another page and This page only, new pages start with the site background, and Use the site background on all pages gives it to every page in one undo step.
- Add page asks which background the new page starts with: the site background, the home page's, or the open page's.
- When a dark background would leave the page text unreadable, the text turns white, and a notice says so with Undo.
- Dragging on the canvas shows a layout grid: every place the element can land, the place it snaps to (the nearest one), a label that names that place, guide lines and gap measures.
- View > Show layout outlines shows the containers around the selected element without dragging. A selected element shows the move cursor.
- A card dragged over the next card in its row now lands before or after it, and goes inside it only when held over its middle.
- Import HTML and Import site from zip can bring pages in as editable elements, the default, or as code sections. Convert to editable elements turns any code section into elements.
- What a conversion carries over: text, pictures, links, lists, tables, forms and boxes with their desktop look, and a CSS background picture from the site's own files, which arrives as a picture behind the content. Responsive rules, hover effects, floats and before or after decorations are not carried over, and the result says to check the page at phone width in Preview. Scripts, frames and vector graphics stay as small code sections.
- The page menu gains Preview, Add page and Page background.
- The Start screen has New to FormWeb? Read the guide.
- Audit Select keeps the issue in a notice while you work, with Show again to go back to it.
- Inserted sections and other new elements start with readable, neutral styles that take their colors from the page.
- Locally published sites: published and active site pages served by FormWeb now run in their own sandbox, apart from the editor.
- Member sign-in, members-only pages and product and data widgets work in a local publication. A member stays signed in while following the site's own links in one tab, and is signed out after a reload.
- Password-protected and members-only pages, their pictures and their search entries are never served without access.
- The editable site document is no longer written into publications. Publish again any publication made before this version.
- Addresses that differ only in capital letters are refused, and Audit points to an existing clash in an older site.
- A long selection path above the canvas folds its middle steps into a menu.
- Quick insert's Image and Video open the file picker straight from the click.
- Site import no longer reports imported pictures as missing, and keeps web-font imports where browsers read them.
- Show in folder messages are translated.
- A design token removed while pages use it no longer lingers on the canvas.
- The style value check refuses outside pictures written as an image set, as it refuses them written as url().
- Automated tests at four layers: 182 engine tests, 513 service tests, 323 editor function tests, and 170 tests that drive the real editor window.
- Known gaps: the desktop app has still run only on Linux under a virtual display; only Chromium was used for the browser checks, and Firefox and Safari were not run; touch was tried in emulation only; the new strings are machine translated; an imported page converted to elements does not reflow at phone widths until its breakpoints are set by hand; and on themed sites a filled starter button's text color is chosen from the default theme.

## 0.31.0 · 2026-11-25

- The last of four releases that answer issue #36: importing a whole site, the user guide, touch and pen, the desktop app, and what writing the guide turned up.
- Import site from zip, in the File menu and at the top of the Library's Import HTML view, brings in a static site built elsewhere. A review lists each page with the address it will get, the pictures and fonts, and every file left out with the reason, before anything changes; the import is one undo step.
- Each imported page arrives as one code section with its HTML, its CSS and its first script. Its pictures, videos and WOFF2 fonts become assets, and links between the pages follow their new addresses.
- A site import names stylesheets that import each other in a loop, and any stylesheet it stops following after four levels of @import, and brings each stylesheet in once.
- Agents can review and import a site zip with the `library_import_site` tool.
- Import HTML no longer takes JSON-LD as the section's script. Script elements that are not JavaScript are left out with a note, in Import HTML and in the site import alike.
- A user guide with worked examples and pictures is in `docs/guide`. Help > Using FormWeb opens with an Open the full guide button.
- Touch and pen: a long press picks up a page, a layer or an element on the canvas so you can drag it, while a swipe still scrolls and a tap still selects. A pen drags like a mouse.
- A long press that you release without moving opens the right-click menu of that page, layer or element.
- Select several, in the Pages and Layers headings and the Edit menu, lets a tap or click add items to the selection or take them out, without Ctrl or Shift.
- Desktop app: it was run for the first time, on Linux under a virtual display, and what that found is fixed. The canvas now responds to clicks, double-clicks, right-clicks and drags there.
- Desktop app: Open in browser and the guide link open your system browser.
- Desktop app: on Linux an export goes to your Downloads folder even when the desktop names none.
- Desktop app: Show in folder says so when the file was moved or deleted, and on Windows it works when a folder name has a comma.
- Desktop app: after an update the new editor shows at once.
- Links on the canvas can no longer be opened, and the canvas cannot be navigated away from its own page, so the canvas only ever shows your site as you edit it.
- Fixed: New site from Blank, and Blank site on Home, opened the sample page. They now open one empty page.
- Fixed: on the five whole-site starters the canvas drew a page opened earlier over the open one. Only the open page is drawn now.
- Backspace deletes the selected element as Delete does, never while you are typing.
- Page background refuses a value that is not a CSS background.
- The audit says "1 issue found" for a single issue.
- The width note above the canvas is readable beside a long selection path.
- A site without themes says None for its default theme.
- The shortcut on the + key shows as + in menus and the command list.
- A new picture has no alt text until you describe it, so the audit asks for it. Decorative image marks a picture that needs none.
- Undo, Redo, a rename and a change to a token say what they did on the status line.
- Import HTML explains itself in plain words.
- The scene scrubber's labels stay inside its bar.
- The Help menu says Using FormWeb, like the dialog it opens.
- Add page fills the address from the name until you change it, and refuses an address another page already uses.
- The Library tabs no longer clip their labels.
- Text with no font of its own uses the same font on the canvas as on the published page.
- One paste brings at most 8,000 elements in all, and a copy that could not be pasted is refused at once.
- Search properties says when it shows only the first results.
- `library_import_site` takes the review's revision as `expected_revision`, like the other tools.
- On Windows and Linux Ctrl+click never opens a menu; it only adds to the selection.
- The new interface text of 0.28.1 to 0.31.0 (223 strings) is in all 23 translated languages, machine translated and not yet read by native speakers.
- Automated tests at four layers, all run in CI and the first three also by `./formweb test`: 163 engine tests, 451 service tests and 221 editor function tests, and 115 tests that drive the real editor window.
- Known gaps: the desktop app ran only on Linux under a virtual display and never on macOS or Windows, whose code was compiled but not run; on Linux, after one failed download the web view reports every later download as failed too, a fault in its library; touch was tried only with a browser's touch emulation, not on a real device; the translations are unreviewed; and a locally published site should only be one you trust, as a change that isolates such pages from the editor is prepared for the next release.

## 0.30.0 · 2026-11-24

- The third of four releases that answer issue #36: selection, the canvas, the right panel and preview.
- Select several layers or pages with Ctrl/Cmd+click, Shift+click, Shift+arrows or Ctrl/Cmd+A in the Pages and Layers lists, or several elements with Ctrl/Cmd+click or Shift+click on the canvas, and copy, cut, paste, duplicate, delete, move or drag them together as one undo step. The right panel says how many are selected and which one its fields edit.
- Canvas: right-click an element for its actions (edit text, copy, cut, paste, duplicate, delete, rename, select parent, move, wrap in a container, add an element, jump to its Text, Background, Spacing, Size, Link or Image fields, copy and paste styles). Drag a selected element to a new place in the layout: a line shows exactly where it will land, it can only land in valid places, and the Layers list follows.
- Right panel: Search properties finds any field across Design, Motion, Content and Page by its label, section, CSS name or a related word (Ctrl/Cmd+Alt+F).
- Preview as published: the eye button (Ctrl/Cmd+Shift+P) shows the finished site over the whole window, with a page picker, the site's breakpoint widths, rotate, a device frame for phone and tablet, language, refresh and Open in browser. The in-canvas Live responsive preview stays in the View menu and now has a Back to design button.
- For agents and scripts: `/api/paste` takes a list of fragments.
- Known gaps: the desktop app was not built or run for this version, nothing was run on Windows or macOS, dragging is by mouse only until 0.31.0, and the new interface strings are in English only until 0.31.0.

## 0.29.0 · 2026-11-24

- The second of four releases that answer issue #36: the Pages and layers panel.
- Pages: right-click a page (or press the Menu key or Shift+F10 on it) for Open, Rename, Duplicate, Set as home page, Move up, Move down, Page settings and Delete. Drag pages to reorder them. Set as home page also gives the page the / address and carries links to it, and refuses with a reason when a CMS template, a translated address or a page password makes that unsafe.
- Layers: drag a layer to reorder it or drop it into a container, with a line that shows where it will land. Double-click or F2 renames a page or a layer in place. The Pages and Layers lists fold, and so does any layer with children, with Collapse all and Expand all. The layers menu gains Rename, Delete, Move up and Move down.
- Quick insert: the plus button in Layers opens a small list of elements, sections and components with a filter, without leaving Pages and layers (Ctrl/Cmd+Shift+L). Its last row opens the full Insert panel.
- Page background: Page settings has a Page background field with Clear, Apply to all pages and a link to the site theme colours.
- Fixed: a new page looked black in the editor but was published white. The canvas now draws a page with no background white, as it is published.
- For agents and scripts: the engine command `page.move {id, index}` reorders pages.
- Known gaps: the desktop app was not built or run for this version, nothing was run on Windows or macOS, dragging is by mouse only until 0.31.0, and the new interface strings are in English only until 0.31.0.

## 0.28.1 · 2026-11-24

- The first of four releases that answer one report from a new user, issue #36. Thank you.
- Fixed: Export seemed to do nothing. The Export button now shows that it is working, and a notice names the file and where it went; a failed export says why. In the desktop app the notice has Show in folder. Download .fweb project does the same.
- Audit: Select scrolls the canvas to the element, pulses it, scrolls the layer into view and keeps the issue in the status line. Page issues open Page settings and flash their field.
- Picking a layer or a breadcrumb brings an off-screen element into view, and a click on the canvas never scrolls it.
- File > Import HTML... opens the importer that was already under Library > Import HTML.
- Known gaps: the desktop app was not built or run for this version, so Show in folder is untried there (0.31.0 is the version that was run on Linux), nothing was run on Windows or macOS, and the new interface strings are in English only.

## 0.28.0 · 2026-11-22

- Five whole-site starters join the demos, one for each common kind of site: Coldmere Plumbing (a local business with services and prices, about and contact), Northfold Studio (a designer's portfolio with project pages), The Slow Allotment (a blog with a post archive and three sample posts), Wenlow Type Day (a one-day event with programme, speakers, venue and tickets) and Fernhollow Pottery (a shop window whose orders go by email). Each is a complete, editable site with a shared header and footer, a 404 page, a site icon, a share picture and a description on every page, and looks right on a phone. Open one from Home or Help > Demos and make it yours.
- The project, post, speaker and product pages are CMS collections, so adding a project or a post is adding an item.
- No starter has a form: people get in touch by email. Every picture in them was drawn for FormWeb, and every name, business and place is invented.
- Each demo now has a site type (business, portfolio, blog, event or shop), in the app and in a `demo.json` beside its file, so tools that offer the demos can sort them. Lowlight and Harbour Ferries are business sites, Looking Back a portfolio.
- Preview shows all eight demos, and its bar scrolls sideways when the window is narrow.
- The five new demo descriptions are in all 23 translated languages; no native speaker has read them yet.
- Known gaps: the share picture's address is written into each starter's head code, so it must be changed by hand along with the base URL. Nothing was run on Windows or macOS, and the desktop app was not built.

## 0.27.0 · 2026-11-20

- Agent Connect says how each agent program gets FormWeb's tools. With Agents off, the note now says that Chat and the Claude Code, Codex, Cursor and Antigravity tabs opened from FormWeb still work, and that turning Agents on lets a program you start yourself connect. The note under the program cards says what each tab reads, and that a program started outside FormWeb reads its project file (Antigravity: its account file) and needs Agents on. Before, the notes named only Codex and Cursor and said they needed Agents on even in a tab. Both notes are new in all 23 translated languages; no native speaker has read the translations yet.
- The design names of the Form family are all defined in FormWeb's style sheet, so shared parts from the other Form apps find the values they expect. Nothing on screen changes: the colours, text, spacing and layers are the same, in dark and in light.
- One of the automatic checks no longer depends on how fast the machine running it is.
- Known gaps: nothing was run on Windows or macOS, the desktop app was not built on the machine this release was made on, and all checks used stand-in programs.

## 0.26.0 · 2026-11-20

- Windows: the installed app takes its engine with it when it ends, however it ends, also when the app itself is stopped by force or crashes.
- A failed start says why, in more words. The message now carries the sentence, the engine's last lines, its exit code and where its log is, and it is shown before the loading window closes. An engine that stops during the start is reported at once instead of after the whole wait, and a window that fails to open says so too.
- The app waits 90 seconds for its engine's answer on a first start, up from 60.
- macOS: an engine left behind by an earlier run is recognised as gone as soon as it has ended. Before, the next start could wait for it until it gave up with "could not stop an engine that was left running".
- Windows builds: the engine is still built with no console window. Setting `FORMWEB_ENGINE_WINDOWED=0` when building gives an engine with a console, for finding a start fault.
- The first-time guide of the terminal panel says that Codex, Cursor and Antigravity each get a button of their own when they are on this computer.
- Known gaps: nothing was run on Windows or macOS, the desktop app was not built on the machine this release was made on, and all checks used stand-in programs.

## 0.25.1 · 2026-11-20

- The window waits until it holds its pass before it sends anything to the engine. On a slow start one of its first messages could leave too early and was refused; nothing was lost that a person would see, but the engine did not get the window's list of commands until the next change. This was also in 0.24.0.

## 0.25.0 · 2026-11-20

- Two Antigravity tabs can be open at once. Each tab gets a folder of its own inside FormWeb's data folder, so a second tab no longer takes the first one's access to FormWeb's tools, and closing one leaves the other working. The folder goes when the tab closes, unless something else was put in it. If the file Antigravity reads there cannot be read, FormWeb says so in a sentence and leaves the file alone.
- The installed app's engine stops when the app is gone. The app now tells its engine which process it is, and the engine leaves within a few seconds once that process has ended, however it ended. An engine found left behind without its app is ended and replaced at the next start.
- Only one engine works on a data folder at a time. A second one stops at once and says "formweb is already running on [folder] (engine process N)."
- The installed engine keeps a log: `logs/formweb-engine.log` in the data folder (`FormWeb/Data` in your home folder unless you moved it), and `logs/formweb-engine-errors.log` when it was started with no place to write errors.
- A failed start says why before the app closes. The sentence is shown first and the loading window closes after you have answered it; before, the loading window closed first, and the app could end without a word. The two sentences for an engine that does not answer now say where its log is.
- The engine program of an installed FormWeb (`formweb-engine`), opened on its own, opens FormWeb instead of running alone, or says that it is a part of FormWeb.
- Known gaps: on Windows the app still stops its engine by force at quit; the failure sentence does not carry the engine's own last lines yet; an engine that is refused because another one holds the data folder is reported only after the 60 second wait; an engine left behind by 0.24.0 or older is not ended by this release. Nothing was run on Windows or macOS, the desktop app was not built on the machine this release was made on, and all checks used stand-in programs.

## 0.24.0 · 2026-11-19

- Antigravity is the fourth agent program. Google's Antigravity (the `agy` program) opens as a tab of the terminal panel with FormWeb's tools, beside Claude Code, Codex and Cursor. Agent Connect has a fourth card for it. Its button adds FormWeb to the one file Antigravity reads for your whole account (`~/.gemini/config/mcp_config.json`), keeps everything else in that file, and leaves an entry named `formweb` alone when FormWeb did not write it. This is the only card that writes outside the FormWeb folder, and only when you press its button. The real Antigravity program has not been run against this.
- FormWeb finds the agent programs however it was started. Started from a desktop launcher, FormWeb has a shorter list of folders to search than a terminal has, and could report an installed program as missing. It now looks where you told it to, in the folders it was started with, in the usual install folders, and in the folders your own shell uses. This is the same search the other Form apps use.
- "Installed" now means the program starts. FormWeb runs each program's version check before it says so. A program that is found but does not start is reported as that, with the program's own error line, and a program that is not found comes with the list of places FormWeb looked and the command to install it.
- Claude Code's install line is now the installer script from its makers, not the npm command.
- To point FormWeb at a program in an unusual place, set `FORMWEB_CLAUDE_BIN`, `FORMWEB_CODEX_BIN`, `FORMWEB_CURSOR_BIN` or `FORMWEB_ANTIGRAVITY_BIN` to its full path. The older `FORMWEB_CLAUDE` still works.
- The terminal panel is the newer version the Form apps share. It is meant to look the same apart from the Antigravity tab.
- Known gaps: the Antigravity card uses the same status words as the other cards ("Project config ready"), although its file is not in the project, and the window does not yet show the card's note about an entry it left alone. The Sessions tab and the View menu have no Antigravity entry; the tab is started from the terminal panel's own controls. The window was not looked at in a browser for this release. Nothing was run on Windows or macOS, and none of the four real programs was run: all checks used stand-in programs.

## 0.23.1 · 2026-11-19

- Windows: FormWeb's engine starts when it has no place to write its messages. It is built with no console window, and it stopped at once with "Unable to configure formatter 'default'" in that case. That is how the app started it up to 0.21.3, so on Windows FormWeb did not open; a tester reported it with a screenshot. 0.22.0 and 0.23.0 changed how the app starts the engine, which hides the fault for a start from the app; this release removes it for every way of starting.

## 0.23.0 · 2026-11-19

- Terminal panel: the panel under the stage is now the panel the Form apps share. Its tabs are Shell, Claude Code, Codex, Cursor, Chat and a FormWeb tab named Sessions. Drag its edge to make it bigger or smaller. A button in its bar moves it to the right of the window, where it is a column after the inspector, and back to the bottom; a running terminal keeps its output when the panel moves. Ctrl+J (Cmd+J on macOS) shows and hides it as before, and the other shortcuts are unchanged.
- Codex and Cursor are in the window now. 0.22.0 prepared them in the service; in this release each opens as a tab of its own with FormWeb's tools, from the panel, the Sessions tab or the View menu. The real Codex and Cursor programs have not been run against this.
- The Sessions tab starts sessions and shows how they are doing. It has six buttons (Shell, Claude Code, Codex, Cursor agent, formweb doctor, formweb run --list) and one line for each running session with its state, for example "Reconnecting" or that a shell has exited. It takes the place of the list and the status text in the old panel's bar. The same six are in the View menu.
- One line to ask from. The line at the bottom of the panel is where you type. On the Chat tab it sends your message to Chat. On every other tab it opens Claude Code with what you typed, the open page and the selected element. Chat's own message box and Send button are gone, and Stop is a button in the Chat bar.
- Agents: when Agents is on and "Ask me before an agent deletes, replaces the open project or changes retention" is ticked, a call that waits for you is asked in a box in the middle of the window. It says which program asked and what it asked to run, and the answers are Deny and Allow once. Allow once covers that one call, and the next one asks again. Escape closes the box and leaves the question waiting; it is shown again after a reload, and the cards in Agent Connect work as before. Unchanged: Agents is off when FormWeb starts, and the box stays unticked until you tick it.
- A hidden panel takes no room. The 32 px bar the old panel kept at the bottom of the stage is gone, so the canvas is 32 px taller. Open the panel with Ctrl+J, the three buttons in the title bar, the Terminal item in the rail or the View menu.
- The first time the panel is opened it shows a short guide to the panel, Claude Code and the question about other programs. If you used the old panel, whether it was open is carried over and the guide is not shown. The panel remembers its side, its size and its tab.
- `./formweb agents sync --check` also fails, naming the file, when the shared panel's files in `frontend/src/dock` do not match their list, so a changed copy is caught before a release.

## 0.22.0 · 2026-11-19

- Agents: only the FormWeb window can turn Agents on or off, change the approval choices, change the agent client cards, and open or use the terminal panel and Chat. Changes from outside the app's window are refused. An agent that connects through MCP works as before once Agents is on, and the forms, members and shop of the sites FormWeb serves are not affected. Unchanged: Agents is off when FormWeb starts, and "Ask me before an agent deletes, replaces the open project or changes retention" stays off until you tick it.
- Agents: a waiting approval is answered by a person in the window, never by the agent or the terminal that asked for it.
- Agents: each Claude Code tab and each Chat run gets its own access token, kept in a file only you can read and ended when the tab or the run ends. Terminal tabs no longer receive the server access token. In a Claude Code tab FormWeb's tools are now listed under the name `formweb_tab` (before, `formweb`).
- Agents: the saved approval choices are protected with the system keychain. A choice that was changed outside FormWeb is read as Ask, and Agent Connect says so: "The saved agent permission was changed outside FormWeb, so it is back to Ask." Picking a choice in the window clears the notice. Without a system keychain FormWeb works as before and its service reports the protection as unavailable. The notice has its place reserved, so the Approvals section of Agent Connect shows a blank band of about three lines while there is nothing to say.
- Command line: `./formweb run` and the `./formweb library` commands that change a site now go through MCP like any outside agent. They need Agents to be on, they follow the approval choices and they cannot turn Agents on themselves; before, `./formweb run` also worked with Agents off. Their changes are listed in the activity feed as agent changes.
- Desktop app: after its service has started, the app waits up to 10 seconds for the service to hand over what the window needs to save changes. If that does not arrive the app stops with a message instead of opening a window that could not save. This part of the desktop app has not been compiled or run yet: the release build is its first.
- New theme: AMOLED Black, a true-black editor theme for OLED screens, in Preferences beside the other themes. The page you are editing, Preview and published sites are not changed. Selected rows and active tool buttons keep the accent tint.
- An open terminal follows a theme change at once instead of keeping the colours it was opened with.
- Development: a reload of the editor page keeps its permission to make changes instead of asking the service a second time. When the editor runs on another port than the service, a refused request (for example a wrong server access token) now reaches the page with its reason, so Preferences shows "Unknown or disabled bearer identity." instead of a blocked request.
- `./formweb agents sync` also writes `agents/manifest.json`, the record of what FormWeb offers agents: its 103 tools, the 37 that only read, the one that waits for a person by default, the two ways to connect, the skills and the terminal panel. `./formweb agents sync --check` fails when the file is out of date.
- Groundwork for the family's shared agent panel, in the service only. FormWeb keeps its own terminal panel in this release, so nothing of this shows in the window yet. A stored choice named Blocked refuses every agent, FormWeb's own tabs included, and holds across restarts. Codex and Cursor can be started as terminal tabs of their own, each with FormWeb's tools and an access token that lasts as long as the tab. One request says which agent programs are installed, their versions and how to install a missing one. A waiting agent call says which program asked, what it asked for, which answers there are and when it runs out, and the window is told when it is answered or runs out. A terminal tab can be closed by request. The real Codex and Cursor programs have not been run against this.
- Docs: the README, the wiki and the library and schema guides give the real counts, 16 authoring tools and 17 harness specialists. The harness skill, the wiki, the manual, the agent quick start and SECURITY.md say that an outside agent asks the person in the window to turn Agents on or to change approvals, and that `./formweb run` is an outside agent. The release pages say that formcompiler looks for a new version every hour and drafts the release on this repository.

## 0.21.3 · 2026-11-16

- Windows: `formweb.bat install` and `build_app.bat` no longer stop with "The system cannot find the path specified." after the Rust engine is built. The set-up scripts that work inside `native`, `backend` and `frontend` now return to the folder they were called from, so the next step is found. The Windows build is still unverified: it has not yet completed on a Windows machine.

## 0.21.2 · 2026-11-15

- Desktop app: one copy at a time. Opening a `.fweb` or `.fpub` from the file manager while FormWeb runs now hands the file to the running window, which asks before replacing a site with unsaved work, instead of starting a second copy. On Linux this needs a D-Bus session bus; without one a second copy still starts. `.fpub` packages from FormPublisher are now associated with the app beside `.fweb`.
- Desktop app: the window's own commands were never allowed to run, so opening a project by double-click, the hand-off from the splash page and text editing did not reach the app. They are allowed now.
- Desktop app: the app adopts a service on port 8240 only when it is FormWeb at the same version. If another program or another FormWeb version holds 8240, the app starts its own service on the next free port up to 8279 and opens on that; only when all of them are taken does it stop with a message. `FORMWEB_PORT` (8240 to 8279) picks the first port to try. `GET /api/health` now also names the app and its version. A different FormWeb version and this one may share a data folder.
- Demos: Preview no longer makes Chrome print a console warning each time it opens. The preview frame has no sandbox attribute now; while Preview is open the window refuses any attempt by the frame to navigate the window, and a browser without the Navigation API asks before it leaves the page. The preview file is packed again with this release's site runtime.
- Tabs and filter chips can have a look for the chosen one: the state `selected` beside hover, focus and press (Studio > Motion & forms > Pointer & keyboard states, the `node-states` action, and `behaviors` in library sections). Export writes it for the chosen tab or chip from the first paint. Sites that do not use it export exactly as before.
- The status line after Export static site names the language in your language ("Static site exported for English."; in German "Statische Website auf Englisch exportiert.") instead of its code.
- A language switch no longer moves the inspector at 1440 and 1100 px wide. Inspector tabs, section titles, checkboxes, segmented controls, field labels, help notes, button rows and the top bar and toolbar buttons keep their size and place in every language. To make that possible English shows reserved blank space under inspector help text and some labels, wider Publish, Preview, Export and Audit buttons, and inspector buttons one per line. At 800 px wide six Motion tab rows still move a little.
- The stage header fits at every width: the readout, the page name and the scene scrubber no longer cut each other off at 1440 px or clip at narrow widths.
- Copying a section to another site brings the fonts it uses, including a font it only inherited from its page.
- The product-site starter: its Stories page has a heading, `ink-faint` on `float` is 4.63 to 1 instead of 4.33 to 1, and every page has a meta description, which the audit used to warn about.
- Reduced motion: every chapter of the orbit section can be reached and read (the Web chapter included), and the sculpt section's closing block can be read and used on its own screen; its first screen says something true instead of "Scroll to tune it in".
- Counters keep their width while counting in a centred or auto-width box, with any font. Site search also fills its box from `?q=` and from a parameter named like the search field, besides `?from=`. A page component's poster can be set for one element, so two uses of one component can show different pictures (the inspector does it when the component is used more than once; agents give `poster` and `posterLight` to `component_instance_set`). The `cms.query` documentation says that the node carrying the query is the one repeated, so it belongs on the card or row.

## 0.21.1 · 2026-11-15

- Export static site and Send to FormPublisher now say it when a form would post to this computer. A form with no scripted reply and no address of its own gets this computer's FormWeb address in the export, and does nothing once the site is on another host. The status line after the export or the send names each such page and says what to do (give the form a scripted reply, or keep the site on this computer with Publish). It is the sentence the audit already shows, in your language, after any warning about the 404 page's base URL; a site without such a form shows nothing new. A local publication and Preview are not flagged.
- The first half of the status line after Export static site, "Static site exported for ...", is now translated in all 26 languages. It stayed in English before.
- Demo pictures: the record of every picture in the three demo sites was checked again at its source. Pictures made for the demos are recorded as Apache-2.0, and each NASA picture carries the credit line its own NASA page gives. The Hubble Ultra Deep Field was recorded as public domain; ESA/Hubble publishes it under Creative Commons Attribution 4.0, so it now carries that licence and the credit "NASA, ESA, and S. Beckwith (STScI) and the HUDF Team". The credits shown inside the demos match the records: Lowlight's footer shows the Ultra Deep Field credit, and Looking Back's credits now agree with the records (the Pale Blue Dot is credited NASA/JPL-Caltech). The demo preview was rebuilt from the same sites. NOTICE.md and `frontend/public/demos/CREDITS.md` list every picture with its source and terms.
- New for contributors: CODE_OF_CONDUCT.md, CONTRIBUTING.md and SECURITY.md, in the shape the other Form apps use. The README links them.
- Release notes in the docs: formcompiler, which builds and releases the desktop packages, is at `nodemode-dev/formcompiler` (two pages named the wrong owner). The wiki says which desktop packages ship and that the macOS build is signed there. The skillset's release checklist no longer asks for attribution lines in commits.

## 0.21.0 · 2026-11-15

- Home is rebuilt: Start, Recent and Projects pages beside a navigation column you can resize or hide, a real Recent list (the newest twelve projects), and it works down to the smallest window. File > Home (Alt+Ctrl+H, Alt+Cmd+H on macOS) and the command palette open it. Escape no longer closes a menu or Preferences and Home at once.
- Three finished demo sites come with the app, on Home and under Help > Demos: Lowlight, Looking Back and Harbour Ferries. Each opens as a new, unsaved site to take apart; Preview shows the finished sites, every page, without replacing the site you are working on. Picture and font credits are in NOTICE.md.
- A site with unsaved changes is no longer replaced without a question: template tiles, demos, the New site dialog, Open project, Import and a project file opened from the desktop all ask first.
- Menus: View is the third menu, the macOS menu bar is translated and follows a language change, and the window's menubar works from the keyboard (F10 or Alt, Alt+letter, arrows, typing a letter). Settings opens with Ctrl+comma (Cmd+comma). A long menu such as Vector stays under its button and scrolls, so a second click closes it.
- The audit warns when a form would post to this computer: a form without a scripted reply gets this computer's FormWeb address when you export, and does nothing once the site is on another host. The warning names the page, selects the form and says what to do. An export's warnings list says the same.
- Published sites: the 404 page loads its fonts, icon and pictures at any missing address, however deep. A page component that fails says so in the browser console, with its name. With reduced motion a pinned scroll scene is one screen tall and shows its settled state instead of a long still stretch. Counters no longer nudge the layout while they count. Site search reads the whole page text, leaves out the navigation and footer, and no longer lists the 404 page.
- Section library: a section or the product-site starter on a blank site now brings its own page styles and colours (no side strips, no dark text on dark), a page keeps a single h1 when sections are combined, and the orbit section's chapter links have a destination. The audit no longer flags the hidden search-result template of the header.
- The canvas draws the site's own fonts and SVG shapes (circle, rect, ellipse, line, polyline, polygon). Reset All Preferences now also resets the theme, language, shortcuts and layout. `appearance: textfield` is accepted.
- A rare state where every request answered "Rust engine protocol response mismatch" until the app was restarted cannot happen any more.
- Desktop app: opening a `.fweb` file from Finder or Explorer opens it; on macOS and Linux, Export and Download project save to Downloads and links open in your browser; quitting no longer leaves a temporary folder behind; the macOS app is named FormWeb and carries the entitlements its engine needs under a Developer ID signature. A signed build that is not notarized needs one extra step on first open (see the manual's Troubleshooting).
- The new labels are in all 26 languages.

- Every label in the inspector, the Motion editors, the vector panels, Export for Screens and the feature dialogs follows a live language switch exactly. The View menu's ruler, guide and grid commands no longer stay in the first language.
- The command palette (Ctrl+K) finds commands by their name in your language as well as in English, ignoring case and accents, and shows them in your language.
- Switching to Japanese, Chinese, Korean or Thai no longer makes Preferences jump, and in German or Russian the inspector keeps the same tabs and columns as in English. Only labels whose width changes still shift a little.

## 0.20.7 · 2026-11-11

- Menus that do not fit the menubar move into a More menus button (three dots) at its end, which opens each of them with the same commands and shortcuts, by mouse or keyboard. The top bar is one row from 800 px up in every language, so switching to German or Russian no longer pushes the page down.
- Labels in the Library form, Kits, the vector dialogs, the inspector sections and Motion now follow a live language switch exactly, also where two labels share one word in a language (such as the library fields in Russian).
- In narrow windows the stage header keeps the selection path readable and shortens the "Editing" text with an ellipsis instead of cutting it off. The desktop app on Linux was checked beside the browser at every width it allows.
- The new label is in all 26 languages.

## 0.20.6 · 2026-11-11

- Labels, tooltips and status messages that combine several words (graphic style buttons, recolor swatches, menu tooltips, team library details, the status bar and more) now follow a live language switch, like the rest of the editor. Menu tooltips no longer stay in English.
- Sliders, checkboxes and number fields look the same in the browser and in the desktop app on Linux: a grey track with an accent knob, a grey rounded box, and spin buttons that appear only when you point at the field.
- The editor works in windows down to 760 x 640. In narrower windows the top bar takes two rows, Export and Audit show only their icons, and the side panels and the inspector make room for the canvas.
- New messages are in all 26 languages.

## 0.20.5 · 2026-11-11

- Every dropdown draws its own arrow, so dropdowns look the same and show their whole value in the browser and in the desktop app on Linux. The Desktop device dropdown in the top bar now reads in full in every language.
- Every place that offers to import a project names `.fpub` beside `.fweb`: the Projects dialog button, the Start page and the format list.
- Importing a file that is not a project now says so plainly instead of showing a parser error, and you can pick the same file again right away.
- Switching the editor language in Preferences without reloading no longer leaves a wrong word behind (for example "Тема" where "Дизайн" belonged after going from German to Russian). Every switch now matches a fresh start in that language.
- The new message is in all 26 languages.

## 0.20.4 · 2026-11-11

- File > Import .fweb or .fpub file opens a `.fpub`, the one-file package FormPublisher saves for a build, as a project, with its pages and images. FormWeb checks that the package is whole before it loads anything; a package that FormWeb did not make is refused with a pointer to FormPublisher, which also checks the signature.
- The Library panel's category chips are in place from the first paint, so the panel no longer moves when the library index arrives, at any sidebar width.
- The desktop shell builds and runs on Linux; the README and the manual list the packages and the steps.
- The new menu item is in all 26 languages.

## 0.20.3 · 2026-11-11

- A part of a copy, copied into another site, keeps a short id from the first paste: `label-copy-1` pastes as `label-copy-5`, not `label-copy-1-copy-5`. Copies made by this version still paste into 0.20.2, which simply ignores the extra information.
- The Remove background dialog fits small windows: the whole picture and the Apply button stay in view at 760 x 640.
- The Library panel, the Team libraries dialog and the site icon preview no longer jump while their lists and images arrive.

## 0.20.2 · 2026-11-10

- When FormWeb starts, it removes temporary files a crash or a killed paste left in its data folder more than 10 minutes earlier. It touches nothing else, and logs one line when it removed any.
- The Remove background dialog no longer jumps when it opens: its note and its picture keep their place while the image loads.
- A message that arrives in a dialog footer no longer moves anything, because the footer always keeps room for two lines.
- Copies only renumber an id ending that an earlier copy added. Your own ids such as `x-copy-5` or `step-page-2` now get the copy's ending added instead of being renumbered.

## 0.20.1 · 2026-11-10

- Pasting a large copy that travels by clip link writes its images and videos straight to disk while they arrive, and stores them only once the paste succeeds, so a 300 MiB copy no longer needs 300 MiB of memory.
- Copies of copies keep short ids: copying `hero-copy-1` gives `hero-copy-3`, not `hero-copy-1-copy-3`. Your own ids such as `step-copy` or `hero-2` are never shortened, and links inside the copy follow its new ids.
- Copied buttons keep their actions. Before this release, copying or duplicating an element dropped the actions of the buttons inside it.
- The Base URL field's help says that leaving it empty keeps the https://example.com placeholder.
- Every new string is in all 26 languages.

## 0.20.0 · 2026-11-10

The version moves to 0.20.0 rather than 0.19.10, because FormWeb versions keep a one-digit patch number (as 0.18.9 moved to 0.19.0).

- A status with a button, such as Set the base URL, now shows it in an open dialog's footer too; the button closes the dialog before it opens the field. Long footer messages keep to two lines, with the full text on hover and in the status bar.
- Emptying the Base URL field clears the setting, so the site goes back to the example.com placeholder and its warnings, instead of being refused.
- The authoring template that sets the address is now called Base URL and SEO settings, the same name as the field and the warnings.
- `FORMWEB_CLIP_SECONDS` sets how long a large copy's link lives, from 10 seconds to an hour; the default stays 15 minutes.
- Every new string is in all 26 languages.

## 0.19.9 · 2026-11-10

- The page inspector's Whole site section has a Base URL field for the site's public address, which canonical links, the sitemap and the root `404.html` use.
- The 404 base URL warning on Export and on Send to FormPublisher now carries Set the base URL, which opens that field.
- Send to FormPublisher answers with the export's warnings, through the API, the agent tool and the editor's status line, so agents see the same warnings as people.
- The audit's base URL warning now also catches `https://example.com/` and a site whose base URL was removed.
- A large copy's link serves every paste while it lives, into this FormWeb or another one on the same computer.
- Every new string is in all 26 languages.

## 0.19.8 · 2026-11-10

- The not-found page of a published site keeps its links on the page: Skip to content and links to a section of the page scroll where they should instead of opening the 404 folder.
- Previews of a site that is not published yet show the site's own not-found page at a missing address, the same way published releases do.
- Export, the audit and the Export and Send to FormPublisher status lines warn when a site with a 404 page still has the example.com base URL, because its root `404.html` then links from `/` and loses its styles when the site is served under a path.
- Agents can copy large elements by link: `copy_element` takes `clip` (with `embed_assets`) and `paste_element` takes `clip`, the same 15-minute link on this computer that Copy element uses in the editor.
- Every new string is in all 26 languages.

## 0.19.7 · 2026-11-10

- Redirects can cover a whole folder: `/blog/*` to `/docs/:splat` sends every old blog address to its new place. Exact redirects still win, then the longest folder rule, and a rule that would loop or point into itself is refused.
- A site with a page at `/404` also exports a root `404.html`, so static hosts that look for that file show your own not-found page. Published releases answer missing addresses with it, behind the same password as the page.
- Copies miss nothing: collections that the copied collections refer to come along, items a list or binding names come along even past 500, and variables set by actions come along. Form settings always travelled with a copied form.
- Large copies stay light: Copy element keeps up to 4 MiB of images and videos in the clipboard and links the rest to this FormWeb for 15 minutes, so a paste into another FormWeb on the same computer brings them along while the first one is running.
- Send to FormPublisher names FormPublisher's error code when it refuses a site.
- Every new string is in all 26 languages.

## 0.19.6 · 2026-11-10

- A copied element keeps its look and content in another site: the copy carries the design tokens its styles and motion use (with their light and dark theme values), the text presets applied to it, and the CMS collections its lists and bindings read, with up to 500 items each. Pasting adds what the site lacks; where the site already has a different token, preset, theme value or collection under the same name, the site's own is kept and the paste says so.
- Copy and paste between two FormWeb installations: Edit > Copy element and Cut element now carry the images and other files the element uses (up to 16 MiB), so a paste in another FormWeb brings them along, checked like an upload. The status says when some were too large to carry. A paste that cannot bring a file names it and changes nothing.
- Agents: `copy_element` takes `embed_assets` and `paste_element` takes `embedded`; `POST /api/fragment` takes `embed`, and `POST /api/paste` accepts bodies up to 32 MiB.
- Every new string is in all 26 languages.

## 0.19.5 · 2026-11-10

- Copy, cut and paste elements: Edit > Copy element, Cut element and Paste element (Mod+C, Mod+X, Mod+V) and the layers context menu move an element with its motion, scripts, code sections, page components, variables and translations through the system clipboard, within a page, to another page or into another site on the same FormWeb. Text copy and paste in fields and panels keep working as before. Agents get `copy_element` and `paste_element` (103 MCP tools) and the `node.paste` command.
- Pasting into a site that lacks a page component or variable adds it; where the site already has a different one under the same name, the site's own is kept and the paste says so. Assets must already be on this FormWeb and visible to the person pasting.
- Copies no longer lose an entry when an element's id matches a field name (for example an element called `stage` inside a scroll scene).
- Duplicate element also takes Shift+Mod+D, which always duplicates, so the vector editor (where Mod+D repeats the last transform) has a key for it.
- Large `.fweb` projects load faster (0.15 s instead of 0.26 to 0.73 s for a 74 MiB project), with each asset read once and lower peak memory, and FormWeb keeps answering while they load.
- Every new string is in all 26 languages.

## 0.19.4 · 2026-11-10

- Edit > Duplicate element (Mod+D) and a Duplicate item in the layers context menu copy an element with everything attached to it: motion, scripts, code sections, page components, variable bindings and translations, under new ids, in one undo step. Agents get the same through the new `node.duplicate` command.
- Duplicating a page now also copies its scripts, code sections and variable inputs and outputs, which were dropped before.
- Page components can have a light-theme poster. Exported sites show the poster that matches the visitor's theme on the first frame with no layout shift, the canvas shows it while the Design system dialog previews the light theme, and the components inspector can set or clear it. 20 of the 21 library components now have one; scripted-desktop and physics-deck also have corrected dark posters.
- Projects with large videos can be saved: a project too big for the 64 MiB `.fweb` file is saved as a zip `.fweb` (version 2) of up to 512 MiB, and File > Import opens both kinds. Smaller projects still save as before, so earlier FormWeb and FormPublisher releases open them.
- Send to FormPublisher finds FormPublisher on whatever port its desktop app started, through the `engine.json` file FormPublisher 0.1.4 writes in its data folder.
- Every new string is in all 26 languages.

## 0.19.3 · 2026-11-10

- File > Send to FormPublisher exports the open site and hands it to FormPublisher: live when it is running (the status line names the new revision), or into its inbox folder when it is not, with the site name beside the zip so it arrives as a revision of the same site. `FORMWEB_FORMPUBLISHER_URL` points it elsewhere.
- 14 new MCP tools (101 in all) let an agent set and remove motion, edit scene tracks, set variables, build and place page components, list and insert library sections, apply presets and starters, import HTML, start a new site and send it to FormPublisher. `./formweb library list|insert|preset|starter` does the same from a terminal, and the skills gain motion-director and library guides.
- Templates scope their variables per insert with `%%name%%`, so two copies of a calculator or a counter on one page keep their own values.
- The model accepts a wider vocabulary, each property with its own value check: logical margins, paddings, insets, sizes and borders, background-clip text, writing-mode, scrollbar styling, underline offset and decoration colour, overflow-wrap, hyphens, appearance, resize, fill and stroke; the `enterkeyhint`, `inputmode`, `spellcheck`, `autocomplete` and `focusable` attributes; and the svg `rect`, `circle`, `ellipse`, `line`, `polyline` and `polygon` tags.
- A scroll scene's offset can be `var()` or `calc()`, and presets can set page values per breakpoint: formai-studio pins scenes at `--bar-h`, 64 px on desktop and 97 px on phones, just under the header.
- The library templates now use these properties directly instead of their physical stand-ins; the header, the footer and the 25 sections that changed were shot again in all four runs (`docs/SECTION_PARITY.md`).
- Batches check extensions and synchronize once at their end: the product-site starter applies in 0.7 s instead of timing out, and the resulting documents are byte-identical.

## 0.19.2 · 2026-11-10

- A Library tab holds the 35 animated sections of the formai.studio sites as templates, plus their header and footer. Pick one, re-cast its tint, product name, copy and links, and insert it as one undo step; two copies stay independent. Each keeps the original's motion and interaction and binds its look to your tokens and text presets, so another preset or a theme change restyles it.
- 21 first-party page components (noise band, specks, starfield, physics deck, filmstrip, tile cut, knockout artboard, fog-wipe monitor, glyph lens, paint sim, orbit constellation, infinite board, page turn, tube travel, fold plan, forecast chart, scripted desktop, develop frame, token prompt, receipt printer, ruler slider) run the effects data alone cannot describe, each with a poster on the canvas, a reduced-motion end state and a fallback without WebGL.
- The formai.studio design system ships as a preset (tokens with light values, Inter, 16 text presets, product tints), and a product-site starter adds six pages built from the library. Inserting a section adds only what the site lacks; Apply preset sets everything.
- Import HTML turns a whole page into one code section, keeping its markup, styles and script and standing in for the formai kit's helpers.
- `./formweb library check` and `./formweb library build` validate the library and compile its components, so the server needs no Node to insert them; CI runs both. New routes under `/api/library` do everything the panel does.
- Exports keep tokens that only a page component or code section reads, page components receive their declared defaults, and a site whose only search runs from a motion action now ships the script that runs it.
- Every template was compared with its original in four runs at 8 steps; `docs/SECTION_PARITY.md` lists the results, with no console errors and layout shift under 0.001 throughout. The Library panel is in all 26 languages.

## 0.19.1 · 2026-11-10

- A Motion tab edits every kind of motion for the selected element: one-click presets (including the classic effects), reveals, scroll scenes, loops, counters, text motion, drag, pointer effects, accordions, tabs and filters, actions and scripts.
- Scroll scenes get a track editor with keyframes you drag on a rail, and a scrubber in the stage head that shows any point of a scene on the canvas without running it.
- Pages can calculate: variables, lookup tables and formulas bound to sliders, selects, checkboxes and text, with formatted outputs that show their final numbers on first paint.
- Scripts play conversations and demos from data: append from templates, stream and type text, move a stand-in pointer, press, scroll, focus and run any action, on submit, click, load or view.
- Site search: exported sites carry a search index, and a search input lists matching pages as you type and can start from the words of a `?from=` path.
- Page components run code in the page with typed props, a poster, scene progress, the theme and variables; code sections bring whole HTML, CSS and JavaScript pages in, opt-in per site. Live preview can no longer reach the editor's API, and svg images upload with strict checks.
- Every new string is in all 26 languages, and exported pages built with every new feature still report no console errors and no layout shift in dark and light, at 390 px, and under a 4x slower CPU and network.

## 0.19.0 · 2026-11-09

- Pages can move: scroll scenes pin a stage while the visitor scrolls and drive any element's opacity, transforms, filters, clip path and colours through keyframes, with smoothing, staggered children and markers that fire actions. Reveals, marquees, spins and keyframe loops, counters, split-text and typewriter reveals, and ghost-typed placeholders join them, all authored as data with `motion.set` and run by one small runtime in exported pages only. Reduced motion shows each scene's settled state.
- Visitors can drag and throw cards with inertia, flip them, tilt panels and follow a preview under the pointer; accordions, tabs with a sliding indicator and filter chips work from the keyboard; buttons can copy text, scroll to a point in a scene, play and pause video, open a picture in a lightbox and switch the theme.
- Sites get light and dark themes: a second value for any token, a theme the visitor picks or the system's, and elements shown in one theme only. The theme is set before the first frame, so nothing flashes.
- Video (MP4 and WebM up to 64 MiB) and WOFF2 fonts (up to 4 MiB) upload, preview, save in `.fweb` files and bundle into exports. Fonts are preloaded and use `font-display: optional` by default.
- The editor gains Transform 3D, Effects (blend modes, clip paths, gradient masks, filters), Media (video options, srcset, sizes, decoding, fetch priority), Themes and Fonts, a Video card in Insert, and a Dark and Light switch for the canvas. Every new string is in all 26 languages.
- Exported pages built with every new feature report no console errors and no layout shift in dark and light, at 390 px, and under a 4x slower CPU and network.

## 0.18.9 · 2026-11-04

- The README is rewritten to the Form family layout with real screenshots of the editor, and the old README icon svg is removed.

## 0.18.8 · 2026-11-03

- The unified v3 app icon replaces the old one in the desktop app, the splash and the README.
- The compiled app is named FormWeb: the bundle product name and the window title.
- The repo is now co-owned by gbarnai in CODEOWNERS.

## 0.18.7 · 2026-11-02

- On Linux and Windows the window no longer shifts a few pixels a moment after it opens: it now appears once its bundled Inter font has loaded, instead of opening in a fallback font and resizing every label when Inter arrives. macOS was never affected, since it uses its own system font.

## 0.18.6 · 2026-10-31

- The Windows desktop app no longer opens to a blank window on PCs where an installer set the `.js` file type to `text/plain` in the registry: the engine now serves scripts and stylesheets with their real types.

## 0.18.5 · 2026-10-26

- The built window now has a smoke test in CI: it loads under a slow CPU and network with no console error, no failed or refused request and no layout shift. It found one shift, on the splash screen: the logo jumped when the rest of the splash arrived, and it is now fixed in place.

## 0.18.4 · 2026-10-26

- The repository now has a test suite that runs in CI: the local guard (hosts, origins, cross-site requests, websocket), the MCP contract and its token, the `.fweb` round trip and the release profiles in `backend/tests`, and the document engine (validation, undo and redo, static compile and its links, breakpoint cascade, the JSON-lines protocol) in `native/crates/*/tests`. The CI frontend job also audits the packages.

## 0.18.3 · 2026-10-26

- The desktop app and the GPU renderer are built with their symbols kept, since macOS builds fail on a stripped binary.

## 0.18.2 · 2026-10-25

- A web page can no longer reach the engine through an image or a link: a request that carries no Origin is refused when the browser labels it Sec-Fetch-Site cross-site. Published sites, previews, the runtime, public form submits and the commerce webhook stay reachable from other sites, as before.

## 0.18.1 · 2026-10-24

- The copyright holder in LICENSE, NOTICE.md, LICENSES.md and the README is NodeAgentc, Inc.
- The Home screen credit and the title bar brand's tooltip read "by nodemode.ai".

## 0.18.0 · 2026-10-23

- Breakpoints keep working as before (per-breakpoint styles, editing per breakpoint, `breakpoint.set` and `breakpoint.remove`), but the editing canvas now always draws and edits the breakpoint picked from the list. Typing a width only resizes the frame, and a quiet hint appears when the width is outside the picked breakpoint's range. The stage header names the profile being edited.
- Preview is now the Live responsive preview: it shows the exported HTML and CSS at the typed width in a sandboxed frame, so the browser's own media queries switch the breakpoints as you change the width. It updates in place without flashing. Command ids are unchanged.
- Six labels added in every language.

## 0.17.3 · 2026-10-23

- The desktop app carries FormWeb's licence, LICENSES.md, NOTICE.md and the third-party licence texts. LICENSES.md now covers what the desktop build ships: the frozen engine (Python runtime, PyInstaller bootloader and the libraries inside its wheels), the shell's crates under other licences and the Linux AppImage's LGPL libraries.
- The macOS backend requirements are pinned to the same versions as the other platforms.

## 0.17.2 · 2026-10-23

- The vector tools carry FormWeb's own names in every language: Shape Crafter, Trace Image, Pin Warp, and the Fill Regions Bucket with Make, Expand and Release Fill Regions. Command ids and saved sites are unchanged.
- NOTICE.md and the README carry a trademark notice for the products FormWeb was researched against.

## 0.17.1 · 2026-10-22

- Releases are built by formcompiler (`nodemode-ai/formcompiler`), the release pipeline for every form* app. FormWeb's own GitHub Actions only run the checks, now also on `compile_vX.Y.Z` branches, and a desktop release, when FormWeb ships one, starts when such a branch is pushed and is published on formcompiler's release page as `formweb-vX.Y.Z`. No change to the app itself.

## 0.17.0 · 2026-10-22

- Settings opens the Form family's Preferences dialog: a floating rail of sections (General, Interface, Plugins) that folds to icons, foldable section cards in one scrolling pane, and Reset All Preferences in General.

## 0.16.0 · 2026-10-22

- A Home screen like the rest of the Form family: navigation (Start, Recent, Projects), a greeting, a start card for websites, the starter sites as tiles, and your projects with filter, sort and grid or list view. It shows at launch (Settings can turn that off) and the brand mark returns to it.

## 0.15.0 · 2026-10-22

- macOS: the editor window uses the overlay title bar with the traffic lights centred in a 38 px row, and the top bar leaves them room and drags the window.
- macOS: the menus also live in the system menu bar (About, Settings on Cmd+comma, Hide, Quit, then File to Help); View > Menus in Window keeps them in the window instead. Undo and Redo work inside text fields from the menu bar.
- All 28 Form family themes, so a theme picked in another form app shows the same here.

## 0.14.0 · 2026-10-22

- The desktop app starts like the rest of the Form family: a rounded splash card with the FormWeb icon, Starting FormWeb and a loading bar while the service starts; the editor window stays hidden until its page has painted and then appears whole, at least 2.6 s after launch.
- The owner's icon is used everywhere: the master render is kept as `assets/formweb_icon_macos.png`, and the editor's title-bar mark is now that icon instead of a simplified drawing.

## 0.13.3 · 2026-10-20

- New app icon in the Form family style: a page being edited on the dark family tile, with a hero block and two cards in the family spectrum, the hero selected with corner handles and a floating pointer. The title bar mark matches.

## 0.13.2 · 2026-10-17

- Scroll and pointer effects, like Figma Sites and Webflow: pick an element and, in the Content panel, choose Parallax, Scroll transform, Mouse parallax, Marquee or Cursor follow, with a strength. They play in Preview and on your published site; visitors who ask their device for reduced motion see the page without movement.

## 0.13.1 · 2026-10-17

- Start a whole site from a template: New site now has a Start from choice with a Business site, a Product launch and a Portfolio. Each arrives with its pages and sections already linked in the navigation, ready to edit, and one undo takes you back to an empty site.

## 0.13.0 · 2026-10-17

- Build pages faster with ready-made sections, like Framer, Webflow and Figma offer: the Insert panel now has a navigation bar, hero, feature grid, testimonial, pricing, FAQ, call to action, contact form and footer. Each goes in after the section you have selected, and you edit it like anything else.
- Starter pages add a whole landing, pricing or contact page with its sections in one click. Every insert can be undone in one step.

## 0.12.9 · 2026-10-17

- Add your own code to the page head and body, the way Framer and Webflow do: Page settings has a new Custom code section for the whole site or just the open page, with slots for the head, the start of the body and the end of the body. Use it for analytics tags, fonts or a chat widget. The code goes into exported and published pages exactly as typed and does not run on the canvas.

## 0.12.8 · 2026-10-17

- The comparison page has ten new rows drawn from Framer's, Figma's, Webflow's and Canva's own documentation: custom head and body code, site search, page transitions, light and dark modes that follow the device, editor plugins, fixed and sticky positioning, scheduled publishing, scroll and pointer effects, prebuilt sections and templates, and importing designs from another tool.
- FormWeb is Full on fixed and sticky positioning and Partial on design import (SVG, with frame clipping lost); the other eight are not built yet and are now listed as targets. 121 of 144.

## 0.12.7 · 2026-10-17

- Variable-width strokes now work on closed shapes such as rectangles and ellipses, from the width presets and with the Width tool.
- Clicking a variable-width stroke now selects its path rather than the generated outline.

## 0.12.6 · 2026-10-17

- Symbols now work across your whole site, like components in Figma: place an instance of a symbol from any page, edit the master, and every instance updates, both in the editor and on the exported site.

## 0.12.5 · 2026-10-17

- Symbols can now be reused across all the drawings on a page. Place an instance of a symbol from any drawing on the page, and it follows edits to the master like any other instance.
- A drawing whose symbol is still used elsewhere can't be deleted until those instances are detached, so nothing breaks silently.

## 0.12.4 · 2026-10-17

- Export a drawing as a vector PDF: tick PDF in Export for Screens to get a one-page PDF with the shapes, masks, transparency and text as editable vectors. Text is set in Helvetica, gradients use their first colour, and images and filters are left out.
- Older comparison pages now live in the planning sidecar; the repository keeps only the current one.

## 0.12.3 · 2026-10-17

- Snapping matches Figma: shapes now snap to the corners and edge middles of other objects as well as their centres and points.
- Hold Control while drawing or dragging to turn snapping off for that moment.
- New Snap to pixel grid setting (off by default) puts shapes on whole pixels.

## 0.12.2 · 2026-10-17

- Use as mask, the way Figma does it: select two or more paths and the bottom one masks the paths above it. Run it again on masked content to remove the mask.
- Clipping masks and Shape Builder now count as Full against Figma. Shape Builder's Alt-click to remove a region was checked in the browser, alongside drag to merge.

## 0.12.1 · 2026-10-17

- The comparison page now measures FormWeb against Framer, Figma, Webflow and Canva only. Figma was graded on all 134 rows from official Figma pages (38 Full, 60 Partial, 36 None, with the pages cited), and Adobe Express was removed. FormWeb's own grades are unchanged.

## 0.12.0 · 2026-10-17

- Type straight into area type on the canvas: double-click area type with the Selection or Direct Selection tool to open a text box over its shape. Press Esc or click elsewhere and the words are laid out in the shape again, as one undo step. The text box wraps to the shape's bounding box while you type; the words follow the shape's outline once they are laid out.

## 0.11.9 · 2026-10-17

- Holding Shift with the Live Paint Bucket over a Live Paint group now highlights the edge a click would stroke.
- Expand Live Paint on a group with painted edges now leaves just the filled faces and stroked edges, without the original paths hiding underneath.
- The "Click a closed shape to continue the text" notice for threaded text now goes away once you link a shape or press Esc.

## 0.11.8 · 2026-10-17

- Live Paint edges: with a Live Paint group selected, Shift-click with the Live Paint Bucket strokes just the edge you click (the part of a path between two crossings) with the current stroke colour and weight, and painting with no stroke removes that edge. Edge colours stay put when you move or reshape the paths, and Release Live Paint gives the paths their own strokes back.

## 0.11.7 · 2026-10-17

- Release selection from thread takes the selected shapes out of a text thread. The shapes stay, their text goes, and the words carry on into the next shape. Releasing the first shape makes the next one the start of the thread.

## 0.11.6 · 2026-10-17

- Threaded text has in and out ports: select area type to see a port at the top left and bottom right of each of its shapes, joined by thread lines, with a red plus on the last out port when words are left over. Click an out port, then click a closed shape to continue the text in it, or an empty spot to add a copy of the shape there; Esc cancels. Double-click a port to break the thread there.
- Remove Threading ends a thread without moving any words: each shape keeps the text it shows as its own area type, and the last one keeps any overflow.

## 0.11.5 · 2026-10-17

- Live Paint is now live: Make Live Paint (or a click with the Live Paint Bucket on selected paths) turns overlapping paths into a Live Paint group. Each area keeps its color when you move or reshape the paths; an area that disappears loses its color. Expand Live Paint turns the areas into ordinary shapes, and Release Live Paint gives the paths their original fills back.

## 0.11.4 · 2026-10-17

- Threaded text: select area type and one or more other closed shapes, then choose Thread text. Words that do not fit flow on into the next shape, and everything reflows when a shape changes. A small boxed plus marks text that still does not fit. Release threaded text pulls all the words back into the first shape.

## 0.11.3 · 2026-10-17

- Edit area type: select area type (or the shape holding it) and choose Edit area type to change the words, font, size, alignment or columns. The text is laid out again in the same shape, and one undo puts it back.

## 0.11.2 · 2026-10-17

- Area type now reflows: move or reshape the shape that holds the text and the lines are laid out again to fit, in the same undo step. Area type placed before this version stays as it was placed.

## 0.11.1 · 2026-10-17

- Patterns: Pattern Options now offers Hex by Column and Hex by Row, which stagger the tiles in a honeycomb layout.
- Edit pattern: select a shape filled with a pattern and choose Edit pattern to change its tile type, spacing or size; every shape using that pattern updates.
- Fix: patterns and gradients no longer appear as rows in the Layers list, so making a pattern no longer nudges the list.

## 0.11.0 · 2026-10-17

- Artboards panel: Move up and Move down change the order of artboards, which is also the order used when exporting all artboards.
- Rearrange All Artboards: lay out the artboards on the page as a grid by row or by column, or in a single row or column, with the spacing you choose, left to right or right to left. One undo puts them back.

## 0.10.9 · 2026-10-17

- Artboards: with the Artboard tool, hold Shift and drag a box on empty canvas to select every artboard it touches. Arrow keys move the selected artboards by 1 px, or 10 px with Shift; a burst of key presses is one undo step.

## 0.10.8 · 2026-10-17

- Move several artboards at once: with the Artboard tool, Shift-click artboards to select more than one (Shift-click a selected one to drop it), then drag any of them to move them all together. One undo puts them all back.

## 0.10.7 · 2026-10-17

- Freeform gradients, Lines mode: in the Gradient panel set Freeform draw to Lines, then click inside the shape to place stops joined by a line. The colors flow along the line. Press Escape to finish a line; the next click starts a new one. Points mode places single stops as before.

## 0.10.6 · 2026-10-17

- Freeform gradients: choose Freeform in the Gradient panel to color a shape with stops you place anywhere inside it. With the Gradient tool (G), drag a stop to move it, drag its ring to change how far its color spreads, click inside the shape to add a stop, and drag a stop outside or press Backspace to remove it. Double-click a stop to change its color and spread. Lines mode is not available yet.
- Fix: making a live object that creates its group in the same step is now a single undo step.

## 0.10.5 · 2026-10-17

- Artboard handles: hold Shift to keep the artboard's proportions and Alt (Option on Mac) to resize it from its center. The artwork still stays where it is.

## 0.10.4 · 2026-10-17

- Resize artboards on the canvas: with the Artboard tool, the selected artboard shows eight handles; drag any of them to resize from that edge or corner. The artwork inside stays exactly where it is.

## 0.10.3 · 2026-10-16

- Artboard tool (Shift+O): drag on an empty part of the page to draw a new artboard exactly there, or drag an artboard to move it. Click an artboard to select it. Resize it from Window > Artboards.

## 0.10.2 · 2026-10-16

- Export for Screens can export every artboard on the page in one go: each one is saved under its own name, with an optional prefix, in every format and scale you picked.
- All new labels are translated into the 26 interface languages.

## 0.10.1 · 2026-10-16

- Artboards (Window > Artboards): every vector drawing on every page is listed as an artboard. Rename it, select it, duplicate it with everything inside, fit it to its artwork, resize it to a preset or your own size, delete it, or add a new one.
- All new labels are translated into the 26 interface languages.
- Version note: the previous release should have been 0.10.0 (a minor bump after 0.9.9) but shipped as 0.9.10; numbering continues here at 0.10.1.

## 0.9.10 · 2026-10-16

- Layers stays calm: the lines of area type, the tiles of a pattern and the stops of a gradient sit under one row instead of filling the list, so placing text or a pattern no longer pushes the rows you are looking at.

## 0.9.9 · 2026-10-16

- Area type (Vector > Area type...): pour text into any closed shape. Lines follow the shape's outline, paragraphs follow your line breaks, text can run in several columns, and you are told how many words did not fit. The text is laid out once; run it again after changing the shape.
- All new labels are translated into the 26 interface languages.

## 0.9.8 · 2026-10-16

- Security: inside a vector drawing, only symbol instances and text on a path may link to another element. Gradients, patterns, paths and drawings can no longer carry a link to an outside file, even when added by an agent through the API.

## 0.9.7 · 2026-10-16

- Make pattern (Vector > Make pattern...): select the artwork for one tile, then the shape to fill, and pick Grid, Brick by Row or Brick by Column, the brick offset, and either Size Tile to Art with spacing or an exact tile size. The shape fills with the repeating pattern in the canvas and in exported sites; the original artwork stays.
- All new labels are translated into the 26 interface languages.

## 0.9.6 · 2026-10-16

- Typography gains OpenType features: Capitals (small caps, petite caps, titling caps), Kerning, Ligatures and Numbers (old-style or lining, tabular or proportional, fractions, ordinals, slashed zero). They show in the canvas and in exported sites, per breakpoint like any other style.
- All new labels are translated into the 26 interface languages.

## 0.9.5 · 2026-10-16

- Live Paint Bucket: select two or more overlapping shapes, then click any area where they overlap (or any part of one) to fill just that area with the current fill color; Shift-click colors a shape's outline. Painted areas are separate shapes placed under the originals and do not follow later edits to them.
- All new labels are translated into the 26 interface languages.

## 0.9.4 · 2026-10-16

- Blob Brush (Shift+B): paint filled shapes that merge into overlapping shapes of the same color with no outline. Double-click the canvas for Size, Fidelity, Keep Selected and Merge Only with Selection; [ and ] change the size.
- All new labels are translated into the 26 interface languages.

## 0.9.3 · 2026-10-16

- Tweak (Vector > Tweak...): randomly push anchor points and their control points inward and outward, by a relative or absolute amount, with a seed and a live preview.
- Attach objects to path: select some shapes, then a path last, and they line up along it from start to end, evenly spaced and turned to follow its direction. The placement is applied once and does not follow later path edits.
- All new labels are translated into the 26 interface languages.

## 0.9.2 · 2026-10-16

- Export for Screens (Ctrl+Alt+E): export the drawing, or only the selected shapes, as PNG, JPG, WebP and clean SVG at 0.5x to 4x, with a suffix per scale and background choices.
- Recolor Artwork: change every color in the selection at once, with harmony rules, Reduce colors, Randomize and a live preview.
- Graphic Styles: save a shape's look as a named style and apply it to others; styles are saved with the site.
- Puppet Warp, the Reshape tool and Global Edit (edit one shape and every identical copy follows).
- Guides are now saved with the drawing, survive a reload and can be undone.
- All new labels are translated into the 26 interface languages.

## 0.9.1 · 2026-10-16

- New selection tools for vector editing: Lasso (Q), Magic Wand (Y) with tolerances, Select Same (fill, stroke, weight, opacity) and Select Inverse, Eyedropper (I), and Transform Again (Ctrl+D) to repeat the last move, rotate, scale, reflect or shear.
- New path commands: Add Anchor Points, Remove Anchor Points, Divide Objects Below, Split Into Grid and Clean Up. New drawing tools: Pencil (N), which can continue an open path, and the Rectangular Grid and Polar Grid tools; the Arc tool now honors Shift.
- Rulers (Ctrl+R) with guides you drag out of them, guide snapping, Make and Release Guides, a document grid with Snap to Grid, and Outline mode (Ctrl+Y). Guides are not yet saved with the project. Ctrl+Y no longer means Redo while vector editing; Ctrl+Shift+Z still does.
- All new labels are translated into the 26 interface languages.

## 0.9.0 · 2026-10-16

- The editor is translated nearly everywhere: the stock and team libraries, brand kit, Agent Connect, the AI writer, Studio, multi-step forms, the inspector's reset and style tooltips, and the long explanations in the main dialogs. Names, links, sample content and CSS values stay as they are.

## 0.8.9 · 2026-10-16

- Fixed: pressing again right after drawing a shape could start a stray browser drag that made the page stop responding to the mouse.
- Labels with numbers ("2 anchors selected", "All 6 corners of the selection") are translated, with the right singular or plural, and tooltips and labels now switch language immediately instead of after a reload.

## 0.8.8 · 2026-10-16

- Make with Mesh: an envelope with a grid of points you drag to bend the shapes inside; a warp envelope can be turned into a mesh.
- Alt-click Divide or Outline to keep them live, and apply any Pathfinder operation to a group as a live effect that you can remove or expand.
- Fixed: the hidden source shapes of live compound shapes were still visible in the editor.
- More of the vector panels are translated: tool tooltips with shortcuts, Pathfinder tooltips, width notes and several missed labels.

## 0.8.7 · 2026-10-16

- Pathfinder Options: precision, removing redundant points, and dropping unpainted pieces after Divide and Outline. Alt-click a shape mode to keep a live compound shape you can still edit, then Expand or Release it.
- Envelopes: 15 warp styles (arc, arch, bulge, shell, flag, wave, fish, rise, fisheye, inflate, squeeze, twist and more) with bend and distortion, kept live; or fit shapes inside a top shape.
- Clipping masks: Edit Contents and Edit Clipping Path.
- The desktop app now has Windows and macOS icons; without them the Windows build could not finish.

## 0.8.6 · 2026-10-16

- Dashed and arrowed strokes follow the stroke's inside or outside alignment, variable-width strokes can be dashed, and a dash that crosses a corner is one continuous dash with the line's corner join.
- Fixed: the Brush Options dialog could freeze the page when turning Preview off or closing it after making no change.
- Steadier panels: Symbols and Brushes lists no longer blink after Break link, the Image Trace source list no longer refills, and Chat updates its streaming text in place.

## 0.8.5 · 2026-10-16

- Stroke options: dashed lines with up to three dash and gap pairs, either at exact lengths or adjusted so a dash sits on every corner and path end; arrowheads at either end (arrow, triangles, circle, square, bar) with scale and a choice of tip beyond or at the end of the path. They follow the path as you edit it and can be removed or expanded.
- Average: choose Horizontal, Vertical or Both; Join always draws a straight segment between two end points.
- Quick changes in the stroke options no longer cancel each other out.
- The repository download is smaller (the git history is packed).

## 0.8.4 · 2026-10-16

- Bristle brush: painterly strokes made of many soft bristles, with shape, size, length, density, thickness, opacity and stiffness.
- Brush Options: each brush opens a settings dialog with a live preview; OK updates every path that uses the brush at once, Cancel puts everything back.
- Steadier editor: checked on a slowed-down machine and network, seven places where the layout shifted are fixed (the terminal status, field labels, two dialog notes, Agent Connect on first open, the viewport readout and the compiled preview).
- Agents can send up to 4000 changes in one apply_commands call, the same as the editor.

## 0.8.3 · 2026-10-16

- Paintbrush (B): draw freehand with your brush; a Fidelity setting controls how smooth the line is. Without a brush it draws a plain stroke.
- Blends that follow a path now put their first and last shapes on the path's ends, and removing the path puts them back.
- Dense brushes and long blends are no longer cut off at 150 shapes.
- The brush, symbol and blend messages from 0.8.2 are now translated in every language.

## 0.8.2 · 2026-10-16

- Image Trace: turn an uploaded picture into vector shapes, in black and white, grayscale or color, with controls for detail, corners and noise (Mod+Alt+Shift+T).
- Brushes: calligraphic, scatter, art and pattern brushes made from your own shapes, applied to a path and kept live as you edit it; remove or expand them at any time.
- Symbols can be scaled and rotated on the canvas or by number, and blends take up to 16 shapes and can follow a path.
- CMS: a New item button, and saving no longer overwrites the previous item.
- Multi-step forms: each step can have its own title.
- The vector messages from 0.8.1 are now translated in every language.

## 0.8.1 · 2026-10-16

- Claude Code and Chat were driven end to end against a real Claude Code install: Chat streamed answers, called formweb's tools, changed the page and remembered the conversation; the Claude button started Claude Code with formweb's tools and made an edit.
- The desktop app was launched from its package with no source folder present, and closing it now stops its engine (closing the window used to leave it running).
- Every Creative tools tab was used in the real editor and checked in the published site. Fixes: duplicated collection pages get a working address, superscript, subscript and baseline shift work on words inside a paragraph, form fields can set a custom pattern and Required, and nested collection lists can show only the items that belong to their parent.
- Vector: blends and repeats stay live and update when their sources change, Free Transform adds shear, perspective and free distort, and a Symbols panel defines, places and edits reusable symbols.

## 0.8.0 · 2026-10-16

Illustrator behaviors checked against Adobe sources, then built and driven in the editor. Parity: 99 of 112 (rows regraded from browser verification at 0.7.1; four rows added for the agent dock, desktop build, command registry and languages).

- Corners: Relative rounding now follows the corner angle (the value is the radius a right angle gets), and Alt-click on a corner widget cycles Round, Inverted Round and Chamfer.
- Pathfinder: the tenth operation, Outline, and every result now takes Illustrator's paint (front object for Unite, Intersect and Exclude, rear for Minus Front; Trim, Merge and Crop drop strokes; Merge joins same-fill pieces).
- Shape Builder: the merged shape takes the style of the object where you start dragging, Alt-drag subtracts every region it crosses, gap detection (3, 6, 12 pt or custom) treats nearly closed open paths as closed, and Click stroke splits the path. Shift+M picks the tool.
- Width tool: each width point has two sides (Alt-drag changes one), double-click opens Side 1, Side 2 and Total, and profiles can be saved, reused and flipped.
- Type on a path: Rainbow, Skew, 3D Ribbon, Stair Step and Gravity, align to ascender, descender, center or baseline, spacing, and flip by dragging the bracket across the path.
- Opacity masks: Clip and Invert Mask, switchable after the mask is made.
- Join and average in one step with Mod+Alt+Shift+K; Average works across paths; the Pen snaps handles to 45 degrees with Shift and Alt-click retracts an anchor's handles.

## 0.7.1 · 2026-10-16

- Gradients, clipping and opacity masks, inside strokes and type on a path now show in the editor canvas (their SVG tags were being rendered as plain boxes).
- Shortcuts work after clicking the canvas: undo, delete, search and the vector tool keys no longer need focus moved out of the page first. Typing inside inline text editing is unaffected.
- Vector fixes from a full pass over every tool: width presets apply, straight lines honour every width point, Free Transform scales once, and Join works across two paths. Join is Mod+Alt+Shift+J and Average Mod+Alt+Shift+A.
- Docs: README highlights, the agent quick start (new commands and window tools), wiki pages and a Languages page.

## 0.7.0 · 2026-10-16

- The editor speaks 26 languages, English by default: Settings > Editor language switches the whole interface live, with no reload, and remembers the choice. Your content, layer names and page names are never translated.
- One command registry: every menu item, toolbar button and shortcut runs through it, shortcuts are real bindings (Mod+K search, Mod+Z, Mod+Shift+Z, Mod+S and more), typing in fields never triggers one, and agents can list and run editor commands (MCP `list_ui_commands`, `run_ui_command`) with an Allow or Deny prompt for risky ones.
- Vector: gradients on fill and stroke, clipping and opacity masks, stroke align, knife and eraser, groups with isolation mode, Shape Builder, the width tool, align and distribute, smart guides and snapping, transform tools, blend, repeat, warp and distort effects, and type on a path.
- Creative tools: published-site filters and sorting for collection lists, a collection slider, tables, collection folders and ordering, real superscript and subscript with baseline shift, default layout gap and padding, multi-step forms with file uploads and validation, and eight new pre-publish accessibility checks.
- Fixes: the agent dock reconnects its sessions after a reload, and the tag field shows svg and path elements read-only.

## 0.6.0 · 2026-10-16

- Live agent dock: real terminal sessions in tabs, a Claude button that starts your Claude Code already connected to this editor's MCP tools, and a Chat pane that streams Claude's answers and tool calls. Mod+J toggles the dock, Shift+Mod+J opens Claude Code, Alt+Mod+J opens Chat. Works without first turning on Agents; outside MCP clients still need the switch.
- Vector editing: a Vector menu, tool palette and panel. Draw with Pen and Curvature or the rectangle, ellipse, polygon, star, line, arc and spiral tools; edit anchors with Direct Selection; round any single anchor with its corner widget (round, inverted round or chamfer, absolute or relative, clamped to the neighbours); combine shapes with all nine Pathfinder operations; set stroke caps, joins, miter and dashes; join, average, simplify, offset, outline stroke and compound paths; import and export SVG.
- `./build_app` (and `build_app.bat`) builds the desktop app in one command. The app now carries its own frozen engine and runs without the FormWeb folder; user data lives in `~/FormWeb`.

## 0.5.8 · 2026-10-13

- `./formweb desktop build` packages the desktop shell from the repo root (`setup/desktop_build`: `./formweb build`, then the Tauri build). The packaged app still runs the FormWeb folder it finds, so the folder stays on the machine.

## 0.5.7 · 2026-10-12

Gap closing: FW-069 prompt-to-site and FW-070 AI copy, both Partial to Full (76.5 to 77.5 of 79). A real local model ran through formvis's language-model setting: SmolLM2-135M-Instruct, served by llama.cpp's OpenAI-compatible server on the build machine. It is the smallest instruct model there is, so its writing is weak; the point is that the whole path works with a real model, and FormWeb now copes with small ones.

- Works with small local models: when a model cannot write a whole outline, Generate pages switches to guided drafting. FormWeb lays out the pages and asks the model one short question per text, and says so above the outline, with a reminder to check names, prices and facts.
- Write with AI tells you when the model gave the text (or the request) back unchanged, keeps headings and labels to one line, drops preambles such as "Here is a version:", and stops paragraphs near the length asked for.
- References: Add reference in Generate pages takes a PDF (its text is given to the model as facts) or an image (its main colours are offered for the buttons, after any brand kit). Files are read, not stored.
- Revise: after drafting, ask for a change in words ("add a pricing section"). If the model cannot do it, the outline stays as it was.
- Buttons in a generated outline follow a page whose address had to change, and never point at a page that does not exist.
- Faster editor while a model writes: model calls no longer hold up other requests (measured at about 80 ms for a site read during a guided draft).
- Agents: `generate_site` gains `reference` (an image asset, or a PDF or image as base64) and revising through `plan` with `plan` and `instruction`. `write_copy` returns `unchanged`.
- Fixed before release, from an independent review: odd colour values from agents no longer cause a server error, very large images are refused before reading, `/contact#form` style links follow a moved page, removing a reference image also removes its colours from a revision, and adding the same file twice no longer leaves a Remove button that does nothing.
- Dependencies: pypdf 6.20.0 (BSD-3-Clause, no dependencies) for reading PDFs. The macOS requirements now include Pillow, which background removal has needed since 0.5.3, and pypdf.
- Not yet: AI image generation (FW-071) still needs a real image generator run. Hosting and payments (FW-050, FW-063) still need live accounts.

## 0.5.6 · 2026-10-12

Gap work: FW-069 prompt-to-site and FW-070 AI copy, both None to Partial (75.5 to 76.5 of 79). Both rows are Partial, not Full, because no real language model could be run from the build machine: see "Not yet".

- One model setting for the family: FormWeb writes with the language model set in formvis (any OpenAI-compatible service: Ollama or LM Studio on your computer, or a hosted one with your key). FormWeb never sees the key.
- Content > Write with AI, under an element's text: rewrite, shorten, lengthen, change tone (friendly, professional, confident, playful, calm) or write new text from a short brief. The suggestion appears beside the current text and can be edited; nothing changes until Accept, which is one undo step. Changing the selection drops the suggestion.
- Page > Generate pages from a description: describe the site and choose 1 to 4 pages. FormWeb drafts an outline (pages, sections, items) for you to review, then builds it in one undo step: a header with navigation, hero, features, about, testimonials, FAQ, call to action and contact form sections, one `h1` per page, mobile layouts, SEO titles and descriptions, and button colours taken from your brand kit or team library when they are readable. Existing pages are never changed and slugs never collide.
- Engine: `page.add` accepts an optional `id` and `root`, so one batch can create a page and fill it.
- Agents: `write_copy` (returns a suggestion and the command to apply it) and `generate_site` (`plan`, then `build`) (83 tools).
- Model output is never trusted: outlines are clamped to the limits above, unknown section kinds become text, links other than `/`, `#` or http(s) become `#`, and text stays text in the export.
- Not yet: no real model ran on the build machine, which cannot reach model downloads or hosted APIs. formvis's real chat endpoint and the whole FormWeb side ran, with a stand-in model answering. Reference images or PDFs as input and chat-based edits of a generated site are not done. One run with a real model on your computer is what moves these rows to Full.

## 0.5.5 · 2026-10-12

Gap work: FW-071 AI image generation, None to Partial (75.0 to 75.5 of 79). The row is Partial, not Full, because no real image model or provider could be run from the build machine: see "Not yet".

- Insert > Stock icons and photos > Generate with formvis. Describe the picture, then choose the generator, size and number of pictures (1 to 4). formvis runs whatever generator you have set up there: its local models (Krea 2, FLUX.2 [klein], ONNX diffusion; no key) or a cloud provider with your own key (fal, OpenAI, Google, Black Forest Labs, Ideogram). FormWeb never sees the key.
- Results are saved to the project with their provenance: prompt, generator, licence note and time. They appear in the export's `CREDITS.txt`. Inserting uses the prompt as starting alt text and the picture's real size.
- Edit > Edit in formvis opens an image in the formvis window (formvis asks once to allow outside agents). Edit > Update from formvis brings the edited picture back as one undo step and keeps its credit, stamped "edited in formvis".
- Agents: `generate_image` (waits up to 90 s, else returns a job to collect later) and `edit_in_formvis` (81 tools).
- Fixed while testing: the Generate tab and the Generate button shared one command id, so clicking the button was routed to the tab.
- Not yet: no real model ran on the build machine, which cannot reach model downloads or provider APIs. formvis's job pipeline, the FormWeb side and the formvis round trip all ran for real, with a stand-in provider drawing the pictures. One generation with a real generator on your computer is what moves this row to Full.

## 0.5.4 · 2026-10-12

Gap closing: FW-073 built-in stock library, None to Full (74.0 to 75.0 of 79).

- Insert > Stock icons and photos opens the stock library.
- Icons: 1,877 Lucide icons are bundled, searchable by name and tag. Pick a colour, stroke and size, and the icon is inserted as a crisp SVG image. Icons are ISC licensed (88 derived from Feather are MIT). Double-click inserts.
- Photos from formlit: search your own formlit library on this computer by name, keyword or creator. Each photo shows its creator and copyright status, plus usage terms when you select it. Inserting saves formlit's developed preview with that credit and uses formlit's alt text.
- Credits: every stock asset keeps its credit (source, creator, copyright, licence, usage terms, links). `.fweb` files carry the credits, and each export now includes `CREDITS.txt` (with the Lucide licence text when icons are used). Uploading the same picture again keeps its credit.
- SVG safety: SVG images can only come from the bundled icons or `.fweb` files. Each one is rebuilt from an allowlist (no scripts, styles, links, external references or schemes) and served with a sandboxing policy. Uploads remain raster only.
- Agents: `search_stock`, `insert_stock` (79 tools). `FORMWEB_FORMLIT_URL` points at formlit if it is not on its default port.
- Not yet: an internet stock photo service (none is configured; only formlit photos are available today).

## 0.5.3 · 2026-10-11

Gap closing: FW-072 background removal and image cleanup, None to Full (73.0 to 74.0 of 79).

- Edit > Remove background (also a button under the image's HTML attributes): formvis, the family's image editor running on your computer, finds the subject. U2-Net is used when installed, otherwise GrabCut. You see the cut-out over a checkerboard with the removed part faintly visible.
- Erase and Restore brushes touch up the result (E and R switch modes, [ and ] change the brush size). Soft edge feathers the outline.
- Apply cut-out saves a new transparent PNG and points the image at it as one undo step. The original picture is kept, so Undo or Restore original brings it back at any time. Exported pages show only the cut-out; the original travels only with the editable site file in the export.
- When formvis is not running, the dialog says how to start it and the rest of the editor is unaffected. Its address can be changed with `FORMWEB_FORMVIS_URL`.
- Agents: `remove_background` `{node, method?, feather?}`, with `action: "restore"` or `"status"` (77 tools).
- New dependency: Pillow 12.3.0 (MIT-CMU), the same version formvis uses, for compositing.
- Not yet: the brushes are in the editor only, not available to agents. Removal needs formvis on the same computer, and FormWeb has no engine of its own.

## 0.5.2 · 2026-10-11

Gap closing: FW-075 shared team asset library, None to Full (72.0 to 73.0 of 79).

- Window > Team libraries (rail folder icon): named libraries of colors, fonts and graphics kept by the FormWeb service, outside any one site, so all your projects can share them. Start one from this site's brand kit or empty; add, change or remove colors, fonts and graphics.
- Link a library to a site to add its colors and fonts as `var(--lib-[library]-[name])` tokens in one undo step. When the library changes, the site shows "Update available"; Sync brings the new values in and every element using them follows. Unlink and delete never remove tokens from a site, so nothing that uses them changes. Graphics insert as images.
- Sharing: whoever creates a library owns it and can share it with people who have a project role, as "Can use" (link and sync) or "Can edit" (change it). Only the owner shares or deletes. Shared graphics become visible to the people they are shared with.
- Brand check and the brand restriction count team library tokens as on-brand, and the Design inspector's color and font suggestions list them as Team color and Team font.
- Agents: `list_team_libraries`, `save_team_library`, `share_team_library`, `use_team_library` (76 tools); a stale library revision returns a `next` step to re-read it. REST: `/api/team-libraries`.
- Not yet: filling a library from a formlit export, and deleting a library item does not remove its token from linked sites.

## 0.5.1 · 2026-10-11

Gap closing: FW-067 brand restrictions and brand check, None to Full, and FW-076 embeds, Partial to Full (70.5 to 72.0 of 79).

- Brand check (Window > Brand kit): Check page lists off-brand colors, fonts and logos on the current page, each with the nearest brand token or logo. Fix changes one; Fix all changes every issue as one undo step. Click an issue to select the element.
- Only allow brand colors and fonts: color, background, border and font fields accept only brand tokens or neutral values (inherit, transparent and the like) and say why when they refuse. Only someone who can manage the project may turn it on or off. Agents: `brand_check` (72 tools) returns the same issues with ready fixes.
- Embeds: "Load embeds only when visitors click" (Site settings) shows a placeholder with a Load button and an "Open on YouTube" (or Vimeo, Loom and so on) link, so nothing is requested from the other site until a visitor asks. One embed can opt in alone with `data-fw-embed-load="click"`.
- X posts: paste an x.com or twitter.com post link into Insert > Embed media. It always loads on click, through X's own widget script.
- Not yet: Instagram and TikTok posts; agent and CLI edits are checked by `brand_check` rather than blocked by the restriction.

## 0.5.0 · 2026-10-11

Phase 9 of 9: the family GPU renderer and the desktop shell. No parity row moved this release (70.5 of 79).

- `native/crates/formweb-render` (wgpu 30, own workspace): area-averaged thumbnails of page captures, a minimap with the viewport outlined, and pixel diffs between two release captures (heatmap plus changed share). A memory budget and the adapter's texture limit decide GPU or CPU; the CPU path gives the same pixels. `./formweb render probe | thumb | diff` prints JSON.
- `src-tauri`: a Tauri 2 desktop window around the editor, matching formvis and formlit. It opens the running service or starts `./formweb serve` itself, stops it when the window closes, and exposes the renderer to the page. `./formweb desktop` runs it from the FormWeb folder.
- Not yet: a frozen backend sidecar for packaged installers, platform icons (.icns, .ico), and editor panels that use thumbnails and release diffs.

## 0.4.2 · 2026-10-11

Phase 8 of 9: agent skills. Plus FW-066 brand kit, None to Full (69.5 to 70.5 of 79).

- `formweb-harness` now has fifteen specialists: new platform map, site and pages, style and tokens, components, localization, SEO and accessibility auditor, forms operator, branch and review, and Agent Connect and terminal; content steward became the CMS steward. Every specialist opens with a table mapping each MCP tool to the same action through `./formweb run` or REST and in the editor menus (with command ids). Three new evaluations: acting on the editor selection, a protected members area, and a deletion waiting for approval.
- New `formweb-editing` skill for plain-language single edits through MCP, and `formweb-skillset` for changing FormWeb's source, matching formvis and formlit. CLAUDE.md and AGENTS.md route to all three.
- Brand kit (Window > Brand kit, rail): brand colors and fonts saved as design tokens in the site, a logo and a dark-background logo you can insert anywhere, and the Design inspector's color and font fields now suggest brand values. Agents read it from `formweb://tokens`.

## 0.4.1 · 2026-10-11

Phase 7 of 9: MCP that reads cleanly for Claude Code, Codex and Cursor. Plus FW-078 page passwords, None to Full (68.5 to 69.5 of 79).

- Seven domain tools (`edit_nodes`, `edit_pages`, `edit_styles`, `edit_components`, `edit_cms`, `edit_locales`, `edit_site`) generated from the engine catalogue, each listing its commands' parameters. Every tool has a title and a description that starts with what it does and when to use it.
- Edits return a compact summary (about 0.6 KB instead of about 18 KB for the sample site); `detail: "site"` or `get_site` `detail: "full"` when the whole document is needed. Errors include a `next` step.
- New resources: `formweb://site/tree`, `formweb://selection` (what you have selected in the editor), `formweb://tokens`, `formweb://audit`. Five prompts: build_page, edit_copy, responsive_review, publish_site, recover_session.
- Server instructions rewritten to fit Claude Code's 2,048-character limit; the stdio proxy used by all three clients now forwards them and the prompts, and waits long enough for approvals. Client config formats re-checked against each client's current documentation (no change needed).
- Page passwords: Page settings > Password protects a page and the pages under its path (the home page protects the whole site) when FormWeb serves the published site. Visitors see a password form; the password is stored as a one-way hash outside the site file; export is refused while a password is set, because a static export cannot protect pages. Agents: `set_page_password`, `list_page_passwords` (71 tools).

## 0.4.0 · 2026-10-11

Phase 6 of 9: one agent substrate, Agent Connect and a live terminal. Plus one parity row: FW-068 publish approval, None to Full (67.5 to 68.5 of 79).

- Agent Connect (the Agents rail button, Window > Agent Connect) replaces the title bar's Agents pill. It has the MCP and terminal switch, cards for Claude Code, Codex and Cursor that check and rewrite the project config and open the client in the terminal, approvals, who you are and what you may do, and a live activity feed that marks every change as human, agent or terminal.
- Approvals: "Ask me before an agent deletes..." makes destructive MCP calls wait for your Approve or Deny. "A reviewer must approve a release before it goes live" holds release promotion until a different reviewer approves; approving promotes it (FW-068).
- Live terminal (View > Terminal, Ctrl+`): a shell in the FormWeb folder in a dock under the canvas, with presets for Claude Code, Codex, Cursor, `formweb doctor` and `formweb run`. It runs only while Agents is on, survives collapsing, and its edits appear on the canvas at once.
- `./formweb run COMMAND key=value` applies one engine command to the open site (`--list`, `--json`, `--revision`).
- The substrate behind all of this has a documented adapter for plugging in an external NodeMode substrate later (`FORMWEB_EXTERNAL_SUBSTRATE`).
- New dependencies: @xterm/xterm 6.0.0 and @xterm/addon-fit 0.11.0 (MIT); pywinpty 3.0.5 (MIT, Windows only).

## 0.3.6 · 2026-10-11

Gap closing: four parity rows moved, 64 to 67.5 of 79.

- Site icons (FW-077, Full): Page > Set site icon and Set dark mode icon, or the Whole site section of the Page inspector. Exports add icon, dark-scheme icon, apple-touch-icon and manifest links plus `site.webmanifest`.
- Bulk create from CSV (FW-074, Full): Page > Bulk create from CSV duplicates a template page per row and fills `{{column}}` tokens in text, attributes and SEO. Engine command `page.bulk`, up to 300 rows, one undo step.
- Embed media (FW-076, Partial): Insert > Embed takes a YouTube, Vimeo, Loom, Spotify, Google Maps or OpenStreetMap link, or pasted embed HTML, and renders an allowlisted lazy iframe in Preview and export. Social posts and click-to-load are still open.
- QR codes (FW-079, Full): Page > QR code downloads a PNG or SVG with your colors for the page's published or local address. Also `GET /api/qr` and the new MCP tool `qr_code` (62 tools). Uses segno 1.6.6, BSD-3-Clause.
- Fix: Preview of a brand-new site failed with "no compiled route"; plain exports now write `routes.json`.

## 0.3.5 · 2026-10-11

Phase 5 of 9: inspector and canvas UX, and the zero-flash sweep.

- Display, Direction, Align, Justify, Wrap and Text alignment are one-click button groups. The breakpoint's own value is highlighted, a value inherited from desktop shows dashed, and clicking the highlighted value removes the override.
- Every style field shows Reset while it holds an override at the current breakpoint.
- The canvas header shows the path from the page to the selected element; click any step to select it.
- Saving Settings reconnects in place instead of reloading the page.
- The parity page records v0.3.4 and v0.3.5 in its release history (still 64 of 79); README and docs link the comparisons folder, so releases need no link edits.

## 0.3.4 · 2026-10-11

- One left rail: a collapsed left panel now disappears instead of becoming a second icon strip, the rail's Pages and layers and Insert buttons open and close it, and the panel's duplicate tab row became a title.
- The parity page now uses the form family format, with a "what changed since the last page" table and every release's score (v0.1.0 24.5 of 65 through v0.3.4 64 of 79). It is built from `docs/comparisons/data/formweb-parity.json` by the new `./formweb comparisons build` (`--check`, `--json`) and placed in the FormAI matrix with `embed`.
- Vendor scores now count an integration as half, as the family pages do: Framer 74.1, Webflow 84.8, Adobe Express 29.1 and Canva 46.2 percent; FormWeb is unchanged at 81.0.

## 0.3.3 · 2026-10-11

Phase 4 of 9: a left minirail and collapsible panels, as in formvis.

- New minirail on the far left: Pages and layers, Insert, Design system, CMS, Localization, Website studio, SEO and accessibility, Publish and Agents, with Settings at the bottom. The chevron at the top shows or hides labels.
- Both side panels collapse to a slim icon strip (chevron in the panel header, Window menu, Ctrl+[ and Ctrl+]); a strip icon reopens the panel on that tab.
- Inspector sections collapse from their titles.
- Workspace presets (Design, Content, Build, Focus) in the title bar and Window menu remember their own panel layout across reloads; Window > Reset this workspace restores the default.

## 0.3.2 · 2026-10-11

Phase 3 of 9 plus a repository cleanup: FormWeb's tree and title bar now match formvis and formlit.

- New family title bar: brand mark, File, Edit, Insert, Page, Arrange, CMS, View, Window and Help menus with keyboard navigation, then undo, redo, settings, theme and command search (Ctrl/Cmd+K).
- Every menu action has a stable command id; agents can list and run them through `window.formweb` in the editor window, and the agent quick start documents them.
- Planning, research, audit, verification and observation files moved to the planning sidecar. `docs/` now holds only user guides and the current comparison, and HASHOUT logs stay only in `frontend/` and `backend/`, as in the sibling apps.

## 0.3.1 · 2026-10-11

Phase 2 of 9: FormWeb now uses the form family's theme system, and scrollbars are hidden everywhere in the editor.

- The editor uses the family token set and the same fifteen appearance profiles as formvis and formlit (Settings > Editor theme), applied before first paint, with Inter and JetBrains Mono bundled.
- The window stays hidden until the first render is in place, so a hard reload shows no theme, font or layout flash.
- Every scrollbar in the editor is hidden while scrolling still works, including inside the canvas.
- New Page inspector toggle, Whole site > Hide scrollbars on the published site, for owners who want the same on their own site. Agents set it with `site.update` and `settings.hideScrollbars`.
- New `./formweb comparisons status|embed` release command (with `--check` and `--json`) puts the release comparison into the FormAI matrix; the matrix now carries the four-vendor v0.3.0 page.

## 0.3.0 · 2026-10-11

First release of the v0.3.x sprint (phase 1 of 9). The family comparison now measures FormWeb against Framer, Webflow, Adobe Express and Canva.

- Added Adobe Express and Canva lanes, tiles, table columns and CSV columns to docs/comparisons/FormWeb-Parity_v0.3.0.html, backed by official pages fetched on 2026-10-11.
- Added 14 requirements (FW-066 to FW-079) drawn from documented Express and Canva web features; they are FormWeb integration targets, several sourced from formvis and formlit, and are graded none until built.
- The original 65 rows, their Framer and Webflow evidence and FormWeb acceptance are unchanged; FormWeb reads 64 of 79 weighted.


## 0.2.1 · 2026-10-11

Restored the supplied Form family comparison style in both HTML deliverables: grouped color-coded capability lanes, the 65-row evidence table, warm light/dark themes and individual FormWeb, Framer and Webflow percentage tiles. Retained the original catalog, sibling comparisons and v0.2.0 acceptance; competitor documentation percentages are explicitly separate evidence measures.

- Fixed consolidated theme inheritance and added a stable parent theme control.
- Fixed capability links that navigated the embedded frame, and synchronized its height before scrolling from an empty filter.
- Bounded malformed provider URL errors and durably marked failed translation reviews instead of leaving them loading.
- Added comparison acceptance to the validated 14-file harness and mirrored reference.
- Corrected the stale root VERSION marker and aligned Rust, backend, frontend, MCP and harness versions at 0.2.1.

Locked builds and actual provider/SDK operations passed. All 12 security-enabled throttled Chromium comparison checks passed with zero page errors. Downloaded font glyphs, live hosting/domain/TLS/CDN, completed payments, platform launchers and automatic skill activation remain unverified. See docs/RELEASE_v0.2.1.md and the matching planning sidecar for observations and limits.

## 0.2.0 · 2026-10-10

Added consuming advanced workflows to the existing Rust, TypeScript/Vite and FastAPI architecture. The immutable 65-target audit now records 63 full and two partial requirements. Real managed hosting/domain/TLS and payment/shipping/tax outcomes remain operationally unverified.

- Added typed design systems, custom responsive layouts, component props/variants/slots/reset/detach and reviewed immutable library pins.
- Added CMS detail routes, typed filters and relations, selected bindings, pagination/empty states, exact CSV portability and localized content/media/routes.
- Added isolated compiled Preview, typed code-component builds, states/timelines/overlays, real constrained form submission and explicit tracking.
- Added durable native history/assets, project/branch checkpoints, conflict review, attributed roles/comments/presence, scoped deletion and frozen release promotion/rollback.
- Added typed redirect statuses and manifest-derived localized Preview/publication entries; private assets follow their owning page while public assets remain usable.
- Added durable signed delivery/retention and configured deployment, domain, translation, fetch and commerce adapters, plus independent visitor membership and consented experiment metrics.
- Expanded actual official-SDK MCP to 61 tools and 13 resources; the validated 14-file harness retains six roles with advanced references.

Locked release builds and consuming Linux API/SDK/security-enabled throttled Chromium observations passed. Final source hashes, diagnostics, independent acceptance plans and matching archives are recorded in the planning sidecar. Earlier audits and Git history are retained.

## 0.1.0 · 2026-10-10

Initial FormWeb release, researched against Framer and Webflow and structured from the read-only FormDesign v0.19.0 and FormPath v0.23.0 references.

- Added an authoritative four-crate Rust engine with 17 validated commands, revisions, atomic batches, session history, components, CMS, locales, audit and static compilation.
- Added the TypeScript/Vite editor with persistent keyed DOM, responsive authoring, content controls, raster intake and project/output workflows.
- Added FastAPI persistence, editable .fweb files with embedded owned media, immutable local publications and frozen-schema form collection.
- Added actual official-SDK MCP HTTP tools/resources and a stdio proxy operating the same engine, with access gating and conflict checks.
- Added the validated FormWeb harness, portable mirror, launchers, Windows twins, manuals, wiki and preserved dependency notices.
- Added the 65-target researched parity audit and comparison HTML. Strict coverage is 24.5/65: 11 full, 27 partial, 27 absent. Advanced infrastructure and workflow gaps remain explicit.

Locked Rust release compilation, TypeScript/Vite compilation and manual API/MCP/editor checks passed on Linux. Windows/macOS launchers, hosted CI, managed hosting, external providers and automatic skill activation were not executed.
