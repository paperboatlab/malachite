# Use views

A view shows the notes of a hub sorted by their [[guides/write/add-properties|properties]]: what is open, what belongs to a project, what is due this week. It is a second way through the hub, beside the folders, and every note can stand in as many views as you like.

![A board with the columns open, in progress, blocked and done, and five notes as cards.](../../shots/malachite-use-views-board-light.webp)

*The view Tank level of the example Tank Lab: its name and its file (1), the filter (2), what makes the columns (3), and the three forms (4).*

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

In a list, {kbd}`Tab` goes from one title to the next, and {kbd}`Enter` opens the note.

![Five notes in rows by status, with bars that run from their creation to their due dates and a line for today.](../../shots/malachite-use-views-timeline-light.webp)

*A bar runs from the day a note was made to the day it is due. The line is today.*

On the timeline of a view you made yourself, each note is a diamond on the day it was created. Choose **due** in the menu **until**, and a bar runs from that day to the due date. The menu has every property that is a date in one of your notes; **none** brings the diamonds back.

Malachite keeps the view in a small file, here `.paperboat/views/sensor-work.toml`. It is part of the hub, so whoever opens the hub has your views. [[reference/views|Views]] in the reference lists what such a file can hold.

## Tips

- **All notes** in the menu **Views** shows the whole hub, by status. It is always there.
- Group by `tags`, and there is a column for each tag. A note stands in the column of its first tag. When you drag it, this tag changes and its others stay.
- The menu **⋮** renames or deletes the view. A deleted view goes to the trash and leaves the notes alone.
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
