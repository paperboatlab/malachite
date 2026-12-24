# Hubs and files

A hub is a folder with the files of one piece of work: notes, data, scripts, models. Malachite keeps no database behind it. What you see in the window is read from these files, and what you write goes into them.

## Your files, and one folder of Malachite's

This is the hub from the tutorial [[tutorials/lab-notebook|Keep a lab notebook]], shortened:

```text
tank-lab/
  README.md
  projects/tank-level/
    tank-level.md
    step_metrics.py
    notes/step-response-5cm.md
    notes/step-response-10cm.md
    runs/2026-11-17_14-01/level.csv
  .paperboat/
```

The folders and their names are up to you. Malachite finds a note in any of them.

`.paperboat/` makes the folder a hub. The other Paperboat apps look for it too, so Julix or Simplicial can work on the same files. It holds what belongs to the hub and isn't your work:

| In `.paperboat/` | What it is | If you delete it |
| --- | --- | --- |
| `hub.toml` | The settings, and the `id` by which Paperboat knows the hub | The folder is no hub any more |
| `reader.toml`, `icons.toml` | The look of the hub in the reader, the icons of its folders | Both go back to the defaults |
| `views/` | The boards, tables and timelines of the page **Views** | The views are gone, the notes in them stay |
| `history/` | The versions, for your other computers | This computer keeps its versions and writes them again |
| `log/` | What happened in the hub, and when | The log is empty |
| `out/` | The outputs of cells | Cells show no result until you run them |
| `trash/` | The files you deleted | They are gone for good |

**Files** leaves this folder out; **All files** in its **⋯** menu shows it. If a hub has grown too big, close it and delete `out/` and `trash/`. Leave the others where they are.

## What follows from plain files

**Other programs can take part.** You can edit a note in another editor, and a script can write one. Malachite sees the change a moment later. This command adds a line to a note, also while the note is open:

```sh
echo "Measured with sensor 2." >> settling.md
```

**Nothing is out of date.** Titles, links, tags and properties are read from the notes. When a file changes, Malachite reads it again, and the search, the graph and the views show what it says now.

**A copy of the folder is a copy of everything.** Notes, results and the history go along. Close the hub before you copy it, so that the last version is in the copy too.

**The notes outlive the app.** A note is Markdown, and any text editor opens it.

## What isn't in the hub

Your own settings, such as the theme and the text size, are kept by Paperboat for you and not for the hub. Somebody who gets the hub from you sees it in their own theme. The list of your hubs and your templates are there as well; [[reference/formats#paperboat-s-home|File formats]] says where.

## See also

- **Topics:** [[guides/organise/manage-hubs|Make and open hubs]], [[guides/organise/manage-files|Manage files]]
- **Concepts:** [[concepts/history-and-sealing|History and sealing]], [Hubs in all apps](pb:paperboat/concepts/hubs)
- **Reference:** [[reference/formats|File formats]], [[reference/hub-settings|Hub settings]]
