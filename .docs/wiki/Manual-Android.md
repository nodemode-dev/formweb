# Manual: FormWeb on Android

FormWeb for Android is the same editor and engine as the desktop app, on Android 14 or later with a 64-bit ARM processor (arm64). It is new in v0.45.0 and is still in testing: it is built and signed by the release pipeline, but it had not been run on a physical device when this page was written. For how it is built, see [[Android]].

## Install

Download `formweb-<version>-android-arm64.apk` from the `vX.Y.Z` release and open it on the device. Android asks you to allow installs from the app you opened it with. If an older FormWeb was signed with a different key, remove it first.

## Layout on phones and tablets

FormWeb reads the size of the screen and lays itself out to fit:

| Device | Layout |
| --- | --- |
| A wide window (1024 dp or more) with a mouse or touchpad | The desktop layout |
| A tablet (600 dp or more) | Touch-sized controls |
| A phone | One column, with the side panels opening over the canvas |

The full menu row is there on every one, and scrolls when it is narrow.

## Touch

- Tap to select. A swipe scrolls the list or the canvas.
- To drag a page, layer or element, hold it still for about a third of a second until it lifts, then move without lifting. A second finger cancels the drag.
- A long press you release without moving opens the right-click menu.
- To select several without Ctrl or Shift, use **Edit > Select several**, or the two ticked boxes in the PAGES and LAYERS headings, then **Done**.
- A pen works like a mouse.

## Opening files

`.fweb` projects and `.fpub` packages open in FormWeb from a file manager or from another app's Share. FormWeb loads them as File > Import .fweb or .fpub file... does. File > Import .fweb or .fpub file... and the other File > Import commands also work from inside the app.

## Saving files

Every save on Android goes through the system's save screen (Android's ACTION_CREATE_DOCUMENT): Export static site, Download .fweb project, QR codes, Export selection as SVG and other downloads ask you where to save the file and under which name. The status line says "Saved" with the name, or "Nothing was saved." if you cancel. Projects saved with File > Save stay in FormWeb's own storage on the device.

## Agents on Android

The agent dock has three tabs on Android:

| Tab | What it does |
| --- | --- |
| Termux agents | Starts Claude Code, Codex, OpenCode or Grok Build in Termux, with FormWeb's tools. It lists only what Termux has, or the two setup steps: allow FormWeb the "Run commands in Termux environment" permission, and set `allow-external-apps=true` in Termux |
| AI providers | Chooses the AI provider for the AI writer and Generate pages |
| Ollama | Finds an Ollama server by its address, says whether it answers, lists its models and makes one the provider |

Provider keys are kept in an encrypted file wrapped by an Android Keystore key.

## What stays on the desktop

The app says so when you reach these:

- Terminal tabs, and the Claude Code, Chat, Codex, Cursor, Antigravity and Ollama terminal tabs of the desktop dock.
- Building code components (needs Node.js and TypeScript).
- `.fig` files compressed with Zstandard.

## Related

[[User-Manual]] · [[Android]] · [[Manual-Agents-and-AI]]
