# Pages, layers and the canvas

How to add and arrange pages, work with the layer tree, select and move elements on the canvas, and what the Edit, Insert, Page and Arrange menus do.

## The PAGES list

- Click a page to open it. The page at the top is the home page and is marked Home.
- Double-click a page, or focus it and press F2, to rename it in place. Enter keeps the name, Escape keeps the old one.
- Drag a page to reorder it, or focus it and press Alt+Up or Alt+Down.
- Right-click a page (or focus it and press the Menu key or Shift+F10) for **Open**, **Preview**, **Rename**, **Duplicate**, **Set as home page**, **Move up**, **Move down**, **Add page...**, **Page background...**, **Page settings** and **Delete**.
- **Set as home page** moves the page to the top and gives it the `/` address, so the export's index file is that page. It refuses, and says why, for a CMS template page, a page with its own address in another language, or a password-protected page.
- A site always keeps at least one page.

Click the PAGES or LAYERS heading to fold or unfold the list.

## The LAYERS list

The layer tree shows everything on the open page. Click a row to select its element.

- A small arrow folds or unfolds a layer's children. With a row focused, Right unfolds, Left folds, Up and Down move between rows.
- Drag a layer to move it. An orange line shows where it lands: the upper third of a row puts it before, the lower third after, the middle of a container puts it inside.
- The right-click menu has Copy, Cut, Paste, Duplicate, Rename, Delete, Move up, Move down, Collapse all and Expand all.

## Selecting several

| Action | Mouse or keyboard |
| --- | --- |
| Add or remove one | Ctrl+click (Cmd+click on a Mac), or Shift+click on the canvas |
| Select a range of rows | Shift+click in a list, or Shift+Up and Shift+Down |
| Select siblings, then everything | Ctrl+A (Cmd+A) once, then again |
| Back to one | Escape |
| Without Ctrl or Shift | Turn on **Edit > Select several** (or the two ticked boxes in the PAGES and LAYERS headings), tap or click to add or remove, then **Done** |

Copy, Cut, Duplicate, Delete and Move act on the whole selection as one undo step. The inspector edits only the primary (last picked) element.

## The canvas

- Click to select. Double-click text to edit it in place.
- Press on a selected element and drag to move it. Elements land only in a place in the layout, never at a free pixel position: a label says where ("Before Hm h1", "Inside Hd nav, at the end"), and Escape cancels.
- While you drag, the canvas shows the layout grid it snaps to. **View > Show layout outlines** (Ctrl+Alt+G, Cmd+Option+G) shows the containers around the selection without dragging. **View > Show hover outlines** outlines what the mouse rests on.
- Right-click an element for **Edit text**, **Copy**, **Cut**, **Paste**, **Duplicate**, **Delete**, **Rename**, **Select parent**, **Move up**, **Move down**, **Wrap in container**, **Add element here...**, shortcuts into the right panel (**Text style**, **Background**, **Spacing**, **Size**, **Link**, **Image source and alt text**), **Copy styles** and **Paste styles**.
- To put elements side by side, give their container Flex with Direction Row, or Grid, in the Design tab's Layout section.

## The Edit menu

Undo (Ctrl+Z), Redo (Ctrl+Shift+Z), Copy element (Ctrl+C), Cut element (Ctrl+X), Paste element (Ctrl+V), Duplicate element (Ctrl+D), Delete element (Delete or Backspace), Edit text, Select parent, Rename element..., Copy styles, Paste styles, Select several, Convert to editable elements... (for a code section, such as an imported page whose script builds it), Superscript, subscript and baseline shift..., the image commands Remove background..., Edit in formvis and Update from formvis, Recolor artwork..., and Settings... (Ctrl+,). On a Mac, Ctrl in these keys is Cmd.

**Edit in formvis** sends the selected picture to FormVis, the family's image editor, and **Update from formvis** brings the edited picture back; both need FormVis on the same computer.

## The Insert menu

Section, Heading, Paragraph, Button, Image, Grid, Form, Link and Embed media insert into the selected container. Then **Quick insert** (Ctrl+Shift+L) opens a searchable flyout of elements, sections and components; **Elements and components** opens the Insert panel; **Stock icons and photos...** opens the stock library; **Table...**, **Collection slider...** and **Multi-step form...** open their builders; **Frame...** (F) works on a design board page.

## The Page menu

Add page..., New design board page, Generate pages from a description..., Page settings, Rename page..., Duplicate page, Set as home page, Move page up, Move page down, Password protect this page, Remove page password, Bulk create from CSV..., QR code for this page..., Set site icon..., Set dark mode icon..., Clear site icons, the page background commands (Page background..., Use the site background, Use the site background on all pages, Use the home page background, Use this page background on all pages, Clear page background), Form validation and uploads..., Accessibility and semantic checks..., Delete page... and Run SEO and accessibility audit.

## The Arrange menu

Move layer up, Move layer down, Wrap in container, and Default layout gap and padding....

## Related

[[User-Manual]] · [[Manual-Menus]] · [[Manual-Design-and-Inspector]] · [[Manual-Settings-and-Shortcuts]] · [Guide: pages and layers](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/02-pages-and-layers.md) · [Guide: working on the canvas](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/03-canvas.md)
