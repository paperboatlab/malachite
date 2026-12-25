# Views

A view is a saved way to look at the notes of a [hub](pb:paperboat/concepts/hubs): on a board, in a list or on a timeline. Each view is a small file in the hub, which the page **Views** writes for you. Two things have no button there: the order of the columns, and the property with the first day of a note on the timeline. For those you write in the file yourself.

[[guides/see-results/use-views|Use views]] shows how to work with one. This page lists what the file can say.

## A view and its file

The example [[tutorials/index|Tank Lab]] has the view *Tank level*. This is its file, `.paperboat/views/tank-level.toml`:

```toml
name = "Tank level"
show = "board"
group = "status"
columns = "open, in progress, blocked, done"
date = "created"
until = "due"

[filter]
project = "tank-level"
```

It takes the five notes that have the line `project: tank-level` in their [[guides/write/add-properties|properties]], and puts them on a board with a column for each status:

| open | in progress | blocked | done |
| --- | --- | --- | --- |
| Tank characterisation v2 | Step response at 5 cm | | Pump check |
| Level sensor: weekly zero check | | | |
| Level sensor reads high above 8 cm | | | |

No note is blocked. The column is there because `columns` names it, so that you can drag a card into it.

## Keys

| Key | What it says | Without it |
| --- | --- | --- |
| `name` | What the menu **Views** calls it | The name of the file |
| `show` | The form: `board`, `list` or `timeline` | `board` |
| `group` | The property that makes the columns of a board and the groups of a timeline | `status` |
| `columns` | Values of that property in the order you want, with commas between them | See [Columns](#columns) |
| `date` | The property with the day on which a note begins | `created` |
| `until` | The property with the day on which it ends. The menu **until** of a timeline sets it | A note has only its first day |
| `[filter]` | Which notes show | All notes show |

## Filter

Each line below `[filter]` is a condition, and a note has to meet them all. This takes the open notes about the sensor:

```toml
[filter]
tags = "level-sensor"
status = "open"
```

- Capitals and small letters are the same.
- When the property holds a list, one item that fits is enough.
- `tags` finds the tags in the text of a note too, such as `#level-sensor`.

In the window, **Filter** and **group by** offer every property of your notes, but not `title`, `id`, `hash` and `sealed_by`.

## Columns

The columns stand in this order:

1. The values that `columns` names, also those that no note has.
2. For the property `status`: *open*, *planned*, *in progress*, *review*, *blocked*, *done*, *closed*, *sealed*, as far as a note has them.
3. All other values, by the alphabet.
4. *none*, for the notes that don't have the property.

A card that you drag to another column gets its value, and one that you drag to *none* loses the property. A [[guides/organise/seal-a-note|sealed]] note stays where it is.

A note whose property holds a list, such as `tags`, is in the column of the first item. A drag changes this item and leaves the others: a note with `tags: [pump, urgent]` that you drag from *pump* to *motor* has `tags: [motor, urgent]` afterwards, and in *none* it has `tags: [urgent]`.

A tag in the text of a note, such as `#pump`, makes a column too when the property `tags` is empty. A drag doesn't touch the text. It writes the tag of the new column into the property.

When you choose another property at **group by**, the page takes `columns` out of the file.

## The three forms

| Form | What it shows |
| --- | --- |
| **Board** | A card for each note: its kind, the day it was created, its title, up to three tags, and the initials of its author |
| **List** | A row for each note: title, kind, status, tags, author, created, file. The newest is first. `group` and the dates play no part |
| **Timeline** | A row for each note that has the day of `date`. With a later day in `until`, a bar runs from the one to the other; without it, a diamond marks the day. A line marks today |

A day is written as `2026-12-05`. A time after it, as in `created`, does no harm.

## The files

**Views** makes the name of the file from the name of the view: *Sensor work* becomes `sensor-work.toml`. Every change on the page is written at once, and always the whole file, so a comment that you typed into it is lost. What you change in the file shows in the window a moment later.

When a file can't be read, a message says where, and the view is left out until the file is right:

> *Couldn't read a view* · *.paperboat/views/broken.toml: line 1: unclosed string*

In an example you can change a view on the page to look around, and nothing is written.

If your hub is in a Git repository that ignores all of `.paperboat`, Malachite keeps the views in the folder `views` of the hub instead, so that a commit has them. [[reference/formats|File formats]] has the details.

## See also

- **Topics:** [[guides/see-results/use-views|Use views]], [[guides/write/add-properties|Add properties]]
- **Examples:** [[tutorials/lab-notebook|Keep a lab notebook]]
- **Reference:** [[reference/note-syntax#properties|Properties of a note]], [[reference/formats|File formats]]
