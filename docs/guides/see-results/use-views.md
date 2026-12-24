# Use views

A view shows the notes of a hub sorted by their [[guides/write/add-properties|properties]]: what is open, what belongs to a project, what is due this week. It is a second way through the hub, beside the folders, and every note can stand in as many views as you like.

> [!note] Picture: malachite-use-views-board
> **Shows:** the notes of a project on a board, one column for each status.
> **State:** a copy of the example Tank Lab; **Views** open on *Tank level*, shown as **Board** and grouped by status.
> **Labels:** 1 the view's name and file, 2 the filter, 3 **group by**, 4 **Board**, **List** and **Timeline**.
> **Crop:** the view, down to the last card.
> **Alt:** A board with the columns open, in progress, blocked and done, and five notes as cards.
> **Caption:** The view *Tank level* of the example Tank Lab.

## Work on a board

Press {kbd}`Alt 2`, or **Views** at the left edge of the window. The board has a column for each value of a property, here `status`, and a card for each note.

Drag a card to another column when its work moves on. Malachite writes the new value into the note, so *Pump check* in the column *done* has the line `status: done` in its file. A click on a card opens the note.

## Make a view of your own

This collects everything about the level sensor of Tank Lab:

1. Open the menu **Views** and choose **New view…**.
2. Type `Sensor work` and press **Create**. All notes of the hub show.
3. Press **Filter** and choose **tags**.
4. Click the chip that appears and choose `level-sensor`.
5. Press **Save view**, then **Save**.

The view shows the three notes with the tag and leaves out the rest. Press **Filter** again for a second condition: a note then has to meet both. **Remove filter** in the menu of a chip takes one away.

After the first save there is no need to save again. What you change on the view is written at once.

**group by** sets what the columns are. Group these three by `kind`, and the protocol, the issue and the experiment stand side by side.

## Choose how it shows

| Form | What it is good for |
| --- | --- |
| **Board** | Seeing how far things are, and moving them on |
| **List** | Comparing many notes: title, kind, status, tags, author, day and file in one table, the newest first |
| **Timeline** | Seeing what overlaps and what is late |

> [!note] Picture: malachite-use-views-timeline
> **Shows:** the same notes on a timeline.
> **State:** the view of the picture above, shown as **Timeline**.
> **Crop:** the view, down to the last bar.
> **Alt:** Five notes in rows by status, with bars that run from their creation to their due dates and a line for today.
> **Caption:** A bar runs from the day a note was made to the day it is due. The line is today.

On the timeline of a view you made yourself, each note is a diamond on the day it was created. To get bars up to the due date, add one line to the file of the view, `.paperboat/views/sensor-work.toml`:

```toml
name = "Sensor work"
show = "timeline"
group = "status"
date = "created"
until = "due"

[filter]
tags = "level-sensor"
```

[[reference/views|Views]] in the reference lists everything the file can hold. The file is part of the hub, so whoever opens the hub has your views.

## Tips

- **All notes** in the menu **Views** shows the whole hub, by status. It is always there.
- Group by `tags` to look, and don't drag there: the note would keep only the tag of the new column.
- The menu **⋯** renames or deletes the view. A deleted view goes to the trash and leaves the notes alone.
- The [[guides/see-results/explore-links|graph]] follows the view: with *Sensor work* chosen it draws only the three notes about the sensor.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *No note matches this view* | Two filters contradict each other, or no note has the value. Remove one of the chips. |
| A card can't be dragged | The note is [[guides/organise/seal-a-note\|sealed]], or the hub is an example. |
| The timeline leaves a note out | The date in the property isn't written as `YYYY-MM-DD`. |
| A message says that a view can't be read | Somebody changed its file by hand. Correct the file; until then **All notes** shows. |

## See also

- **Topics:** [[guides/write/add-properties|Add properties]]
- **Examples:** [[tutorials/lab-notebook|Keep a lab notebook]]
- **Reference:** [[reference/views|Views]]
