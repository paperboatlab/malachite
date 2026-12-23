# Site export

```sh
paperboat hub site <hub> <folder> [--check] [--json] [--guides <file>] [--unreleased] [--version <v>] [--site <url>] [--search <url>]
```

The hub is a folder, or the name or id of a hub. The export only reads it. {kbd}`Ctrl K` then **Export hub as a site…** does the same from the window.

| Option | Meaning |
| --- | --- |
| `--check` | List problems and exit 1 if any is an error |
| `--json` | The result, with `problems` when checking |
| `--guides <file>` | Where each other guide is, for `pb:` links |
| `--unreleased` | A build of the main branch: other guides are their `next/` |
| `--version <v>` | The version the pages say |
| `--site <url>`, `--search <url>` | The site's list of versions and merged search |

## What it writes

```text
index.html                 the start note
<note path>.html           one page per note
<files>                    pictures, video, sound and diagrams the pages show
reader.js, reader.css      search, folding, the narrow layout
reader/contents.json       contents, title, icon
reader/search.json         titles, headings and words
reader/help.json           help ids to page and heading
help/<id>.html             one per help id, goes on to its page
README.txt, .malachite-site
```

Pages read without script. The folder must be outside the hub and empty or an earlier export; files you added beside it are kept.

## What --check reports

Errors: a link or embed to no file or heading; a toctree line naming no note, a note listed twice, a list that loops, no start note; a help id of `export/help-ids.json` that no page documents, or one in a page that the file lacks, or a heading that isn't there; a `reference` block it can't draw; a note or folder named `help` or `reader` at the root; an id that isn't `<app>.<kind>.<name>`; a `pb:` link to an unknown guide, or to a page or heading a given export lacks; a `-light` picture without its `-dark` twin; a picture in `shots/` that no page shows.

Warnings: a note in no toctree; a `pb:` link into a guide whose export isn't given; a `kit.msg.*` id no page documents (the platform guide has it).

## Help ids

A note claims help ids in its front matter:

```yaml
help: [app.panel.flow, "app.dialog.run#running-a-flow"]
```

## Links to other guides

`[words](pb:paperboat/reference/interface#bar)` names a guide, a page and a heading. `pb:paperboat` alone is its start page. The link goes to the newest release at `https://paperboatlab.org/docs/<guide>/`, or with `--unreleased` to `next/`.

## The guides file

`--guides` reads a JSON object that names each guide's address for this build. A value may also name that guide's exported folder, so `--check` can check the page and heading of a link.

```json
{ "paperboat": { "url": "https://paperboatlab.org/docs/paperboat/1.0/", "export": "out/paperboat" },
  "simplicial": "https://paperboatlab.org/docs/simplicial/1.0/" }
```

## Versions and search across guides

On a docs site, each export says its version with `--version`. `--unreleased` adds a banner with a link to the released docs. `--site` and `--search` give the addresses of the site's list of versions and of its merged search. The reader then offers guides and versions in its bar, and searches all guides or this one.

The list of versions:

```json
{ "schema": "malachite-reader-versions/1",
  "guides": [ { "id": "malachite", "name": "Malachite", "versions": [
    { "id": "next", "unreleased": true, "url": "malachite/next/" },
    { "id": "1.0.0", "note": "newest", "url": "malachite/1.0.0/" } ] } ] }
```

Each page of `reader/search.json` has `page`, `title`, `headings`, `text`, `url` and, in a docs build, `version`. A merged search file has the same schema, with each page's `guide` added.

## The reader element

```html
<malachite-reader src="/guide/" page="stations/wiring"></malachite-reader>
```

| Attribute | Meaning |
| --- | --- |
| `src` | The export's folder |
| `page` | A note's path without `.md`; the start note when absent |
| `title`, `icon` | In place of the hub's |
| `chapter` | Limit the contents to one folder |
| `version`, `unreleased`, `site`, `search` | The build's, for a docs site |

The same keys are query keys of a page opened with `?embed` in a frame; `?embed&bare` shows the page alone. An embedded page posts `{ type: "malachite-reader:page", page }` to the window around it.

## See also

- [[guides/share/export-a-site|Export a hub as a site]]
- [[technical/docs-and-ci|Docs and CI]]
