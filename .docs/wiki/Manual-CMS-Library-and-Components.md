# CMS, Library and components

Content collections, translations, ready-made sections, reusable components, stock pictures and the Website studio.

## CMS collections

A collection is a list of typed items, such as blog posts, products or speakers, that pages can show.

| Command | What it does |
| --- | --- |
| **CMS > Collections...** | Opens Content collections: create a collection and add items (**Save item**) |
| **CMS > Localization...** | Opens Localization: translations of page text and metadata per language (**Save translations**) |
| **CMS > List filters and sorting...** | Filters and sorting for a collection list |
| **CMS > Collection folders and order...** | Folders and order of collections |

A template page makes one page per item, from the item's slug. Draft and archived items stay editable and are left out of the export. Export a collection as CSV, edit it, and bring it back through Import collection CSV (Website studio > CMS & content): upsert keeps the other records, replace removes the ones missing from the file, and an invalid row refuses the whole import.

The language list in the top bar picks which language the canvas shows. All-language output, translated page addresses, the base URL and SEO rules are in Website studio > Localization & SEO.

## The Insert panel

**Insert** in the left rail, or **Insert > Elements and components**, lists what you can put on a page. Every insert is one undo step.

| Group | What is in it |
| --- | --- |
| Elements | Section, Heading, Paragraph, Button, Image, Grid, Form, Link, Embed and Video. They go into the selected container |
| Sections | Navigation bar, Hero, Feature grid, Testimonial, Pricing, FAQ, Call to action, Contact form and Footer. They go after the selected section |
| Starter pages | Landing page, Pricing page and Contact page. Each adds a new page with its sections |
| Components | Your own components, and **Capture selection**, which makes one from what is selected |

## The Library

The Library (left rail, or **Window > Library**) has three views:

- **Sections**: 37 ready sections, with category chips (Product site, Scroll story, Portfolio hero, Prompt hero, Support, Not found, Chrome), a search, and cards. Open a card to re-cast its fields (tint, text, links, pictures) and insert it. An inserted section is built from your site's tokens, so changing a token restyles it.
- **Kits**: presets and starters. **Apply preset** sets every value the preset defines, in one undo step. **Use starter** asks for a product name and a tint, then adds the starter's pages.
- **Import HTML**: HTML files (Choose .html files...), A whole site in a .zip (Choose a .zip file...) and Paste HTML code.

Imports ask how pages come in: **Editable elements** (recommended for editing) or **Code sections** (an exact copy, edited as code). A code section does not run on the canvas; it is drawn as a dashed block and runs in Preview and the export. **Edit > Convert to editable elements...** turns a code section into ordinary elements later.

## Components

A component is a reusable part, such as a header or a card. The starters share Site header and Site footer as linked components, so a change shows on every page.

- Capture a set of elements as a component, then insert linked instances from the Insert panel (**Insert > Elements and components**) or from **Window > Assets**.
- Website studio > Components & libraries defines properties, variants and slots, resets an instance's overrides, or detaches it.
- Inside a linked instance, structure cannot change; detach it first. The right-click menu greys out what an instance does not allow and says why.
- A component library is saved with a stable id and version. Updating a pinned library shows what changed before you accept it.
- Code components compile your own module; building them needs Node.js and TypeScript and is desktop only.

## Stock icons and photos

**Insert > Stock icons and photos...** opens the Stock library. Bundled icons need nothing else. Stock photos come from FormLit, and Generate with formvis makes a picture with FormVis's image generator; both need that app running on the same computer.

## Team libraries

**Window > Team libraries...** makes a named library of colors, fonts and graphics from a site. Link it in any project to use it; its tokens are named `var(--lib-...)`, and sites that link it get a change when they sync. People with a role in the project can use or edit it.

## Website studio

**Window > Website studio...** opens the advanced workflows by category: Layout & design, Components & libraries, CMS & content, Motion & forms, Localization & SEO, Publishing & delivery, Review & access, Connected providers, and Visitors & insights. Each workflow shows an example, runs the operation and shows the engine's or service's real answer. **Load current configuration** reads a saved group before you edit it.

## Related

[[User-Manual]] · [[Library]] · [[Advanced-Studio]] · [[Manual-Design-and-Inspector]] · [Guide: components and the Library](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/10-components-and-library.md) · [Website studio guide](https://github.com/nodemode-dev/formweb/blob/main/docs/ADVANCED_GUIDE.md) · [The section library](https://github.com/nodemode-dev/formweb/blob/main/docs/LIBRARY.md)
