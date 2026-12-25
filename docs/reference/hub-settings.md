# Hub settings

The settings of a hub are in the file `.paperboat/hub.toml`. They belong to the hub and not to you: they travel with the folder, and every Paperboat app reads them. Your own settings, such as the theme, are on the page [[reference/settings|Settings]].

Change them in {menu}`Settings > Hub`, or with the command [below](#set-them-in-a-terminal). Both check the value and write the change to the [[reference/interface#activity-log-page|activity log]]. This is the file of a hub with two packages:

```toml
id = "h_my21yqkx833abeda"
name = "Drain study"
schema = 3
author = "Mei"
created = "2026-12-24T21:07:22Z"
keep = "1y"
ignore = ".paperboat/out/ out/ *.tmp *.wav"

[packages]
labnotes = "^0.1.0"
mytools = { path = "packages/mytools" }
```

## All settings

| Setting | Key | Values | Without it |
| --- | --- | --- | --- |
| **Name** | `name` | Text | The name of the folder |
| **Author** | `author` | Text | Your name on the computer |
| [**Keep in Trash**](#keep-in-trash) | `keep` | `90d`, `1y`, `always` | `always` |
| [**Leave out**](#leave-out) | `ignore` | Patterns with spaces between them | `.paperboat/out/ out/ *.tmp` |
| [**Packages**](#packages) | `[packages]` | One line for each package | None |

**Name** is what the apps show. The folder keeps its own name when you change it. **Author** is written on the notes you make, the cells you run and the versions, so a hub that you got from somebody else needs your name there. In a [[guides/share/work-in-a-shared-hub|shared hub]] the others work under the names they signed in with.

Three more lines are written once, by Malachite: `id`, by which Paperboat finds the hub after you rename or move the folder, `created`, and `schema`, the number of the format.

## Keep in Trash

How long a deleted file stays in the [[guides/organise/manage-files#get-back-a-deleted-file|trash]]: 90 days, one year or for ever. Older ones are removed when the hub opens. The [[concepts/history-and-sealing|versions]] of the notes stay, whatever you choose here.

## Leave out

Files that aren't part of the work, such as what a program can make again. They get no versions, and Malachite passes over them everywhere: **Files** doesn't list them, also with **All files** on, the search doesn't find them, and a note can't show one or link to it. The files themselves stay in the folder.

The patterns are those of Git:

| Pattern | What it leaves out |
| --- | --- |
| `out/` | Every folder `out`, wherever it is |
| `stations/*/build/` | The folder `build` of each station: with a `/` inside, the path begins at the hub's folder |
| `*.wav` | Every file with this ending |
| `data/**/raw.csv` | `raw.csv` in `data` and in every folder below it |
| `run-?.log` | `run-1.log` to `run-9.log`: `?` stands for one character |
| `!keep.wav` | Takes this file back in |

A new hub leaves out the folders `out`, where the apps put what they export. Take `out/` off the list if you want versions of them. A `.gitignore` file in the hub counts for the versions as well.

## Packages

The packages that the notes and scripts of the hub need. When somebody opens the hub without them, a line above the notes offers to install them. [[guides/organise/manage-hub-packages|Manage a hub's packages]] works through it.

| Line | What it asks for |
| --- | --- |
| `labnotes = "^0.1.0"` | Version 0.1.0 or a later one, below 1.0.0 |
| `labnotes = "^1.2.0"` | Version 1.2.0 or a later one, below 2.0.0 |
| `labnotes = ">=0.1.0 <0.3.0"` | A version between the two |
| `labnotes = "0.1.0"` | This version alone |
| `labnotes = "*"` | Any version |
| `mytools = { path = "packages/mytools" }` | The package in this folder of the hub |

A version has three numbers. `"^0.1"` isn't understood, and the line above the notes says so. [Versions and dependencies](pb:paperboat/develop/package-versions) in the Paperboat guide has the whole rule.

## Set them in a terminal

`paperboat hub config` prints the settings of a hub or changes one:

```text
$ paperboat hub config "Drain study"
KEY      VALUE
author   Mei
keep     always
ignore   .paperboat/out/ out/ *.tmp

$ paperboat hub config "Drain study" keep 1y
keep   always → 1y
```

The name has a command of its own, `paperboat hub rename "Drain study" "Tank study"`. A window that has the hub open shows the new value after you open the hub again. [[reference/command-line|Command line]] lists the other commands for hubs.

## See also

- **Topics:** [[guides/organise/manage-hubs|Make and open hubs]], [[guides/organise/manage-hub-packages|Manage a hub's packages]]
- **Concepts:** [[concepts/hubs-and-files|Hubs and files]], [[concepts/history-and-sealing|History and sealing]]
- **Reference:** [[reference/reader-settings|Reader settings]], [[reference/settings|Settings]], [[reference/formats|File formats]]
