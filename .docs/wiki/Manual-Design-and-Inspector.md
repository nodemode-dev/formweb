# Design and the inspector

The right panel edits whatever is selected. This chapter covers its tabs, breakpoints, the site's tokens and variables, the brand kit, the Assets panel and Inspect.

## The four tabs

At the top the panel names the selected element and its HTML tag. Under that are four tabs (also **Window > Design inspector**, **Motion inspector** and **Content inspector**):

| Tab | Sections |
| --- | --- |
| **Design** | Style sources, Variable modes (with **Edit variables...**), Element (name, HTML tag, Style scope), Space, Size, Position, Typography, Appearance, Layout (with Flex child or Grid child), Transform 3D, Effects |
| **Motion** | Presets, Reveal, Scene, Loop, Counter, Text, Drag, Pointer, Disclosure, Actions, Script, and Prototype on a design board page |
| **Content** | Text, with the AI writer (Rewrite, Shorten, Lengthen, Change tone, Write from a brief); HTML attributes such as Link URL, Image / media URL and Alternative text, with Decorative image (no description), CSS classes, HTML ID and Accessible label; CMS binding; Scroll and pointer effect; Interaction; Hierarchy (Parent container, Move up, Move down, Delete element); Component; Code components; and Code section |
| **Page** | Page settings (name and address), Page background, Search & metadata, Custom code, Password, Whole site (Base URL, Hide scrollbars on the published site, Load embeds only when visitors click, and the site icons) and Actions |

**Layout** comes after Appearance, so the fields above it stay in place as you select other elements. It has Display buttons (Block, Flex, Grid, Inline flex, Inline, Hidden; the Display menu in its Advanced part has the rest); a flex element gets a 3 by 3 alignment picker, icon buttons for direction, reverse and wrap, **Justify** and **Align** menus beside them (Space between, Space around and Space evenly; Stretch and Baseline), and column and row gaps with a link button; a grid element gets a preview of its tracks, **Configure grid** for the column and row tracks, the picker and the fill order. Inside a flex or grid parent, **Flex child** or **Grid child** sets sizing, placement (Auto, Area with column and row spans, or Manual lines), align, justify and order. **Space** is a box with margin outside and padding inside: type a side, or drag it (Alt changes the opposite side too, Shift all four). **Size** holds Width, Height, their Min and Max and Aspect ratio, each with a unit button (PX, %, REM and so on) that also lists keywords such as auto and none. **Typography** holds Family, Weight, Color, then Font size, Line height and Letter spacing, icon buttons for alignment, decoration, case and italic, and Text shadows. Rarer properties sit in each section's **Advanced** part, open at first; click its name to fold it. **Configure grid** opens Layout's Advanced part at Grid columns.

Opacity, Width, Height, Max width, Gap, Padding, Margin, Radius, Font size, Line height, Letter spacing, Top and Left have a slim slider under the box and a unit list in it. Drag the slider or click its track (Escape during a drag puts the value back), or focus it and use the arrow keys, Home and End; the value is written once when you let go. Their label has **Reset** and the `</>` switch that hides the slider and leaves the CSS text. The sliders edit the picked style source, so they change a token as well.

A compact field's label shows where its value comes from: blue when it is set here, orange when it comes from a wider breakpoint (or, while you edit a state, from the source's normal look), green when it comes from a token on the element, plain when it is not set; the grey placeholder shows the value in use. Click a label for **Reset**, or drag the label or the number left and right to change it; Arrow keys step it (Shift for ten). The other fields keep a caret at their end (or Alt+Down) that lists the CSS keywords and common values for that property. Filter, Backdrop filter, Shadow, Transform, Transition and Text shadows have a + in their label to add one layer at a time.

**Style sources**, at the top of the Design tab, shows **Local** (the element's own styles) and the tokens the element uses. A token is a named set of styles you reuse on many elements, with its own breakpoint values and states. Type a name in the bar and pick **Create**, or pick an existing token; the chip you pick is what every Design field edits, and the line under the bar says so (for example, Editing Card :hover at Tablet). A chip's menu has Rename, Duplicate, Copy, Lock, Detach (copy the token's styles into the element and stop using it), Remove from element, Move left and right, Delete, and the states :hover, :focus-visible, :focus-within and :active, plus ::before and ::after under Add more. The Local menu has Copy, Convert to token, Clear styles and the same states. The bottom line of each menu says what the item under the pointer does. When two tokens set the same property, the later one wins, and the element's own styles win over every token.

While you edit a token, a field whose value is overridden by the element's own turns its label red and strikes the value through. The small x, or **Remove from element** in the label's menu, clears the element's value so the token's shows.

**Copying between sites.** A copied element carries the tokens it uses. Pasting it into another site reuses a token with the same name and values and adds a missing one. When a token of the same name has other values, FormWeb asks whether to use this site's tokens or add the copies under new names. A nested timeline is not copied with its element yet.

**Search properties** (**Window > Search properties**, Ctrl+Alt+F, Cmd+Option+F) finds any setting by name. The arrow on a result opens its tab, unfolds its section and puts you in the field.

## Trying a choice before keeping it

With **View > Try choices before keeping them** on, a value you click in a list or a row of buttons shows on the canvas only, and a small bar offers **Keep** (Enter) and **Revert** (Escape). Nothing is written until you keep it, and keeping it is one undo step. With it off, a click writes the value at once. **View > Show controls in Design fields** shows or hides the color swatches and the gradient and grid editors beside the fields that have them. Both can also be set in Preferences > Interface > Design fields.

## Motion presets

In the Motion tab, **Presets** sets a movement in one click and plays it once: Fade up, Fade in, Scale in, Blur in, Slide from left, Slide from right and Stagger children play on the canvas; Spin and Float show a short loop. The others (Split words, Split characters, Typewriter, Count up, Marquee left, Marquee right, Tilt, Follow pointer, and the classic effects Parallax, Scroll fade, Mouse parallax and Cursor) play only in Preview and on the published site. **Play again** replays; a second click on a set preset removes it. With reduced motion turned on in your system, nothing plays.

## Breakpoints

The Desktop, Tablet and Mobile buttons (also **View > Desktop**, **Tablet** and **Mobile**) pick which set of styles you edit; the default tablet and mobile widths end at 991 px and 767 px. The list beside them holds any breakpoint the site defines (Website studio > Layout & design adds more). Typing a width only resizes the frame; it never switches the breakpoint you are editing. The canvas never changes breakpoint as it resizes; only the Live responsive preview and the published site switch by width.

## Tokens, variables and theme colors

| Command | What it opens |
| --- | --- |
| **Window > Design system...** | The Design system tokens dialog: the site's CSS variables (exported as CSS custom properties, used as var(--name)), and the Themes block where color variables get their light and dark values. Reusable style tokens are not here; they are made in the Design tab under Style sources |
| **Window > Variables...** (Ctrl+Alt+K, Cmd+Option+K) | Collections of tokens with modes such as Light and Dark, one column per mode. An element picks a mode per collection in the Design tab |
| **Window > Brand kit...** | The site's brand colors; the color lists offer them, and the brand restriction can limit color fields to them |
| **Page > Page background...** | The open page's background, or the site background every page can share |

## Assets and Inspect

**Window > Assets** (Ctrl+Alt+A, Cmd+Option+A) lists the site's colors, text styles, components, variable collections and images with a search. A click fills the selected element with a color (Shift+click for its text color), applies a text style, or inserts a component or image, each as one undo step.

**Window > Inspect** (Ctrl+Alt+I, Cmd+Option+I), or the code button beside the element's name, shows a read-only spec of the selection: its size, its place, its distance to its parent, the values it uses with the tokens they come from, and its CSS with **Copy CSS**. Press it again, or pick a tab, to go back. Inspect copies the CSS FormWeb stores, not the browser's full computed CSS.

## Panels and workspace

**Window > Pages and layers**, **Insert**, **Library** and **Assets** switch the left panel. **Window > Left panel** (Ctrl+[) and **Right panel** (Ctrl+]) hide or show the side panels; **Rail labels** shows names beside the rail icons. On a Mac, Ctrl is Cmd.

A workspace is a saved arrangement of the panels. Pick one in the top bar or in the Window menu:

| Workspace | What it opens |
| --- | --- |
| **Design workspace** | Pages and layers on the left, the Design tab on the right |
| **Content workspace** | Pages and layers on the left, the Content tab on the right |
| **Build workspace** | The Insert panel on the left, with names beside the rail icons, and the Design tab on the right |
| **Focus workspace** | Both side panels closed, for the most room on the canvas |

Each workspace remembers the changes you make to it; **Reset this workspace** puts its panels back.

## Related

[[User-Manual]] · [[Manual-Pages-Layers-and-Canvas]] · [[Manual-CMS-Library-and-Components]] · [[Advanced-Studio]] · [Guide: the right panel](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/04-right-panel.md) · [Guide: page background and theme colors](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/05-background-and-theme-colors.md) · [Full reference](https://github.com/nodemode-dev/formweb/blob/main/docs/MANUAL.md)
