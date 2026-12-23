# Set the contents order

Use this to give a hub chapters and a reading order. The reader, the site export and Files use it.

1. In the hub's start note (`index.md`), add a code block and set its language to `toctree`.
2. Put one link on each line.
3. For a chapter that has pages, give its folder an `index.md` with its own `toctree` block.

The block shows as a **Contents** card. Files lists notes in that order.

> [!note] Screenshot placeholder: malachite-set-contents-order-card
> - **Shows:** a Contents card in a note and the same order in Files.
> - **State:** a toctree with one line that names no note, and one note not listed.
> - **Label:** 1 a line, 2 *no such note*, 3 Add here, 4 the order in Files.
> - **Crop:** whole window 1440x900. Light and dark.

## Change the order

- **Drag in Files:** drop a note between two rows. Its line moves. A note with no line gets one.
- **In the block:** click the card, then {kbd}`Alt Up` or {kbd}`Alt Down` move the line.
- **Add a note that is not listed:** press **Add here** under the card.

## Fix a dashed row

Press the row in Files, or use the keys at its right in the card: **Create**, **Pick…**, **Change the line** or **Remove the line**.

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
