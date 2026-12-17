# Manual: Design and the inspector

The right panel edits whatever is selected. This page covers its tabs, breakpoints, the site's tokens and variables, the brand kit, the Assets panel and Inspect. Full rules: `docs/guide/04-right-panel.md`, `docs/guide/05-background-and-theme-colors.md`, and "Responsive design" and "Components and tokens" in `docs/MANUAL.md`.

## The four tabs

At the top the panel names the selected element and its HTML tag. Under that are four tabs (also **Window > Design inspector**, **Motion inspector** and **Content inspector**):

| Tab | Sections |
| --- | --- |
| **Design** | Element (name, HTML tag, Style scope), Layout, Appearance, Typography, Position, Transform 3D, Effects |
| **Motion** | Presets, Reveal, Scene, Loop, Counter, Text, Drag, Pointer, Disclosure, Actions, Script, and Prototype on a design board page |
| **Content** | The text, and attributes such as Link URL, Image / media URL and Alternative text, with Decorative image (no description) |
| **Page** | Page settings (name and address), Page background, Search & metadata, Custom code, Password, Whole site (such as the Base URL) and Actions |

A grey placeholder such as Auto / inherit means the element has no value of its own. A field you set gets a **Reset** link. Many fields have a caret at their end (or Alt+Down) that lists the CSS keywords and common values for that property. Filter, Backdrop filter, Shadow, Transform, Transition and Text shadow have a + in their label to add one layer at a time.

**Search properties** (**Window > Search properties**, Ctrl+Alt+F, Cmd+Option+F) finds any setting by name and jumps to it.

## Trying a choice before keeping it

With **View > Try choices before keeping them** on, pointing at a value in a list shows it on the canvas before you pick it. **View > Show controls in Design fields** adds sliders and pickers to the fields. Both can also be set in Preferences > Interface > Design fields.

## Motion presets

In the Motion tab, **Presets** sets a movement in one click and plays it once: Fade up, Fade in, Scale in, Blur in, Slide from left, Slide from right and Stagger children play on the canvas; Spin and Float show a short loop. Others (for example Split words, Typewriter, Count up, Parallax) play only in Preview and on the published site. **Play again** replays; a second click on a set preset removes it. With reduced motion turned on in your system, nothing plays.

## Breakpoints

The Desktop, Tablet and Mobile buttons (also **View > Desktop**, **Tablet** and **Mobile**) pick which set of styles you edit; the default tablet and mobile widths end at 991 px and 767 px. The list beside them holds any breakpoint the site defines (Website studio > Layout & design adds more). Typing a width only resizes the frame; it never switches the breakpoint you are editing. The canvas never changes breakpoint as it resizes; only the Live responsive preview and the published site switch by width.

## Tokens, variables and theme colors

| Command | What it opens |
| --- | --- |
| **Window > Design system...** | The Design system tokens dialog: the site's design tokens, and the Themes block where color tokens get their light and dark values |
| **Window > Variables...** (Ctrl+Alt+K, Cmd+Option+K) | Collections of tokens with modes such as Light and Dark, one column per mode. An element picks a mode per collection in the Design tab |
| **Window > Brand kit...** | The site's brand colors; the color lists offer them, and the brand restriction can limit color fields to them |
| **Page > Page background...** | The open page's background, or the site background every page can share |

## Assets and Inspect

**Window > Assets** (Ctrl+Alt+A, Cmd+Option+A) lists the site's colors, text styles, components, variable collections and images with a search. A click fills the selected element with a color (Shift+click for its text color), applies a text style, or inserts a component or image, each as one undo step.

**Window > Inspect** (Ctrl+Alt+I, Cmd+Option+I), or the code button beside the element's name, shows a read-only spec of the selection: its size, its place, its distance to its parent, the values it uses with the tokens they come from, and its CSS with **Copy CSS**. Press it again, or pick a tab, to go back. Inspect copies the CSS FormWeb stores, not the browser's full computed CSS.

## Panels and workspace

**Window > Pages and layers**, **Insert**, **Library** and **Assets** switch the left panel. **Window > Left panel** (Ctrl+[) and **Right panel** (Ctrl+]) hide or show the side panels; **Rail labels** shows names beside the rail icons; **Reset this workspace** puts the panels back. On a Mac, Ctrl is Cmd.

## Related

[[User-Manual]] · [[Manual-Pages-Layers-and-Canvas]] · [[Manual-CMS-Library-and-Components]] · [[Advanced-Studio]]
