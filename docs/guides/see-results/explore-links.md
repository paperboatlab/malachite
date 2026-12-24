# Explore links

Every link in a hub can be followed in both directions. Look at a single note's neighbours in the **Links** panel, or at the whole hub as a graph or a tree.

## See what mentions a note

Open a note and look at **Links** at the right. {kbd}`Ctrl Alt B` shows the panel or hides it.

> [!note] Picture: malachite-explore-links-panel
> **Shows:** the **Links** panel of a note, with its local graph, backlinks and links.
> **State:** a copy of the example Tank Lab; *Pump check* open; **Links** at its top.
> **Crop:** the **Links** panel, down to **History**.
> **Alt:** A panel with a small graph of notes, four notes that link here with the line of each, and the links of the note.
> **Caption:** Each backlink shows the line that holds the link.

| Part | What it shows |
| --- | --- |
| **Local graph** | This note and its direct neighbours |
| **Backlinks** | The notes that link here, each with the line that does. The number counts the links. |
| **Links** | The notes and files this one links to. One that doesn't exist says *not yet*; click it to create it. |
| **History** | What was done with this note, and by whom |
| **Versions** | How the note was at earlier times. [[guides/organise/restore-a-version\|Restore a version]] uses them. |

Backlinks answer a question that folders can't: where did I use this? In Tank Lab, *Pump check* holds the gains of a controller. Its backlinks name the two tests that worked with them.

## See the whole hub

Press {kbd}`Alt 3`, or **Graph** at the left edge of the window.

> [!note] Picture: malachite-explore-links-graph
> **Shows:** the graph of the whole hub.
> **State:** a copy of the example Tank Lab; **Graph** open with **Whole hub** on; the pointer on *Step response at 5 cm*, so that its neighbours stand out.
> **Crop:** the graph page.
> **Alt:** Notes and files as circles with lines between them, one note and its neighbours in colour.
> **Caption:** The notes and files of the hub, and the links between them.

Every circle is a note or a file that a note links to, with the sign of its kind. A line is a link, thicker where there are several. Click a circle to open it, drag one to move it, and point at one to see what belongs to it.

The graph starts with the [[guides/see-results/use-views|view]] you chose last, in Tank Lab the notes of one project. **Whole hub** shows everything.

To find the open note in it, choose {menu}`Note > Show in graph`.

## Read the hub from one note

Press **Tree** at the right of the **Graph** page. The tree begins at the hub's first note, at the left, and follows the links from there. Every file stands in it once, as near to the first note as its links allow.

> [!note] Picture: malachite-explore-links-tree
> **Shows:** the hub as a tree that begins at one note.
> **State:** a copy of the example Tank Lab; **Graph** open with **Whole hub** and **Tree** on.
> **Labels:** 1 **Graph** and **Tree**, 2 the note the tree begins at.
> **Crop:** the graph page.
> **Alt:** A tree that begins at the note Tank Lab at the left and branches to the notes and files at the right.
> **Caption:** From *Tank Lab* to every note and file, by the shortest way.

To begin at another note, right-click it and choose **Set as root**. A button with the name of the earlier note appears beside **Filter** and takes you back to it.

Files that have no link at all stand at the end, under *Not linked*. Look at them now and then: nobody finds such a note by following links.

## See what happened

Press {kbd}`Alt 4`, or **Log** at the left edge. The log lists what was done in the hub, the newest first: notes made and changed, cells run, files renamed, with the time and the name of the person. In a shared hub it is where you see what the others did.

## See also

- **Topics:** [[guides/write/link-notes|Link notes]], [[guides/organise/restore-a-version|Restore a version]]
- **Concepts:** [[concepts/links-and-contents|Links and contents]]
- **Reference:** [[reference/interface#links-panel|The Links panel]]
