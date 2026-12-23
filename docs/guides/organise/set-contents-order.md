# Set the contents order

Use this to give a hub chapters and a reading order. The reader, the site export and Files use it.

> [!note] Picture: malachite-set-contents-order-card
> **Shows:** the contents block of a note, and **Files** in the same order.
> **State:** the hub *Rig guide* of the tutorial *Publish a hub as a book*, finished; the root `index.md` open; the pointer on the contents block, so that its keys show; every folder open in **Files**, which is in contents order.
> **Crop:** **Files** and the note beside it.
> **Alt:** A tree of files in reading order, and the note that sets this order with a list of chapters.
> **Caption:** The list in the note sets the order of the tree and of the book.

1. In the hub's start note (`index.md`), add a code block and set its language to `toctree`.
2. Put one link on each line.
3. For a chapter that has pages, give its folder an `index.md` with its own `toctree` block.

The block shows as a **Contents** card with numbered lines, linked by title. Click a link to follow it, or click elsewhere in the card to edit the text. The marks reflect the last saved note.

By convention the block ends a folder's `index.md`. Files then puts the start note first, shows file names, puts a folder where its first listed note is and unlisted notes after, tagged *other page*. A hub whose start has no `toctree` is listed by name, and **Contents order** is greyed.

## Change the order

- **Drag in Files:** drop a note between two rows. Its line moves. A note with no line gets one. A note from another folder moves there first. Dropped onto a folder, the file moves and its line goes to the end of that folder's index. By name, a drag only moves files.
- **In the block:** click the card, then {kbd}`Alt Up` or {kbd}`Alt Down` move the line.
- **Add a note that is not listed:** press **Add here** under the card.

## Fix a dashed row

Press the row in Files, or use the keys at its right in the card: **Create**, **Pick…**, **Change the line** or **Remove the line**. Each but **Create** is one step that {kbd}`Ctrl Z` takes back. Renaming a listed note asks to change its line, and editing a line to an unknown name asks to rename the note.

| The mark says | It means |
| --- | --- |
| *no such note* | The line names no note |
| *renamed* | The note was renamed; change the line |
| *a folder* | Name the folder's index, such as `[[reference/index]]` |
| *listed twice* | Only the first place counts |
| *lists its parent* | The line would make a loop |
| *not a link* | The line holds something else |
| *other page* | The note is in no toctree |

## See also

- [[concepts/links-and-contents|Links and contents]]
- [[reference/note-syntax|Note syntax]]: the `toctree` block.
