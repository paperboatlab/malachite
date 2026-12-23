# Write lists and to-dos

Lists hold steps, parts and open points. A to-do is a list item with a box to tick, so a note can also carry the work that is left.

## Type a list

Start a line with one of these, followed by a space:

| Type | You get |
| --- | --- |
| `-` | A bulleted list |
| `1.` | A numbered list |
| `[]` | A to-do |

{kbd}`Enter` starts the next item, and {kbd}`Enter` on an empty item ends the list. {kbd}`Tab` puts an item under the one above it, and {kbd}`Shift Tab` moves it back out. In a numbered list the numbers follow by themselves.

## Tick a to-do

Click the box to tick it, and again to open it. The to-do stays in its place. In the file it is a line that every Markdown editor understands:

```markdown
- [x] Zero the sensor
- [ ] Open the outlet valve
  - [ ] fully
- [ ] Start the pump
```

The note shows this as:

- [x] Zero the sensor
- [ ] Open the outlet valve
  - [ ] fully
- [ ] Start the pump

> [!note] Picture: malachite-write-lists-and-to-dos-list
> **Shows:** a to-do list with two boxes ticked.
> **State:** a copy of the example My Hub; *To do* (`todo.md`) open; the first two boxes ticked.
> **Crop:** the note from its title to the last to-do.
> **Alt:** A list of five to-dos with a box each, two of them ticked, with links to other notes.
> **Caption:** A to-do can hold a link to the note where the work is.

## Turn text into a list, and back

Put the cursor at the start of a line and type `- ` or `[] `: the words become an item. {kbd}`Backspace` at the start of an item turns it back into plain text, and a to-do loses its box.

You can also click the sign at the left of the block and choose **Turn into**. It changes that one block, also when several are selected.

## Keys in a list

| Key | Where | What it does |
| --- | --- | --- |
| {kbd}`Enter` | In an item | Starts the next item; the words after the cursor go along. After a to-do comes one that isn't ticked. |
| {kbd}`Enter` | On an empty item | Ends the list. An item inside another one moves out one level. |
| {kbd}`Enter` | Before a box | Adds an empty to-do above |
| {kbd}`Tab` | In an item | Puts the item under the one above it |
| {kbd}`Shift Tab` | In an item | Moves it out one level; from the outermost level it becomes plain text |
| {kbd}`Backspace` | In an empty item | Removes it and goes to the end of the line above |
| {kbd}`Backspace` | At the start of the line below a list | Adds the words to the last item |
| {kbd}`Delete` | At the end of an item | Adds the next item's words to this one |
| {kbd}`Delete` | Before a box | Removes the box and keeps the item |

## Follow open work in many notes

The boxes belong to one note. To see which notes still have work in them, give each note a [[guides/write/add-properties|status]] and put them on a [[guides/see-results/use-views|board]].

## See also

- **Topics:** [[guides/write/edit-a-note|Edit a note]], [[guides/see-results/use-views|Use views]]
- **Reference:** [[reference/note-syntax|Note syntax]], [[reference/shortcuts|Keyboard shortcuts]]
