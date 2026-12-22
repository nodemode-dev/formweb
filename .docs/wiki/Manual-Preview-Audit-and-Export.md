# Preview, audit and export

How to see the site as visitors will, check it, and get it out of FormWeb.

## Preview

| Command | What it does |
| --- | --- |
| **View > Preview as published** (Ctrl+Shift+P, Cmd+Shift+P), or **Preview** in the top bar | Opens the compiled site over the whole window. The bar has a page picker, Full width and one button per breakpoint, Rotate and Device frame for phone and tablet widths, a language picker, Refresh, Open in browser and Close |
| **View > Live responsive preview** | Shows the compiled page in place of the design canvas, switching layouts by width as the published site does. Back to design returns |
| **View > Refresh live responsive preview** | Compiles it again |

Scripts, motion that does not play on the canvas, CMS lists and widgets run in Preview. The design canvas itself never runs the site's scripts. **Open in browser** gives a private link that works on this computer for one hour.

## The audit

1. **Page > Run SEO and accessibility audit**, or **Audit** in the top bar, opens the SEO & accessibility audit.
2. Each finding has **Select**: it opens the page, selects the element, scrolls it into view and makes its outline pulse. A finding about the whole page opens the Page tab at that field.
3. Turn on **Show audit markers on the page** (or **View > Show audit markers**) to put a marker on each element with a finding: a blue circle for a note, a yellow diamond for a warning, a red square for an error. Markers update as you fix things.

The audit helps but does not certify accessibility. A form that posts to this computer gets the warning that on another host it will send nothing.

**Page > Accessibility and semantic checks...** opens further checks.

## Export a static site

1. **File > Export static site**, or **Export** in the top bar.
2. While the zip is made the Export button shows progress; a second export cannot start.
3. A notice at the bottom right names the file and where it went.

Where the file goes:

- In a browser, the browser's downloads decide.
- In the desktop app, the Downloads folder by default, with **Show in folder**. Preferences > General > Where exports are saved offers The Downloads folder, A folder you choose (Choose folder...) or Ask each time.
- On Android, you choose where to save it in the system's save screen (see [[Manual-Android]]).

The same setting applies to Download .fweb project, QR codes, the Website studio's downloads, Export selection as SVG and Export for Screens.

A page with a password cannot be exported: a static site cannot protect anything. Remove the password, or use Publish.

## Publish on this computer

**File > Publish...** (or **Publish** in the top bar) opens Publish locally and makes a version served by FormWeb on this computer (**Publish version**). It runs in a sandbox: the site's scripts run, but browser storage and cookies are not available to them. Page passwords and members-only pages work here. Website studio > Publishing & delivery lists releases, promotes and rolls back. FormWeb does not set up any outside hosting account.

## Send to FormPublisher

**File > Send to FormPublisher** exports the site and hands it to FormPublisher, the family's publishing app. When FormPublisher runs, the site arrives at once; when it does not, the zip goes to FormPublisher's inbox folder and the status line gives the path.

## Other outputs

- **Page > QR code for this page...** makes a QR code (**Download**).
- **Page > Bulk create from CSV...** makes one page per row of a CSV file (**Create pages**).
- **Page > Set site icon...** and **Set dark mode icon...** set the favicon.

## Related

[[User-Manual]] · [[Publishing]] · [[Manual-Start-and-Files]] · [Guide: preview](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/06-preview.md) · [Guide: audit](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/07-audit.md) · [Guide: export and publishing](https://github.com/nodemode-dev/formweb/blob/main/docs/guide/08-export-and-publish.md)
