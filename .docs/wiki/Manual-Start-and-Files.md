# Start, demos and files

How to start a site, open the demos, save your work and bring files in.

## Home

**File > Home** (Ctrl+Alt+H, Cmd+Option+H on a Mac), or the formweb mark at the top left, opens Home over the editor. The open site stays open underneath.

| Home page | What it shows |
| --- | --- |
| Start | Start a website (New site..., Open..., Generate from a description, New to FormWeb? Read the guide), recent sites, the Demos row and the New site tiles (Blank site, Business site with 3 pages, Product launch with 2 and Portfolio with 3) |
| Recent | Sites you opened lately |
| Projects | Projects saved in FormWeb's project library |

At the foot of Home's side panel, **Preferences** opens the settings and **Help** opens Help > Using FormWeb.

## The demos

Eight finished sites come with the app: Lowlight, Looking Back and Harbour Ferries, and five starters to begin a real site from (Coldmere Plumbing, Northfold Studio, The Slow Allotment, Wenlow Type Day and Fernhollow Pottery). Open one from **Help > Demos** or from a card on Home.

- Clicking a card opens the demo as a new, unsaved site. It replaces the open site, and asks first when that site has changes not saved as a project.
- **Preview** on a card, or **Help > Demos > Preview the demo sites**, shows the finished site over the window without replacing your work. **Open this demo** opens it for editing; **Close** or Escape returns.

## Start a new site

1. **File > New site...** opens the New website dialog.
2. Type a **Site name** and choose **Start from**: **Blank** (one empty Home page) or one of the starters.
3. Press **Create site**. Save the site you had first if you want to keep it.

**Page > Generate pages from a description...** drafts pages from a sentence; it uses the AI provider chosen in Preferences (see [[Manual-Agents-and-AI]]).

## Save and reopen

| Command | What it does |
| --- | --- |
| **File > Save** (Ctrl+S, Cmd+S) | Saves the open site as a project in FormWeb's project library |
| **File > Open project...** | Opens the Your projects dialog to load a saved project |
| **File > Download .fweb project** | Saves the whole editable project (pages, history, uploaded pictures) as one `.fweb` file |
| **File > Import .fweb or .fpub file...** | Opens a `.fweb` project, or a `.fpub` package that FormPublisher made from a FormWeb site |

A project up to 64 MiB downloads as a single JSON `.fweb`; a larger one is a version 2 `.fweb` (a zip). Import reads both, up to 512 MiB. One picture may be up to 8 MiB. FormWeb does not check a `.fpub` signature; FormPublisher does.

Keep a `.fweb` as well as your exports: the exported zip is the finished website, the `.fweb` is the editable source.

## Bring work in from elsewhere

| Command | Accepts | What happens |
| --- | --- | --- |
| **File > Import HTML files...** | One or several `.html` files | Opens Library > Import HTML: add them as new pages, or one file as a section of the open page |
| **File > Import site from zip...** | A `.zip` of a static site (or loose `.html` files) | A review lists pages, addresses, assets and skipped files, then imports them in one undo step |
| **File > Import .fig file...** | A `.fig` design file | Tick its pages; each becomes a design board page (see [[Manual-Vector-and-Boards]]) |
| **File > Import SVG, image or font...** | An SVG, a PNG, JPEG, WebP, GIF, AVIF, BMP or ICO image, or a WOFF2 font | An SVG comes in as vector, with editable paths, or as an image; scripts and outside links in it are removed and the dialog says how many. Images are inserted at their own size. A font joins the project's fonts, named from its file name |

You can also drop or paste any of these on the window. TTF, OTF and WOFF fonts must be converted to WOFF2 first; PDF pages and Lottie animations cannot be imported.

FormWeb reads `.fig` files but never writes them. On Android, `.fig` files compressed with Zstandard cannot be read (see [[Manual-Android]]).

## Files and formats at a glance

| File | What it is |
| --- | --- |
| `.fweb` | FormWeb's editable project |
| `.fpub` | FormPublisher's package of a built site; FormWeb opens it when the site was made in FormWeb |
| `.zip` from Export static site | The finished website: HTML, CSS, JavaScript and assets |
| `.fig` | A design file, read only |
| `.html` | Pages to import |
| `.svg` | Vector art or an image: File > Import SVG, image or font..., Vector > Import SVG... and Export selection as SVG |

In the desktop app, a double-clicked `.fweb` or `.fpub` opens in the running FormWeb window.

## Related

[[User-Manual]] · [[Manual-Preview-Audit-and-Export]] · [[Project-Format]] · [Guide: your first site](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/01-first-site.md) · [Guide: importing](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/09-importing.md) · [Full reference](https://github.com/nodemode-dev/formweb/blob/main/docs/MANUAL.md)
