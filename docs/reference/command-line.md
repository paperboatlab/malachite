# Command line

What you do with a hub in the window, a terminal can do too. That helps in a script and on a computer without a screen. A few things only go in a terminal, such as [[guides/share/share-a-hub|sharing a hub]] on your network.

| To | Type |
| --- | --- |
| Open a hub in its window | `paperboat app open malachite ~/drain-study` |
| Open an example | `paperboat example open malachite/tank-lab` |
| See your hubs | `paperboat hub list` |
| See the versions of a note | `paperboat hub history "Drain study" drain-test.md` |
| Export a hub as a website | `paperboat hub site "Rig guide" ~/rig-guide-site` |
| Stop Malachite | `paperboat app stop malachite` |

The command `paperboat` comes with Paperboat, and [Use the command line](pb:paperboat/guides/terminal/command-line) introduces it. This page has what belongs to hubs and to Malachite.

## Hubs

`<hub>` is the name of a hub, its folder or its `id`. What stands in `[ ]` can be left out.

| Command | What it does |
| --- | --- |
| `paperboat hub list` | Lists the hubs on this computer: name, place and state |
| `paperboat hub show <hub>` | Says what a hub holds, who made it and whether you trust it |
| `paperboat hub new <name> [--in <folder>]` | Makes a folder for the hub in `Documents/paperboat`. With `--in`, the folder that you name becomes the hub, and the files in it stay |
| `paperboat hub add <folder>` | Puts a hub that you got from somebody on your list |
| `paperboat hub rename <hub> <name>` | Changes the name. The folder keeps its own. |
| `paperboat hub config <hub> [<key> [<value>]]` | Prints the [[reference/hub-settings#set-them-in-a-terminal\|settings of the hub]], or changes one |
| `paperboat hub move <hub> <folder>` | Moves the folder. If you moved it yourself, this tells Paperboat where it is now. |
| `paperboat hub history <hub> [<path>]` | Lists the versions of the hub or of one file |
| `paperboat hub restore <hub> <version> [<path>]` | Brings back a version of the hub or of one file. From Paperboat 0.17.0 on, a [[guides/organise/restore-a-version#bring-back-the-whole-hub\|sealed note]] stays as it is |
| `paperboat hub remove <hub> [--dry-run] [--yes]` | Takes the hub off your list. Its files stay. `--dry-run` only says which packages would go with it, and `--yes` doesn't ask. |
| `paperboat hub site <hub> <folder>` | Exports the hub [[reference/site-export\|as a website]] |
| `paperboat hub trust <hub>`, `untrust <hub>` | Lets the hub [[guides/organise/manage-hub-packages\|install its packages without asking]] and its web pages read its files, or stops that |

A note can go back to an earlier version without a window. The version from before the step is kept as well:

```text
$ paperboat hub history "Drain study" drain-test.md
VERSION        WHEN               WHO   WHAT
d3a213c0427a   2026-12-24 23:01   Mei   Edited
ea71fec54f69   2026-12-24 22:11   Mei   Edited
e60d00955442   2026-12-24 22:09   Mei   Added

$ paperboat hub restore "Drain study" ea71fec54f69 drain-test.md
restored drain-test.md from ea71fec54f69; the version before is kept
```

## The program malachite

Malachite is a program that shows its window in a browser. `paperboat app open` starts it for you. Started by yourself, it takes the options below and runs until you press {kbd}`Ctrl C`. It lies in Paperboat's folder and not among the commands of your system, so give it a short name first:

```sh
alias malachite=~/.local/share/paperboat/apps/malachite/bin/malachite
malachite ~/drain-study --port 8000
```

```text
Malachite: Drain study (/home/mei/drain-study) on http://127.0.0.1:8000/
```

Open that address in a browser. Only programs on your own computer reach it, unless you share the hub.

| Option | What it does |
| --- | --- |
| `<folder>` | The hub to open. A folder inside a hub opens that hub, and any other folder asks whether to make it one. Without a folder you get the Start page. |
| `--port <n>` | The port, which is 30474 otherwise |
| `--share <address>[:<port>]` | Lets others open this hub in their browsers, at this address of your computer |
| `--share every-network` | The same, on every network the computer is in |
| `--share-cells` | With `--share`: the others may also run cells, which is running programs on your computer |
| `--new-share-code` | Makes a new code, and signs out everybody who used the old one |
| `--version` | Prints the version |
| `--help` | Prints the options |

When Malachite doesn't know a word or an option, it starts nothing and prints a line that ends with *is not a command or an option · malachite --help lists them*. So does `malachite export`: the command that exports a hub is `paperboat hub site`, or `malachite hub site`.

[[guides/share/share-a-hub|Share a hub]] goes through the options for sharing.

### Commands of malachite

`malachite template` keeps the [[guides/organise/make-a-package|templates]] for new notes. Paperboat calls it when a package brings some, and you can add your own folder of notes:

| Command | What it does |
| --- | --- |
| `malachite template install <name> --path <folder>` | Keeps the notes in this folder as templates for all your hubs. Those that had the name before go. |
| `malachite template uninstall <name>` | Removes them |
| `malachite template list` | Lists them |

The commands `site`, `trust` and `untrust` for hubs are Malachite's as well. `paperboat hub` has them once Malachite is installed, and `malachite hub site` does the same as `paperboat hub site`. The other commands for hubs are only in `paperboat hub`. After `malachite hub` they are refused with *… is not one of Malachite's hub commands (site, trust, untrust) · paperboat help lists Paperboat's own*.

### Variables

| Variable | What it sets |
| --- | --- |
| `MALACHITE_PORT` | The port, when there is no `--port` |
| `MALACHITE_MACHINE` | The name of this computer in the activity log and the versions. Without it, that is its name on the network. |
| `PAPERBOAT_HOME` | The folder with your settings, your list of hubs and the apps: see [[reference/formats#paperboat-s-home\|Paperboat's home]] |

## In a script

Every command for hubs takes `--json` and then prints its answer as JSON. The exit code says how it went:

| Exit code | Meaning |
| --- | --- |
| 0 | It is done |
| 1 | Something went wrong, or `hub site --check` found an error |
| 2 | The command was refused, for example because there is no such hub. The line says why. |

This script exports a guide and stops when a link in it is broken:

```sh
#!/bin/sh
set -e
paperboat hub site "Rig guide" ~/rig-guide-site --check
rsync -a --delete ~/rig-guide-site/ web.example.org:/srv/rig-guide/
```

## See also

- **Topics:** [[guides/organise/manage-hubs|Make and open hubs]], [[guides/organise/restore-a-version|Restore a version]], [[guides/share/export-a-site|Export a hub as a website]], [[guides/share/share-a-hub|Share a hub]]
- **Reference:** [[reference/hub-settings|Hub settings]], [[reference/site-export|Site export]], [Commands](pb:paperboat/reference/commands) in the Paperboat guide
