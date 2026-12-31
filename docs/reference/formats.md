# File formats

Everything in a hub is a file that other programs can open: the notes are Markdown, the settings are TOML, and the versions are a Git repository. This page says what is in each file. You need it to write a note from a script, to read a hub without Malachite, or to know what a file in your folder is for. [[concepts/hubs-and-files|Hubs and files]] explains the idea.

## The folder of a hub

Your notes and other files are where you put them. What Malachite writes for itself is in the folder `.paperboat`:

```text
drain-study/
  drain-test.md
  drain.csv
  .paperboat/
    hub.toml
    icons.toml
    views/tests.toml
    malachite/slides/n_my221jf681decb38.toml
    out/n_my221jf681decb38/caf7cdb2d91bad24.json
    trash/2026-12-23T22-00-27-758Z-f569b1/old-test.md
    log/lab-pc/2026-12.jsonl
    history/lab-pc.bundle
```

| Name | What it holds |
| --- | --- |
| `hub.toml` | The [[reference/hub-settings\|settings of the hub]] |
| `reader.toml` | The [[reference/reader-settings\|settings of the reader]], once you change one |
| `icons.toml` | The [icons of folders](#icons-of-folders) |
| `views/` | A file for each [[reference/views\|view]] |
| `malachite/slides/` | What was chosen and arranged for a note's [slides](#slides), a file for each note |
| `out/` | The [results of cells](#results-of-cells) |
| `trash/` | Every deleted file in a folder of its own, with `trashed.json`, which says where it was, when it went and who deleted it |
| `log/` | The [activity log](#activity-log), in a folder for each computer |
| `history/` | The [versions](#versions), in a file for each computer |
| `people.json` | In a [[guides/share/work-in-a-shared-hub\|shared hub]]: the names of the people, so that each one keeps a colour |
| `serving.pid` | While the hub is open: the number of the process that has it open |

If you keep the hub in a Git repository of your own, you decide what of `.paperboat` you commit. When its `.gitignore` leaves out `**/.paperboat/*`, as in the examples, Malachite adds the line `!**/.paperboat/views/` to it, so that your views are committed all the same.

## Notes

A note is a `.md` file in UTF-8. One in another encoding [[troubleshooting#notes-and-files|opens with a warning]]. A new note begins like this:

```markdown
---
kind: note
status: open
id: n_my221jf681decb38
created: "2026-12-24T21:09:32Z"
author: Mei
---

# Drain test
```

The lines between the dashes are the [[guides/write/add-properties|properties]]. A script can write a note without any of them: `# Drain test` alone is a note too.

| Property | What it means |
| --- | --- |
| `kind`, `status` | What the note is, and how far it is. The [[guides/see-results/use-views\|views]] sort by them. |
| `id` | By this the note keeps its results after you rename it. It can't be changed in Malachite. |
| `created`, `author` | When it was made, in UTC, and by whom |
| `title` | A title other than the first heading |
| `tags` | A list of tags, besides those with `#` in the text |
| `sealed`, `sealed_by`, `hash` | Written when you [[guides/organise/seal-a-note\|seal the note]]: when, by whom, and the SHA-256 of everything below the properties |

The title of a note is its `title`, else its first heading with one `#`, else the name of the file. The name of a new file comes from the title in small letters, with `-` for everything that is no letter or number: *Drain test* becomes `drain-test.md`, and the next one `drain-test-2.md`.

[[reference/note-syntax|Note syntax]] describes the text itself, and how a property is written.

## Diagrams

A `.diagram.svg` file is an SVG picture that every browser shows, in light and dark colours. The shapes are in it a second time, as JSON in the element `<metadata id="malachite-diagram">`, and Malachite edits those. When you change the diagram, it draws the picture anew, so a change that another program made to the picture alone is lost.

## Slides

The [[guides/share/show-slides|slides]] of a note come from its text. Only what you choose under **Slide settings…** and what you [[guides/share/show-slides#move-and-resize-blocks|arrange by hand]] is kept, in `.paperboat/malachite/slides/`, in a file named after the note's `id`:

```toml
# What holds for all of one note's slides, and the slides arranged by hand. Written by Malachite.
ratio = "4:3"
background = "mint"
footer = "Tank lab, bench 2"
number = true
text = "small"

[[slide]]
number = 2
kinds = "heading text card"
words = "5f0c1a9e"
places = [[0, 0, 12, 1], [0, 1, 5, 7], [5, 1, 7, 7]]
```

A file has a line for each setting that differs from what a new note has: `ratio = "16:9"`, `background = "paper"`, no footer, no number and `text = "medium"`. `text` is `"small"`, `"large"` or a number of px from 14 to 64.

Each `[[slide]]` table is one slide that was arranged by hand:

| Key | What it says |
| --- | --- |
| `number` | Which slide it was |
| `kinds` | Its blocks in their order: `heading`, `text`, `card` (a file shown in place) or `cell` |
| `words` | Eight characters that stand for its words, by which the slide is found again |
| `places` | For each block, `[column, row, width, height]` on a grid of 12 by 8, or `[]` for a block without a place |

With nothing to keep, there is no file. The file is in the [versions](#versions) of the hub.

## Icons of folders

`icons.toml` has a line for each folder that got an icon with **Set icon…**. The path begins at the hub's folder:

```toml
"Literature" = "📚"
"projects/heat-exchanger" = "🧪"
```

The line follows the folder when you rename or move it, and goes when the folder is deleted for good.

## Results of cells

Each result is a file in `out/`. Its folder has the name of the note's `id`, and the file a name made from the language and the code. So a cell whose code you change has no result until you run it again.

```json
{
  "note": "n_my221jf681decb38",
  "hash": "caf7cdb2d91bad24",
  "lang": "python",
  "state": "done",
  "outputs": [
    { "type": "stream", "name": "stdout", "text": "the valve acts like a hole of 6.0 mm\n" }
  ],
  "ran": "2026-12-24T21:09:08.545Z",
  "runtime": { "name": "python", "version": "3.12.16", "backend": "podman" },
  "ms": 21
}
```

In a note without an `id`, the folder has the name of the note's path: `tests_drain-test_md`. When a [[guides/run/run-a-script|script]] fails, its last good result stays beside the new one, in a file that ends in `.good.json`.

The versions leave out all of these files, because a run makes them again.

## Activity log

A file for each month, and in it a JSON object on each line:

```json
{"time":"2026-12-24T21:07:22.301Z","actor":"Mei","action":"hub.created"}
{"time":"2026-12-24T21:58:07.436Z","actor":"Mei","action":"note.updated","target":"drain-test.md"}
{"time":"2026-12-24T21:58:32.809Z","actor":"Mei","action":"cell.ran","target":"drain-test.md","details":{"lang":"python","hash":"caf7cdb2d91bad24","ok":true,"ms":11}}
```

`actor` is who did it, and `target` the file. Somebody who worked in your shared hub has `guest` in the line as well. Lines are only added. One that is damaged is shown as it is.

| Actions | What happened |
| --- | --- |
| `note.created`, `note.updated`, `note.property`, `note.sealed` | A note was made, its text or a property changed, it was sealed |
| `cell.ran` | A cell or a script was run |
| `file.created`, `file.added`, `file.replaced`, `file.copied`, `file.moved` | A file was made, came into the hub, was put in the place of another, copied, renamed or moved |
| `file.trashed`, `file.restored`, `file.deleted`, `trash.emptied` | A file went to the trash, came back, or is gone for good |
| `file.undone` | One of these steps was taken back |
| `folder.created`, `folder.icon` | A folder was made or got an icon |
| `view.updated`, `view.renamed`, `views.moved`, `views.kept` | A view was saved or renamed, or the folder of the views changed or had to stay |
| `slides.updated` | The settings or the arrangement of a note's slides changed |
| `hub.created`, `hub.config`, `hub.packages`, `hub.reader`, `hub.upgraded` | The hub was made, a setting changed, its folder was brought to the present format |
| `gitignore.added` | The line for the views was added to `.gitignore` |

## Versions

Each computer writes its versions into one file in `history/`, which is a bundle, a whole Git repository in one file. Malachite shows them under **Versions**, and Git reads them without Malachite:

```text
$ git clone -b main .paperboat/history/lab-pc.bundle ~/drain-study-versions
$ cd ~/drain-study-versions
$ git log --oneline -- drain-test.md
ea71fec Edited drain-test.md
e60d009 Changed 2 files: drain-test.md, drain.csv
```

On your own computer the repository is also in [Paperboat's home](#paperboat-s-home).

## What Files leaves out

| Files and folders | In **Files** |
| --- | --- |
| Names that begin with a dot, such as `.git`, `node_modules`, `*.tmp` | Never |
| What the hub [[reference/hub-settings#leave-out\|leaves out]]: in a new hub, the folders `out` | Never |
| Of `.paperboat`: `hub.toml`, `reader.toml` and the views | With **All files** |
| `Project.toml`, `Manifest.toml`, `JuliaProject.toml`, `JuliaManifest.toml` | With **All files** |
| `station.toml`, `descriptor.toml`, `example.toml` | With **All files** |
| `build/`, `__pycache__/`, `*.pyc`, `*.lock`, `package-lock.json` | With **All files** |

[[guides/organise/manage-files#choose-what-files-shows|All files]] is in the **⋮** menu of the panel.

## Files that a link can start

A [[guides/write/link-notes|link]] to a file that isn't there offers to make it. What the new file holds depends on its ending:

| Ending | The new file holds |
| --- | --- |
| `.md` | The properties, and its name as the title |
| `.diagram.svg` | A drawing without shapes |
| `.jl` | A Julia module with the name of the file |
| `.py` | A docstring with the name of the file |
| `.csv` | The first row `time,value` |
| `.mo` | A Modelica model with the name of the file and nothing in it |
| `.psf` | A flow without blocks |

## Paperboat's home

What belongs to you and not to a hub is in one folder for all apps: `~/.local/share/paperboat`, or `%LOCALAPPDATA%\paperboat` on Windows. The variable `PAPERBOAT_HOME` puts it elsewhere, and on Linux `XDG_DATA_HOME` moves it along with the data of other programs. Malachite keeps this there:

| File or folder | What it holds |
| --- | --- |
| `settings.json` | [[reference/settings\|Your settings]], those of the other apps too |
| `hubs.toml` | The list of your hubs, with their folders |
| `recent.json` | The last 40 files, folders and hubs you opened, in any app |
| `trusted-hubs.json` | The hubs you trust, and what you answered about packages |
| `templates/` | The templates that came with packages |
| `hubs/<id>/git` | The versions of a hub, as a Git repository |
| `hubs/<id>/site.json` | The folder a hub was last exported to |
| `malachite/share/` | The codes of the hubs you shared |
| `cache/examples/` | The examples |
| `cache/malachite/examples/` | The results and the log of an example that you opened without copying it |

[File formats](pb:paperboat/reference/formats) in the Paperboat guide describes the files that all apps use, such as [results files](pb:paperboat/reference/formats#pbr).

## See also

- **Concepts:** [[concepts/hubs-and-files|Hubs and files]], [[concepts/history-and-sealing|History and sealing]]
- **Topics:** [[guides/organise/manage-files|Manage files]], [[guides/share/sync-with-a-cloud-folder|Sync with a cloud folder]]
- **Reference:** [[reference/note-syntax|Note syntax]], [[reference/views|Views]], [[reference/hub-settings|Hub settings]]
