# Timeline (anime.js)

The Timeline is a panel under the canvas for animating a page over time, frame by frame. Each page has one main timeline; a group or a component can hold its own nested timeline that plays inside it as one row, like a movie clip. Exported pages play timelines with anime.js. FormWeb's other motion (reveals, scenes, loops, counters and the rest in the Motion tab) is unchanged and needs no plugin.

## The plugin

anime.js is an optional plugin. It is not part of FormWeb's source, its installers or your project files.

1. Open **Window > Timeline** (Ctrl+Alt+L, Cmd+Option+L on macOS) or **Settings > Plugins > Timeline (anime.js)**.
2. Press **Check latest version**. FormWeb asks the npm registry for the latest anime.js and shows its version and its sha512 hash.
3. Press **Install anime.js x.y.z**. FormWeb downloads exactly that version, checks it against the sha512 hash the registry publishes, refuses it if the hash differs, and keeps it in its data folder.

Nothing updates by itself. **Check for update** shows a newer version and its hash; the installed copy is replaced only when you press **Update**. **Remove** deletes the plugin. While it is installed, Settings > About lists its MIT licence under Third-party notices.

Without the plugin, FormWeb works as before. A project that already has timelines opens normally and offers to install the plugin; its timelines are kept as they are. Exports leave the timelines out and say so.

## The panel

| Part | What it does |
| --- | --- |
| Path | The timeline you are in. Click **Main** to leave a nested timeline, or press Esc. |
| Transport | Go to the first frame, Play or Pause (Space), and the playhead frame. Arrows step one frame, Shift+arrows ten, Home and End jump to the ends. |
| FPS and Length | Frames per second (1 to 120) and the length in frames. |
| Loop, Yoyo | Loop plays the play range again and again; Yoyo plays it forward then back. |
| Plays | On load, On scroll, In view, On click or On hover, with the element that starts it. On scroll scrubs the timeline with the page: Start % is where the element's top meets the window (0 is the top, 100 the bottom) for the first frame, End % where its bottom meets the window for the last frame. |
| Ease and Value | Shown when keys are selected: the ease into those keys, its settings, and the value of a single key. |
| Buttons | Add a key (K), add the selected element as a row, add a label, nest a timeline in the selected group or component, delete this timeline, the plugin card, close. |

Each element has a row with its name and a **+** list of properties; each property has its own row of keys. The properties are Move X and Y, Rotate, Scale, Scale X and Y, Skew X and Y, Opacity, Width, Height, Top, Left, Color, Background, Border color, Radius, Letter spacing, Filter and Shadow. Between two keys a bar shows the tween; a darker bar has an ease, a dashed bar steps and a green bar is a spring.

## Keys

- Click a key to select it and move the playhead there. Shift adds keys to the selection, Ctrl (Cmd) adds or removes one, and a drag on empty frames draws a lasso. Click a diamond on an element's row to select all its keys on that frame.
- Drag selected keys to move them together; hold Alt as you start to stretch them from the first or last key. Each drag is one undo step.
- Ctrl+C copies the selected keys, Ctrl+V pastes them at the playhead (onto the selected element when they came from one element). Delete removes them. Ctrl+Z undoes.
- Eases are anime.js eases: linear, in, out, inOut and outIn of Quad, Cubic, Quart, Sine, Expo, Circ, Back, Elastic and Bounce, steps(n), cubicBezier(x1, y1, x2, y2) and spring(stiffness, damping). A spring keeps the tween's length.

Moving the playhead shows that frame on the canvas without changing the design; closing the panel puts the canvas back.

## Labels and play range

**Add a label** names the playhead frame; labels sit on the ruler, a click jumps to one and right-click removes it. Alt+drag on the ruler sets a play range (the shaded band) that Play, Loop and Yoyo use; double-click the ruler to clear it.

## Nested timelines

Select a group or a component inside the page and press the nest button: it gets a timeline of its own, starting at the playhead. It shows in its parent as one bar; drag the bar to change where it starts, and double-click it (or its row's arrow) to open it. Inside, the rows are the group's own elements, with their own length, FPS, Loop and Yoyo. A looping nested timeline repeats for as long as its parent plays.

## Export

A page with a timeline gets `assets/vendor/anime-<version>.umd.min.js`, the exact installed version with its MIT licence as the first comment, and `assets/timelines.js`, which builds the timelines from the page's data. Pages without a timeline get neither. The animated elements stay hidden until the first frame is drawn (at most four seconds), so the page never shows them in their final place first. With reduced motion asked for, the page shows the last frame (the first for click and hover timelines) and plays nothing.

## For agents

`edit_timelines` and `apply_commands` take ten commands: `timeline.create`, `timeline.update`, `timeline.delete`, `timeline.track.add`, `timeline.track.remove`, `timeline.key.set`, `timeline.key.remove`, `timeline.keys.move`, `timeline.label.set` and `timeline.label.remove`. Agents cannot install the plugin.

## Related

[[User-Manual]] · [[Manual-Design-and-Inspector]] · [[Engine]] · [Agent quick start](https://github.com/nodemode-dev/formweb/blob/main/docs/AGENT_QUICKSTART.md) · [Command parameters](https://github.com/nodemode-dev/formweb/blob/main/docs/ADVANCED_SCHEMA.md)
