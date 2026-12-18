# Manual: Vector art, design boards and prototypes

FormWeb has vector drawing tools for icons and illustrations, and design board pages for laying out screens side by side and playing them as a prototype. Shortcut tables: `docs/guide/11-keyboard-shortcuts.md`.

## Vector tools

The Vector menu holds the drawing tools. Each has a one-key shortcut that works while you are not typing in a field:

| Tool | Key | Tool | Key |
| --- | --- | --- | --- |
| Selection | V | Direct Selection | A |
| Pen | P | Paintbrush | B |
| Pencil | N | Blob Brush | Shift+B |
| Add Anchor Point | + | Delete Anchor Point | - |
| Anchor Point | Shift+C | Scissors | C |
| Rectangle | M | Ellipse | L |
| Line Segment | \ | Knife | K |
| Eraser | Shift+E | Shape Crafter | Shift+M |
| Width | Shift+W | Gradient | G |
| Free Transform | E | Lasso | Q |
| Magic Wand | Y | Eyedropper | I |
| Artboard | Shift+O | Leave vector editing | Escape |

**Vector panel** (also on the bottom toolbar) opens the vector panel.

## Path and object commands

The Vector menu also has, among others: Round corners (Shift+R) and the corner types (Round, Inverted round, Chamfer), Join end anchors, Average anchors, Add anchor points, Remove anchor points, Simplify path, Offset path, Outline stroke (Ctrl+Shift+O), Reverse path direction, Make compound path (Ctrl+8) and Release compound path, Group (Ctrl+G) and Ungroup (Ctrl+Shift+G), Make clipping mask (Ctrl+7), Make opacity mask (Ctrl+Alt+M), Blend selected paths (Ctrl+Alt+B), Make Fill Regions, Repeat radial, Define symbol, Make pattern..., Area type... and threaded text, the stroke alignment commands, Distribute horizontal spacing and Distribute vertical spacing, and Smart guides and snapping (Ctrl+Shift+;). On a Mac, Ctrl is Cmd and Alt is Option.

**Edit > Recolor artwork...** recolors the selected artwork. **Window > Graphic styles** and **Window > Artboards** open their panels.

## Vector files

- **Vector > Import SVG...** brings an SVG in as editable vector art.
- **Vector > Trace Image** (Ctrl+Alt+Shift+T) traces a picture into paths.
- **Vector > Export for Screens...** (Ctrl+Alt+E) and **Export selection as SVG** save artwork. Where the file goes follows Preferences > General > Where exports are saved; on Android you choose where to save it.

## Rulers, guides and the grid

The View menu has Show Rulers (Ctrl+R), Hide Guides (Ctrl+;), Lock Guides (Ctrl+Alt+;), Make Guides (Ctrl+5), Release Guides (Ctrl+Alt+5), Show Grid (Ctrl+'), Snap to Grid (Ctrl+Shift+') and Outline (Ctrl+Y) for vector work.

## Design board pages

A design board page is a free canvas for screens and mockups, not a web page. It is marked not to be indexed by search engines.

1. **Page > New design board page** adds one with a Desktop frame.
2. **Insert > Frame...** (F) opens the Add to the board dialog: a frame, rectangle, ellipse or image, with a size preset (Desktop, Laptop, Tablet, Phone, Square, Presentation) or a typed size. Press **Add**; it lands to the right of the other boards.
3. Every element directly on the page is a board, with its name above it.

A `.fig` design file (File > Import .fig file...) also comes in as design board pages.

## Prototypes

1. On a design board page, select an element and open the **Motion** tab.
2. In the **Prototype** section add an interaction: a trigger (On click, On hover, After delay), an action (Go to board, Open as overlay, Close overlay, Back, or Change to for a variant), the board it goes to, and a transition (Instant, Dissolve, four slides, two pushes) with its duration. An element can have up to ten.
3. Mark the **Starting board**.
4. **View > Play prototype** (Ctrl+Alt+Enter, Cmd+Option+Enter) plays the page over the editor. Restart goes back to the start; Escape leaves Play.

Known gaps: flows run in Play only, not in the exported site; Play shows the boards of the open page only; the canvas draws no arrows between boards.

## Related

[[User-Manual]] · [[Manual-Design-and-Inspector]] · [[Manual-Settings-and-Shortcuts]]
