# Working on the canvas

The canvas is the page itself. You can do most layer work right on it: select, move, wrap and restyle.

## Follow along

The examples use **Coldmere Plumbing** (**Help > Demos > Coldmere Plumbing**), on its Home page.

## Select

- Click an element to select it. It gets an orange outline, its layer is highlighted in the Layers list, and the bar above the canvas shows its path, for example Home / Page / Hm main / Hm hero / Hm hero in / Hm hero copy / Hm h1.
- Click a step of that path to select a parent.
- Ctrl+click (Cmd+click on a Mac) or Shift+click adds an element to the selection or takes it out. On a Mac, Ctrl+click is a right-click and opens the canvas menu, so use Cmd or Shift there.
- Double-click text to edit it in place. Click outside it to keep the change.
- Code sections do not run on the canvas, so each is drawn as a plain block that reads Code section, Component or Page script. A Page script, a script with no HTML, has no box of its own, so click its block to select it (see [A page script](09-importing.md#a-page-script)).

## The right-click menu

Right-click an element for its menu. The element is selected first.

![The right-click menu of the big heading on Coldmere's home page: Edit text; Copy, Cut, Paste, Duplicate, Delete with their keys; Rename, Select parent; Move up, Move down, Wrap in container, Add element here... (Ctrl+Shift+L); Text style, Background, Spacing, Size; Copy styles, and Paste styles greyed out](images/canvas-context-menu.webp)

- **Edit text** does the same as a double click.
- **Select parent** selects the element that holds this one.
- **Add element here...** opens Quick insert. The new element goes inside this one if it is a container, otherwise at the end of its parent.
- **Text style**, **Background**, **Spacing** and **Size** open the right panel on the matching field. A link also offers **Link**, and a picture **Image source and alt text**.
- Items that cannot be used are greyed out. Paste styles stays grey until you have copied styles.

Right-click an empty part of the page, where no element is under the pointer, for **Paste**, **Add element here...**, **Page settings** and **Page background**.

While you are editing text, right-click shows your browser's own menu, so spelling suggestions still work.

## Drag to move

You can move an element by dragging it on the canvas. Over a selected element the pointer becomes the move cursor, and the first time you select an element on the canvas the status line says "Tip: drag a selected element to move it; on a touch screen, hold it first. It snaps to the places the layout allows."

1. Click the element to select it. In Coldmere, click the paragraph under the big heading (Boiler servicing, repairs...).
2. Press on it and drag. A label follows the pointer with the element's name and, under it, where it will land in words: **Before Hm h1**, **Inside Hd nav, at the end**, or **Inside** a container that is still empty. The element is dimmed in place.
3. While you drag, the layout grid shows the places it can go:
   - every container that can take the element gets a faint dashed outline;
   - inside the container under the pointer, a thin line marks each place: before its first element, between each two, and after its last;
   - the orange line is the place the element snaps to. It is always the place nearest the pointer, so anywhere inside a container that can take the element one place is offered;
   - over a container that sits next to the element you drag, such as another card in the same row, the first and last quarter of it (along the row or column) place the element before or after that container, and only its middle puts the element inside it;
   - a darker line through the neighbours shows the edge the element will line up with when that container lines its elements up on it (left, centre or right in a column; top, middle or bottom in a row), and a small measure such as **14 px** shows the gap or margin the layout will put between them.
4. Release to drop it there, or press Escape to cancel. The status line then says "Drag cancelled. Nothing moved." and everything the drag drew is gone. Any other key you press during the drag, such as a shortcut, cancels it the same way before it does its own work.

![Dragging the paragraph Hm lead in Coldmere's hero column: the label reads Hm lead, Before Hm h1; the orange line sits above the big heading, thin lines mark the other places in the column, a 14 px measure shows the margin under the small line of capitals above it, and faint dashed outlines mark every container that could take the paragraph](images/canvas-drag-column.webp)

In a row the places run from left to right, so the lines stand upright, and the guides run along the top and bottom edges the elements share:

![Dragging the menu link Services to the end of the header menu: the label reads Inside Hd nav, at the end; an upright orange line sits after Contact and thin upright lines mark the places before About and between About and Contact](images/canvas-drag-row.webp)

In a CSS grid the grid's own columns and rows are drawn as tinted cells, from the grid's real column and row sizes and gaps. The places follow the grid's order, row by row; where a row ends, the place is drawn both after its last cell and before the first cell of the next row.

![Dragging the first service card in Coldmere's three-column grid: the six grid cells are tinted, the label reads Before Sv bathrooms, the orange line stands in the gap before the Bathrooms card, and two 28 px measures show the grid gap on each side](images/canvas-drag-grid.webp)

A move is one undo step. Drag near the top or bottom edge of the canvas to scroll. With several elements selected, dragging one of them moves them all, and the label says how many ("2 elements").

### Snap and grid in a page layout

FormWeb lays a page out the way a browser does: each element sits in the flow of its container, one after another in a column, side by side in a row, or in the cells of a CSS grid. That flow is what elements snap to, and the layout grid above is a picture of it. A drop always lands in one of those places, never at a loose x and y position: no offsets are written, nothing ends up overlapping, and nothing flies around. There is no free pixel positioning and no pixel grid to snap to, because a position in pixels would only be right at one screen width, while a place in the flow stays right at every width. The guides and measures only show what the layout will do; they never change a style. The dots around the page are only the stage behind it.

To put elements side by side or in columns, select their container and choose **Flex** with **Direction** Row, or **Grid**, in the Layout section of the Design tab; then drag to change their order.

### See the structure without dragging

**View > Show layout outlines** (Ctrl+Alt+G, or Cmd+Option+G on a Mac) outlines the container of the selected element and every container around it, up to the page, and draws the cells of any CSS grid among them, so you can see the structure before you drag. It is off at first, stays as you left it in this browser, is never saved with the site or exported, and is not shown in Preview.

### Hover outlines

Rest the mouse on a row in the Layers list and its element gets a light orange outline on the canvas, thinner and paler than the selection outline. Rest it on an element on the canvas and the element gets the same outline, and its row in the Layers list is tinted. Nothing scrolls and nothing is selected; move the mouse away and the outline goes. The selected element and the page itself never get a hover outline.

Hover outlines do not show while you drag, edit text, have a menu or Quick insert open, try a choice in the right panel (see [Try a choice before keeping it](04-right-panel.md#try-a-choice-before-keeping-it)), or are in Preview, and a touch or a pen never draws them. **View > Show hover outlines** turns them off, and on again. They are on at first, stay as you left them in this browser and are never saved with the site.

### On a touch screen or with a pen

- **Drag with a finger:** hold the element still for about a third of a second until it lifts (its outline grows wider; an element that was not selected is selected first), then move it without lifting your finger. The label, the layout grid and the orange line work as with a mouse, at any zoom and scroll position.
- A quick swipe still scrolls the canvas, and a tap still selects.
- Lifting your finger outside the canvas, or putting a second finger down, cancels the drag. Nothing moves.
- **Right-click menu:** hold an element still and let go without moving.
- **Select several:** turn on the button with two ticked boxes in the LAYERS heading (or **Edit > Select several**). Each tap on the canvas then adds an element to the selection or takes it out. Tap **Done**, or press Escape, to finish.
- **A pen** drags like a mouse: press and move. Holding the pen's side button never starts a drag.

## Wrap in a container

Sometimes you want to group elements so you can style or move them together.

1. Right-click the paragraph (Hm lead).
2. Choose **Wrap in container**.

The paragraph is now inside a new, empty div called **Container**, which is selected. The status line says "Wrapped in a container. The operation is one undo step."

![The Layers list after Wrap in container: a new Container row under Hm h1, with Hm lead indented inside it](images/canvas-wrap-result.webp)

Drag other elements into the container, or give it a background and padding in the right panel.

## Design board pages

A design board page is a free canvas for laying out screens side by side, as in a design tool, instead of a web page that flows from top to bottom. Choose **Page > New design board page**: FormWeb adds a page called Design board with one Desktop frame and opens it. The page is marked not to be indexed by search engines.

- Every element directly on the page is a **board**: a frame, a rectangle, an ellipse or an image. Its name is shown above it.
- **Insert > Frame...** (`F`) opens **Add to the board**: pick the kind, a size (Desktop 1440 × 1024, Laptop, Tablet, Phone, Square, Presentation, or type a width and height), a name, and for an image the image file. The new board is placed to the right of the others.
- Drag a board, or its name, to move it anywhere. Double-click the name to rename it; Enter keeps the name and Escape puts the old one back. Every move and rename is one undo step.
- The canvas grows as boards move outward, so there is always room around them.
- Inside a board, build as on any page: add elements, sections and components, and arrange them with the usual layout tools.
- With a board, or any element placed by position, selected, the **Frame** section at the top of the Design tab has its X, Y, W and H, rotation, corner radius, opacity, fill, stroke and stroke weight, **Clip content**, and **Frame size** to resize it to a preset.

A board's size is just its size: it has nothing to do with breakpoints, and the canvas never switches breakpoints because of a board.

### Prototype flows and Play

On a design board page, any element can lead somewhere when it is clicked, hovered or shown, so a set of boards plays like the app it designs.

- Select the element (a button inside a board, or a board itself), open the **Motion** tab and find **Prototype**. **Add interaction** adds one row: **Trigger** (On click, On hover, After delay with its delay in milliseconds), **Action** (Go to board, Open as overlay, Close overlay, Back), **Board** for the first two, **Transition** (Instant, Dissolve, the four slides, the two pushes) and its **Duration**. An element can have up to ten. The trash at the end of a row removes it.
- With a board selected, **Starting board** marks the board Play opens with; without one, Play opens with the first board.
- **View > Play prototype** (`Ctrl+Alt+Enter`, `Cmd+Option+Enter` on a Mac), or **Play prototype** in the section, plays the page in a window over the editor, each board fitted to the window. **Restart** goes back to the starting board, a click outside an overlay closes it, and Escape or the close button leaves Play.
- With reduced motion turned on in the system, every transition is instant.

Play shows the boards as the canvas draws them; nothing about flows changes the exported site. Removing a board removes the interactions that lead to it.

## Copy and paste styles

Copy styles takes the look of one element and gives it to another.

1. Right-click the big heading (Warm rooms, working taps, no fuss.) and choose **Copy styles**. The status line says "Copied 7 styles from Hm h1 (Desktop)."
2. Scroll down and right-click the heading Heating and plumbing, start to finish.
3. Choose **Paste styles**. It now has the big heading's size and spacing. The status line says "Pasted the styles of Hm h1 (Desktop). The operation is one undo step."

Paste styles replaces all of that element's styles for the breakpoint you are editing; styles the copied element does not have are removed. Styles are copied for the breakpoint picked at the top (Desktop here). Copy styles remembers the styles in this window only.

Undo puts the second heading back.

## Next

[The right panel](04-right-panel.md) covers every setting for the selected element, and how to change it for one screen size only.
