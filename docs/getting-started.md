# Getting started

Install Malachite, open a hub, and write a note with a link, a property and a running cell. It takes about 15 minutes.

## Install and open

Install Malachite with the Paperboat CLI, or from the Launcher's Apps page. The [Paperboat guide](pb:paperboat/getting-started) says how to install Paperboat itself.

```sh
paperboat app install malachite
paperboat app open malachite
```

It runs at `http://127.0.0.1:30474`.

`paperboat app open malachite <folder>` opens that folder as a hub. `paperboat app stop malachite` stops it.

## The window

Without a folder, Malachite opens on the Start page. It offers **Open a hub…**, **New hub…**, **Open folder…** and **Open file…**, and lists what you opened last.

> [!note] Screenshot placeholder: malachite-getting-started-start
> - **Shows:** the Start page with a few recent hubs.
> - **State:** no hub open; at least two hubs and one note opened before.
> - **Label:** 1 "Open a hub…", 2 "New hub…", 3 "Open folder…", 4 "Open file…", 5 the recent list.
> - **Crop:** whole window 1440x900. Light and dark.

With a hub open, the window has these parts. [[reference/interface|Interface]] describes each one.

- The **bar** at the top: the menus, the hub you work in, and **New note**.
- The **rail** at the left edge: **Notes**, **Views**, **Graph** and **Log**; at its foot **Search**, **Settings** and **Help**.
- The **Files** panel, the **note** in the middle, and the **Links** panel.

> [!note] Screenshot placeholder: malachite-getting-started-window
> - **Shows:** the Notes page with a note open, Files at the left and Links at the right.
> - **State:** a hub with several linked notes; a note with properties and one run cell open.
> - **Label:** 1 bar, 2 hub name, 3 New note, 4 rail, 5 Files, 6 note, 7 Links.
> - **Crop:** whole window 1440x900. Light and dark.

## Make a hub

1. On the Start page, press **New hub…**.
2. Type `pump-study` as the name and confirm.

Malachite makes the folder in `~/Documents/paperboat` and opens it. To use a folder you already have, press **Open folder…** and choose to make it a hub. Your files stay where they are.

## Write a note

1. Press {kbd}`Ctrl N`.
2. Type the title `Pump check` and press {kbd}`Enter`.
3. Type a sentence, then press {kbd}`Enter`.
4. Type `## Steps` and keep typing: the line becomes a heading.
5. Type `[] check the seal` for a to-do.

The note saves itself as you type.

## Link a second note

1. On a new line, type `[[`, then `calibration`, and press {kbd}`Enter`.
2. The link is marked *not written yet*. Click it: the click creates the note.

The new note opens. The **Links** panel ({kbd}`Ctrl Alt B`) shows that *Pump check* links to it.

## Add a property

1. Go back to *Pump check*.
2. In the properties above the text, add `status` and pick `open`, or keep the value it has.
3. Add `tags` and type `pump`.

## Run a cell

1. On an empty line, type `/` and choose **Julia snippet** or **Python snippet**.
2. Type `1 + 1` in the block.
3. Press {kbd}`Ctrl Enter`.

The result shows under the cell. The first run downloads the runtime and can take a few minutes. See [[guides/run/run-cells|Run cells]].

> [!note] Screenshot placeholder: malachite-getting-started-first-note
> - **Shows:** the finished note: title, properties, heading, to-do, link and a cell with its output.
> - **State:** the *Pump check* note from the steps above, the cell just run.
> - **Label:** 1 properties, 2 the link, 3 the cell, 4 its output.
> - **Crop:** the note column. Light and dark.

## Try an example

Press {kbd}`Ctrl K` and choose one of the **Open example: …** commands. An example opens read-only in a new window. Its cells run but write nothing into it, and it keeps no versions. **copy it** makes a copy of your own that you can change, next to the hub you opened it from.

More examples come with packages: the same list shows the ones you lack, and installs the package first.

## Next

- [[tutorials/index|Tutorials]] for longer examples.
- [[guides/write/index|Write]] for everything a note can hold.
- [[concepts/hubs-and-files|Hubs and files]] to see what is on disk.

## All the documentation

```toctree
[[index|Malachite: what it is]]
[[tutorials/index]]
[[guides/write/index]]
[[guides/run/index]]
[[guides/see-results/index]]
[[guides/organise/index]]
[[guides/share/index]]
[[concepts/index]]
[[reference/index]]
[[with-other-apps]]
[[troubleshooting]]
[[release-notes]]
[[technical/index]]
```

## See also

- [[reference/shortcuts|Shortcuts]]
- [[troubleshooting|Troubleshooting]]
