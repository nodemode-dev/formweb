# Vector art, design boards and prototypes

FormWeb has vector drawing tools for icons and illustrations, and design board pages for laying out screens side by side and playing them as a prototype.

## Vector tools

The Vector menu holds the drawing tools. Most have a one-key shortcut that works while you are not typing in a field:

| Tool | Key | Tool | Key |
| --- | --- | --- | --- |
| Selection | V | Direct Selection | A |
| Pen | P | Paintbrush | B |
| Pencil | N | Blob Brush | Shift+B |
| Add Anchor Point | + | Delete Anchor Point | - |
| Anchor Point | Shift+C | Scissors | C |
| Rectangle | M | Ellipse | L |
| Line Segment | \\ | Knife | K |
| Eraser | Shift+E | Shape Crafter | Shift+M |
| Width | Shift+W | Gradient | G |
| Free Transform | E | Lasso | Q |
| Magic Wand | Y | Eyedropper | I |
| Artboard | Shift+O | Leave vector editing | Escape |

Curvature, Polygon, Star, Arc, Spiral, Rectangular Grid, Polar Grid, Pin Warp, Reshape and Fill Regions Bucket have no key; pick them in the Vector menu or the vector tool palette. **Vector panel** (also on the bottom toolbar) opens the panel with the settings of the selected shape: Stroke, Corners, Shapes, Pathfinder, Path, Group, clip and mask, Align and distribute, Transform, Blend and repeat, Symbols, Brushes, Type on a path, Trace Image and more.

What the less obvious tools do:

| Tool | How it works |
| --- | --- |
| Pencil | Drag to draw a freehand path, smoothed by the Fidelity setting. Start on an end of the selected open path to continue it; hold Alt as you release to close it |
| Blob Brush | Drag to paint a filled shape the width of the brush. A stroke that overlaps shapes of the same fill color joins them. **[** and **]** change the size; double-click the canvas for its options |
| Width | Drag a point on a path's stroke to make it wider or thinner there. Alt+drag changes one side; double-click a point to type its widths |
| Free Transform | Scale and rotate, Shear, Perspective and Free Distort, picked in the strip that appears |
| Rectangular Grid, Polar Grid | Drag a box to draw the grid; double-click the canvas to set how many dividers it has |
| Lasso | Drag a loop to select the shapes, or anchors in Direct Selection, inside it. Shift adds, Alt removes |
| Magic Wand | Click a shape to select every shape in the drawing with a similar fill, stroke, weight or opacity |
| Eyedropper | Click a shape to copy its fill, stroke, weight, opacity and dashes onto the selected shapes |
| Pin Warp | Three pins are placed for you. Click to add a pin, drag one to bend the paths while the others hold still, Alt+click to remove one |
| Reshape | Drag a selected anchor, and the other selected anchors follow in proportion. With none selected, drag a path to add an anchor and pull it |
| Fill Regions Bucket | With overlapping paths selected, click an area between them to fill it. Shift+click paints a stroke |
| Artboard | Drag on empty canvas to draw an artboard, or drag its handles to resize it. Shift keeps its proportions, Alt resizes from the center |

## Path and object commands

All of these are in the Vector menu. On a Mac, Ctrl is Cmd and Alt is Option.

| To do this | Commands |
| --- | --- |
| Round or cut corners | Round corners (Shift+R), the corner types Round, Inverted round and Chamfer, Cycle corner type, Expand corners |
| Combine shapes | Pathfinder: Unite, Minus Front, Intersect, Exclude, Divide, Trim, Merge, Crop, Minus Back and Outline. In the Vector panel, Alt+click Unite, Minus Front, Intersect or Exclude to keep the shapes editable |
| Work on anchors | Join end anchors (Ctrl+Alt+Shift+J), Average anchors (Ctrl+Alt+Shift+A), Join and average end anchors (Ctrl+Alt+Shift+K), Add anchor points, Remove anchor points |
| Change a path | Simplify path, Offset path, Outline stroke (Ctrl+Shift+O), Reverse path direction, Tweak..., Divide objects below, Split into grid..., Clean up... |
| Group, compound and mask | Group (Ctrl+G), Ungroup (Ctrl+Shift+G), Exit isolation mode, Make compound path (Ctrl+8), Release compound path (Ctrl+Alt+8), Make clipping mask (Ctrl+7), Make opacity mask (Ctrl+Alt+M), Release clipping or opacity mask (Ctrl+Alt+7), Use as mask |
| Select alike | Select same fill color, stroke color, stroke weight, opacity, or fill and stroke; Select inverse |
| Repeat and blend | Transform again, Blend selected paths (Ctrl+Alt+B), Replace blend spine, Repeat radial, Expand blend or repeat, Release blend or repeat |
| Edit copies together | Start Global Edit finds every shape like the selected one and changes them all as you change it. Define symbol makes a reusable symbol, Break link to symbol frees one copy |
| Fill the areas between paths | Make Fill Regions, Expand Fill Regions, Release Fill Regions |
| Place text | Area type... flows text inside a closed shape, Edit area type..., Thread text runs the overflow on into the next shape, Release threaded text, Release selection from thread, Remove threading |
| Patterns, gradients and brushes | Make pattern..., Edit pattern..., Freeform gradient, Remove brush, Expand brush appearance |
| Place objects on a path | Attach objects to path: select the objects, then the path last |
| Align | Align left, right, top, bottom and to the horizontal or vertical centers; Distribute horizontal spacing, Distribute vertical spacing; Align stroke inside, to center or outside |
| Snap | Smart guides and snapping (Ctrl+Shift+;), Snap to pixel grid. Hold Ctrl while you draw or drag to turn all snapping off for that moment |

**Edit > Recolor artwork...** lists every color of the selected artwork and lets you pick new ones, make a harmony or reduce the number of colors, with a live preview. **Window > Graphic styles** saves the look of a shape under a name and applies it to others. **Window > Artboards** lists every drawing on every page as an artboard, to rename, duplicate, resize or fit to its artwork; **Vector > Rearrange All Artboards** lays out the ones on the open page in rows or columns.

## Vector files

- **Vector > Import SVG...** brings an SVG in as editable vector art. **File > Import SVG, image or font...** asks whether it comes in as vector or as an image.
- **Vector > Trace Image** (Ctrl+Alt+Shift+T) traces a picture into paths.
- **Vector > Export for Screens...** (Ctrl+Alt+E) saves the drawing, the selected shapes or every artboard on the page as PNG, JPG, WebP, SVG or PDF, at 0.5x to 4x. **Export selection as SVG** saves the selection. Where the file goes follows Preferences > General > Where exports are saved; on Android you choose where to save it.

## Rulers, guides and the grid

The View menu has Show Rulers (Ctrl+R), Hide Guides (Ctrl+;), Lock Guides (Ctrl+Alt+;), Make Guides (Ctrl+5), Release Guides (Ctrl+Alt+5), Clear Guides, Show Grid (Ctrl+'), Snap to Grid (Ctrl+Shift+'), Grid Preferences... and Outline (Ctrl+Y) for vector work. Guides are saved with the drawing and left out of exports. Outside vector editing, Ctrl+R reloads the page in a browser and Ctrl+Y is Redo.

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

[[User-Manual]] · [[Manual-Menus]] · [[Manual-Design-and-Inspector]] · [[Manual-Settings-and-Shortcuts]] · [Guide: keyboard shortcuts](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/11-keyboard-shortcuts.md)
