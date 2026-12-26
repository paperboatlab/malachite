# Explore links

Every link in a hub can be followed in both directions. Look at a single note's neighbours in the **Links** panel, or at the whole hub as a graph or a tree.

## See what mentions a note

Open a note and look at **Links** at the right. {kbd}`Ctrl Alt B` shows the panel or hides it.

![A panel with a small graph of notes, four notes that link here with the line of each, and the links of the note.](../../shots/malachite-explore-links-panel-light.webp)

*Each backlink shows the line that holds the link.*

| Part | What it shows |
| --- | --- |
| **Local graph** | This note and its direct neighbours |
| **Backlinks** | The notes that link here, each with the words of the line that does. The number counts the links. |
| **Links** | The notes and files this one links to. One that doesn't exist says *not yet*; click it to create it. |
| **History** | What was done with this note, and by whom |
| **Versions** | How the note was at earlier times. [[guides/organise/restore-a-version\|Restore a version]] uses them. |

Backlinks answer a question that folders can't: where did I use this? In Tank Lab, *Pump check* holds the gains of a controller. Its backlinks name the two tests that worked with them.

## See the whole hub

Press {kbd}`Alt 3`, or **Graph** at the left edge of the window.

![Notes and files as circles with lines between them, one note and its neighbours in colour.](../../shots/malachite-explore-links-graph-light.webp)

*The notes and files of the hub, and the links between them.*

Every circle is a note or a file that a note links to, with the sign of its kind. A line is a link, thicker where there are several. Click a circle to open it, drag one to move it, and point at one to see what belongs to it.

The graph starts with the [[guides/see-results/use-views|view]] you chose last, in Tank Lab the notes of one project. **Whole hub** shows everything.

To find the open note in it, choose {menu}`Note > Show in graph`.

## Read the hub from one note

Press **Tree** at the right of the **Graph** page. The tree begins at the hub's first note, at the left, and follows the links from there. Every file stands in it once, as near to the first note as its links allow.

![A tree that begins at the note Tank Lab at the left and branches to the notes and files at the right.](../../shots/malachite-explore-links-tree-light.webp)

***Tree** (1) goes from the note Tank Lab (2) to every other note and file, by the shortest way.*

To begin at another note, right-click it and choose **Set as root**. A button with the name of the earlier note appears beside **Filter** and takes you back to it.

Files that have no link at all stand at the end, under *Not linked*. Look at them now and then: nobody finds such a note by following links.

## See what happened

Press {kbd}`Alt 4`, or **Log** at the left edge. The log lists what was done in the hub, the newest first: notes made and changed, cells run, files renamed, with the time and the name of the person. In a shared hub it is where you see what the others did.

## See also

- **Topics:** [[guides/write/link-notes|Link notes]], [[guides/organise/restore-a-version|Restore a version]]
- **Concepts:** [[concepts/links-and-contents|Links and contents]]
- **Reference:** [[reference/interface#links-panel|The Links panel]]
