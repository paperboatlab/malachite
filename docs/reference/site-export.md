# Site export

`paperboat hub site` writes a [hub](pb:paperboat/concepts/hubs) as a folder of web pages that any web server can show, and finds broken links on the way. [[guides/share/export-a-site|Export a hub as a website]] does the same from the window, step by step. This page has the whole command, the files it writes, and the element that shows a book inside another page.

## Syntax

```sh
paperboat hub site <hub> <folder>
paperboat hub site <hub> <folder> --check
paperboat hub site <hub> <folder> --check --json
```

`<hub>` is the folder of a hub, or its name or id. `<folder>` has to be outside the hub, and empty or from an earlier export.

The command only reads the hub. Malachite need not run, and no cell runs: a cell shows the result that is saved with the hub.

## Examples

### Publish only what is right

With `--check` the command ends with an exit code that says whether it found an error. So a script can stop there, and copy the pages to the web server only when all is well:

```sh
paperboat hub site "Rig guide" ~/rig-guide-site --check && cp -r ~/rig-guide-site/. /srv/www/rig/
```

```text
warning: .paperboat/reader.toml: hidden: *.csv matches no file of the hub
exported Rig guide: 6 pages to ~/rig-guide-site
the check: 0 errors, 1 warning
```

A warning doesn't stop it. This one says that the hub hides CSV files and has none.

### Read the result in a program

`--json` prints the same as data:

```text
$ paperboat hub site "Rig guide" ~/rig-guide-site --check --json
{
  "folder": "/home/mei/rig-guide-site",
  "pages": 6,
  "files": [
    "README.txt",
    "before-you-start.html",
    …
  ],
  "problems": [
    {
      "level": "warning",
      "kind": "hidden-unused",
      "note": ".paperboat/reader.toml",
      "message": "hidden: *.csv matches no file of the hub"
    }
  ]
}
```

A problem with an embed or in a contents list has a `line` as well, counted from 0.

## Options

| Option | What it does |
| --- | --- |
| `--check` | Looks for mistakes and prints them |
| `--json` | Prints the folder, the number of pages and the files as JSON, and with `--check` the problems |

Five more are for [a website with several guides](#several-guides-on-one-website).

| Exit code | Meaning |
| --- | --- |
| 0 | The folder is written, and the check found no error |
| 1 | The check found an error, and the folder is written all the same. Or a note can't be read: then nothing is written, and a message names the note |
| 2 | Nothing is written, because the hub or the folder isn't right. A message says why |

## What the folder holds

| File | What it is |
| --- | --- |
| `index.html`, `rig/wiring.html`, … | A page for each note that the [[guides/share/read-a-hub\|reader]] shows, at the place of the note |
| `media/rig.webp`, … | The pictures, videos, sounds, diagrams and 3D models that the pages show |
| `reader.js`, `reader.css`, `reader/` | The contents, the search and the look |
| `mesh.js`, `mesh-worker.js` | What draws the [[guides/write/show-a-3d-model\|3D models]], when a page shows one |
| `plot.js`, `reader/plots/` | What draws the live plots, and their data, when a page shows one |
| `figure.js`, `reader/figures/` | The same for the figures of cells |
| `help/` | Pages for [help ids](#help-ids), when notes have them |
| `README.txt` | How to show the folder |
| `.malachite-site` | The list of what the export wrote |

Every page is whole without a script: it has the text, each plot and figure as a still picture, the contents as a list, and links to the previous and the next page. The scripts add the search, the folding of the contents and the layout for narrow screens, and they make the plots and figures live. They also draw the 3D models; without them, a link to the file stands in their place.

The address of the folder opens `index.html`, the page of the note `index.md`. When the hub has another [[reference/reader-settings#start|start page]], the address leads on to that one, and `index.html` stays the page of `index.md`.

Only what the pages show goes out. For a live plot, the data goes along in `reader/plots/`: the whole CSV file, or the signals and events of a results file, without its log, its copies of scripts and its parameters. A link to any other file leads nowhere, and nothing from `.paperboat` is copied.

A page takes up to 8 MB of data for one live plot or figure, and 25 MB for all of them. Past that, a plot stays a still picture, and a line below it says so.

The next export replaces the files on its list. What you put beside them stays, such as the file `CNAME` that some hosts ask for.

## What check reports

| Error | What is wrong |
| --- | --- |
| *a link to no file of the hub*, *an embed of no file of the hub* | No file has the name between the brackets |
| *step-test.md has no heading #care* | The page is there, but not the heading |
| *care.md has no heading “filter”*, *… has no group, subsystem or story “…”*, *… has no view “…”* | An [[reference/embeds#what-a-card-can-say\|embed]] asks for a part that its file doesn't have |
| *no such note*, *names the folder …*, *is not a link* | A line of a [[guides/organise/set-contents-order\|contents list]] leads to no note |
| *is already in the contents* | Two contents lists name the note. The first one counts |
| *contains this note* | A note would stand below itself |
| *no …-dark.webp beside it* | A picture whose name ends in `-light` or `-dark` lacks the other one, for the other theme |
| *a row of 3 cells in a table of 2, so its end isn't shown* | A `\|` in a link or in code ends the cell. Put a backslash before it |
| *a screenshot no page shows* | A picture in the folder `shots` that nothing uses |
| *the export writes a file at this path* | A note or a file has the name of a file of the export. Rename it |
| A `pb:` link or a help id | See [Several guides on one website](#several-guides-on-one-website) |
| A `reference` block | It names a list that the hub doesn't have. See [[technical/docs-and-ci#draw-lists-from-the-code\|Build an app's guide]] |

| Warning | What it means |
| --- | --- |
| *is in no toctree* | No contents list names the note, so it is under **Other pages** |
| *is hidden by reader.toml*, *a link to a note the reader hides* | A list or a link names a note that is [[reference/reader-settings#hidden\|hidden]] |
| *a screenshot no page shows* | A picture in the folder `screenshots` that nothing uses |
| *hidden: … matches no file of the hub* | A line of **Hidden** does nothing |
| *.paperboat/reader.toml: …* | A [[reference/reader-settings#when-a-value-is-wrong\|setting of the reader]] is wrong. The line says what the reader does instead |

## Addresses of headings

Every heading below the title has an address, made of its words in small letters with `-` between them. *Tank and pump: care* is at `#tank-and-pump-care`. When a page has the same heading twice, the second address ends in `-2`. The form that GitHub gives to a heading works too.

## The reader element

Two lines show an exported book inside a page of another website:

```html
<script type="module" src="/guide/reader.js"></script>
<malachite-reader src="/guide/" page="rig/wiring"></malachite-reader>
```

[[guides/share/publish-on-a-website|Publish on a website]] builds such a page. These are the attributes:

| Attribute | What it says |
| --- | --- |
| `src` | The exported folder |
| `page` | The page that opens first: the path of the note without `.md`. Without it the book opens at its start |
| `chapter` | One folder of the hub, to show only that part of the contents |
| `title`, `icon` | A title and an icon in place of those of the hub |
| `version`, `unreleased`, `site`, `search` | What the options of these names say, for this page |

In the element, plots and figures are still pictures. The element is 640 pixels high unless its style says otherwise. It is light or dark as the computer is, and its look and that of the page around it don't mix. {kbd}`Ctrl K` and {kbd}`Ctrl B` work in it after a click. A page can hold two of them.

The same words work behind the address of a page, for a frame: `rig/index.html?embed&chapter=rig`. With `?embed&bare` only the page itself shows, without contents and bar. A framed page also tells the page around it where the reader is:

```js
addEventListener("message", (e) => {
  if (e.data?.type === "malachite-reader:page") console.log(e.data.page);
});
```

With the book above, this writes `index`, and `step-test` after a click on *Run a step test*.

## Several guides on one website

The guides of the Paperboat apps are hubs on one website, and link to each other. The rest of this page is for hubs of that kind.

### Links to other guides

```markdown
[make a hub](pb:paperboat/guides/hubs/create#start-an-empty-hub)
```

After `pb:` stand the name of a guide, the page and a heading. `pb:paperboat` alone is the start of the guide. The names are `paperboat`, `malachite`, `julix`, `articula`, `simplicial` and `develop`, and any other that the file of `--guides` has.

The export has to know where the other guides are. If it doesn't, the link becomes plain words and the check warns.

| Option | Where the links go |
| --- | --- |
| `--guides <file>` | To the addresses in this file |
| `--unreleased` | To `https://paperboatlab.org/docs/<guide>/next/`, where the file has no address |

The file names a guide in each line. With the exported folder of that guide as well, the check looks for the page and the heading of each link:

```json
{
  "paperboat": { "url": "../../paperboat/1.4/", "export": "out/paperboat" },
  "simplicial": "https://paperboatlab.org/docs/simplicial/0.9/"
}
```

An address is `https`, one of your own computer, or a path that starts at the exported folder.

### Versions and one search

| Option | What it does |
| --- | --- |
| `--version <version>` | Writes the version into the foot of every page |
| `--unreleased` | Puts a line above every page: these docs are ahead of the next release |
| `--site <address>` | Where the list of all guides and versions is. The bar then has **Guide** and **Version** |
| `--search <address>` | Where a search file for all guides is. The search then has **All guides** and **This guide** |

Both addresses may start at the exported folder, such as `../../versions.json`. The list of guides and versions is a file like this:

```json
{
  "schema": "malachite-reader-versions/1",
  "guides": [
    {
      "id": "malachite",
      "name": "Malachite",
      "versions": [
        { "id": "next", "unreleased": true, "url": "malachite/next/" },
        { "id": "1.4", "note": "newest", "url": "malachite/1.4/" }
      ]
    }
  ]
}
```

Another version opens at the same page when it has one, and at its start otherwise. The search file for all guides is made of their files `reader/search.json`: the same form, with the `guide` of each page added. From another guide the search shows one version only, the one that **Guide** opens.

### Help ids

A Paperboat app opens its guide at the right place when you press {kbd}`F1`. For this, a page names in its front matter the panels, dialogs and messages it explains, each with a heading:

```yaml
help: ["malachite.panel.files#files-panel", "malachite.dialog.about#about-malachite"]
```

The export makes a page for each id, here `help/malachite.panel.files.html`, that leads on to the section, and lists all of them in `reader/help.json`. When the hub has the list of the app's ids, `export/help-ids.json`, the check compares: an id that no page explains is an error, and so is one that the app doesn't have.

[[technical/docs-and-ci|Build an app's guide]] shows how an app keeps that list, and how GitHub checks its guide.

## See also

- **Topics:** [[guides/share/export-a-site|Export a hub as a website]], [[guides/share/publish-on-a-website|Publish on a website]]
- **Examples:** [[tutorials/publish-a-book|Publish a book]]
- **Reference:** [[reference/reader-settings|Reader settings]], [[reference/command-line|Command line]]
