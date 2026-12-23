# Editing

How the keys behave while you write a note in Blocks. The keys themselves are in [[reference/shortcuts|Shortcuts]].

## Typed shortcuts

A shortcut at the start of a line changes the block. {kbd}`Backspace` right after it gives the characters back as text. A backtick starts inline code, and the backticks never show. Three backticks on an empty line make a code block with a field for its language.

## Lists and to-dos

`- [ ]`, `- [x]`, `- [X]`, `[ ]`, `[x]` or `[X]` and a space make a to-do. In a list, the box opens in that item. A click on the box ticks or unticks it.

| You press | Where | What happens |
| --- | --- | --- |
| {kbd}`Enter` | In a to-do | A new, unticked to-do takes the words after the caret |
| {kbd}`Enter` | Before the box | An empty to-do appears above |
| {kbd}`Enter` | On an empty to-do | The list ends and the box goes |
| {kbd}`Enter` | On an empty nested to-do | It moves out one level and stays a to-do; the ones after it go under it |
| {kbd}`Tab` | In a list item | The item nests |
| {kbd}`Shift Tab` | In a list item | The item moves out; at the top level it becomes plain text |
| {kbd}`Backspace` | At the start of a to-do | The box goes with the list; a nested one keeps its box |
| {kbd}`Backspace` | In an empty item | The item goes; the caret ends the line before |
| {kbd}`Backspace` | At the start of a line under a to-do list | The words join the last to-do |
| {kbd}`Delete` | At the end of a to-do, before another | The words join; the second box goes, its items stay |
| {kbd}`Delete` | Before a box | The box goes; a plain item is left |

A to-do that leaves its list, by any key or by a kind from `/`, becomes plain text. The box is always written with a space after it. {kbd}`Tab` and {kbd}`Shift Tab` never move the focus out of the note.

## Other keys

{kbd}`Ctrl A` selects the block's text; press it again for the whole note. {kbd}`Backspace` at the start of a heading or a quote makes it plain text.

## Paste and copy

Pasted Markdown becomes blocks. This also holds for Markdown copied from a code editor or a chat. A copy of a rendered page is read as a page. Code that VS Code marks as another language is not read as Markdown. HTML in pasted text becomes text, and a link to an unsafe address keeps only its words. {kbd}`Ctrl Shift V` pastes the text as it is. Inside a code block, text is pasted as it is.

What you copy from a note pastes elsewhere as Markdown.

## Undo

Each note keeps its own undo while you work in other tabs. **Edit source** and diagrams keep their own. Undo is kept in memory for the 20 files used last. Reloading the window or switching the hub starts it afresh. A renamed file keeps its undo; a trashed and restored file starts afresh. A change made on disk by another app is one undo step.

## Source, Vim and Helix

In **Edit source**, {menu}`Settings > Editor` can turn on Vim or Helix keys; the foot shows the mode, and `:w` saves. In a sealed note or an example, you can move, select and copy; an edit says *Read-only*.

## See also

- [[guides/write/edit-a-note|Edit a note]]
- [[reference/note-syntax|Note syntax]]
