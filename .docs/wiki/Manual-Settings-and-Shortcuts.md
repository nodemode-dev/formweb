# Settings, shortcuts and the desktop app

Preferences, themes, languages, every keyboard shortcut, and what is different in the desktop app.

## Preferences

**Edit > Settings...** (Ctrl+, or Cmd+,), or **Preferences** at the foot of Home, opens Preferences. Its pages:

| Page | Groups and settings |
| --- | --- |
| General | Startup: Show the Home screen at launch, and on a Linux AppImage, Add to the applications menu (AppImage). Where exports are saved: in the desktop app, The Downloads folder, A folder you choose or Ask each time. Reset: **Reset All Preferences...** |
| Interface | Theme: Editor theme (26 themes, FORM-DARK by default). Window (Linux desktop app only): hand the titlebar back to the desktop. Interface size: presets of 75, 90, 100, 110, 125 and 150%, and Custom size (50 to 200%). Language: Editor language. Design fields: Show in Design fields (Controls or CSS text) and trying choices before keeping them |
| Plugins | Timeline (anime.js): check for, install, update or remove the optional plugin (see [[Manual-Timeline]]). AI providers (see [[Manual-Agents-and-AI]]). Server access: Server access token, for a server started with `FORMWEB_AUTH_TOKEN`; it is kept only for this browser tab |
| About | The version, and Licences and notices |

**Save & reconnect** keeps the changes. Reset All Preferences forgets this computer's editor choices (for example folded lists, audit markers and the export folder) but never changes a site.

**View > Light theme** switches between light and dark quickly. **View > Zoom In** (Ctrl+=), **Zoom Out** (Ctrl+-) and **Actual Size** (Ctrl+0) change the interface size.

## Languages

The editor speaks 26 languages (Editor language in Preferences > Interface). Command search finds commands by their name in your language or in English. The site's own languages are separate: see CMS > Localization... in [[Manual-CMS-Library-and-Components]]. Developers: [[Languages]].

## Keyboard shortcuts

Ctrl is Cmd on a Mac and Alt is Option.

| Command | Keys | Command | Keys |
| --- | --- | --- | --- |
| Home | Ctrl+Alt+H | Save | Ctrl+S |
| Undo | Ctrl+Z | Redo | Ctrl+Shift+Z |
| Copy element | Ctrl+C | Cut element | Ctrl+X |
| Paste element | Ctrl+V | Duplicate element | Ctrl+D or Ctrl+Shift+D |
| Delete element | Delete, Backspace | Settings... | Ctrl+, |
| Quick insert | Ctrl+Shift+L | Frame... (board page) | F |
| Preview as published | Ctrl+Shift+P | Play prototype | Ctrl+Alt+Enter |
| Show layout outlines | Ctrl+Alt+G | Search commands | Ctrl+K |
| Search properties | Ctrl+Alt+F | Variables... | Ctrl+Alt+K |
| Assets | Ctrl+Alt+A | Inspect | Ctrl+Alt+I |
| Left panel | Ctrl+[ | Right panel | Ctrl+] |
| Terminal | Ctrl+\` | Toggle agent dock | Ctrl+J |
| Claude Code | Ctrl+Shift+J | Chat with Claude | Ctrl+Alt+J |
| Timeline | Ctrl+Alt+L | Zoom In | Ctrl+= or Ctrl+Shift+= |
| Zoom Out | Ctrl+- | Actual Size | Ctrl+0 |

In lists and menus: F2 renames, Alt+Up and Alt+Down move a row, Shift+Up and Shift+Down extend the selection, the Menu key or Shift+F10 opens the right-click menu, and Escape cancels a drag or closes a dialog. The vector shortcuts are in [[Manual-Vector-and-Boards]] and the Timeline's own keys in [[Manual-Timeline]]. Shortcuts do nothing while you type in a field, except Ctrl ones that are marked global.

## The desktop app

The desktop app (macOS, Windows, Linux) is the same editor in its own window, with the engine inside it. It differs from the browser in these ways:

- Exports go to your Downloads folder by default, with **Show in folder**, and follow Where exports are saved.
- On Linux and Windows FormWeb draws its own titlebar with its icon, menus, the site's name and the window buttons. On macOS the menus are in the system menu bar.
- Only one FormWeb runs per login; a `.fweb` or `.fpub` you double-click opens in it.
- A Linux AppImage adds itself to the applications menu the first time; a notice offers Remove.
- Links to other websites open in your system browser.

The browser version (run from source) is the same editor at http://localhost:5240; see [[Getting-Started]].

## Related

[[User-Manual]] · [[Manual-Menus]] · [[Manual-Android]] · [[Troubleshooting]] · [Guide: keyboard shortcuts](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/11-keyboard-shortcuts.md)
