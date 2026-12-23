# Edit a note

Use this to write and change a note's text.

> [!note] Picture: malachite-edit-a-note-slash
> **Shows:** the menu of blocks, opened by a slash on an empty line.
> **State:** a copy of the example Tank Lab; *Pump check* open; `/` typed on a new line below its paragraph; nothing typed in the menu yet.
> **Crop:** the menu with the lines of the note above it.
> **Alt:** A menu with blocks to insert: a code block, text, three headings, lists and a to-do.
> **Caption:** Type `/` on an empty line, then a few letters of what you want.

> [!note] Picture: malachite-edit-a-note-format
> **Shows:** the format bar above selected words.
> **State:** a copy of the example Tank Lab; *Pump check* open; the words *60 % in 0.8 s* selected with the mouse.
> **Crop:** the paragraph and the bar above it, about 700 px wide.
> **Alt:** A small bar with bold, italic, strikethrough, code, link and formula above selected words.
> **Caption:** The bar appears over the words you select.

## Write in blocks

A note opens in Blocks: drawn as it reads, with no Markdown marks showing.

1. Click where you want to write.
2. Type.
3. Press {kbd}`Enter` for a new block.

A shortcut at the start of a line changes the block as you type. For example `## ` makes a heading and `- ` a list. {kbd}`Backspace` right after it gives the text back. [[reference/note-syntax|Note syntax]] lists them all.

## Insert a block from the menu

1. Type `/` on a line.
2. Type part of the name, such as `equation`.
3. Press {kbd}`Enter`.

## Format words

1. Select the words.
2. Press a key of the bar that shows: **B**, **I**, **S**, code, link or maths.

You can also type the marks, such as `**bold**`. The mode stays on until you type the closing mark or press {kbd}`Esc`.

## Move and change blocks

1. Point at a block. Its kind shows as a glyph in the margin.
2. Drag the glyph to move the block, or click it for **Add a block below**, **Delete**, **Duplicate**, **Move up**, **Move down** and **Turn into**.

The keys for blocks are in [[reference/shortcuts|Shortcuts]].

## Edit the Markdown

1. Choose {menu}`View > Edit source`.
2. Change the text.
3. Choose {menu}`View > Back to the note`.

Malachite writes a block you did not touch exactly as it was.

## Find and replace

Press {kbd}`Ctrl F`. The bar has match case, regular expression, whole word, replace and replace all.

## Saving

A note saves itself shortly after you stop typing. {kbd}`Ctrl S` saves at once. Closing the file, or switching the hub, while something is not saved asks **Save**, **Don't save** or **Cancel**.

The same note open in two windows keeps what you type in both. If another app changed the file, your changes and theirs are merged when they are on different lines. When they are on the same lines, a dialog asks **Load from disk**, **Keep mine** or **Not now**.

## Variations

- **Paste Markdown:** it becomes blocks. {kbd}`Ctrl Shift V` pastes the text as it is.
- **Text size:** {kbd}`Ctrl =`, {kbd}`Ctrl -` and {kbd}`Ctrl 0`, or the − and + at the foot of the note.
- **Width:** {menu}`Settings > Malachite > Margin` has Zen, Normal and Fill.
- **Vim or Helix:** {menu}`Settings > Editor`.
- **Focus mode:** {kbd}`Ctrl Shift F` folds both side panels.

## If it doesn't work

- **The note takes no typing:** it is sealed, or in an example.
- **A message says it isn't saved:** the file is read-only, or the disk is full. The file stays as it was and your text stays on screen. See [[troubleshooting|Troubleshooting]].

## See also

- [[reference/note-syntax|Note syntax]]
- [[guides/organise/restore-a-version|Restore a version]]
