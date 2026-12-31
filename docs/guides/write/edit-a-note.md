# Edit a note

You edit a note as it reads. What you type takes its final form at once, so there is no preview to switch to, and the file stays plain Markdown.

A note is made of blocks: a heading, a paragraph, a list, a table, a cell. {kbd}`Enter` starts the next one, and {kbd}`Shift Enter` a new line in the same paragraph. When the note ends with a table or a cell, click below it to write on.

## Shape a line as you type

A few characters at the start of a line decide what the line becomes. Type `## Setup`, and as soon as the space is there, the line is a heading. The same goes for `- ` (a list), `1. ` (a numbered list), `[] ` (a to-do) and `> ` (a quote). Type `---` on an empty line for a separator. Three backticks with a language behind them, as in ```` ```python ````, and {kbd}`Enter` begin a block of code. `[!` opens the list of [[reference/note-syntax#callouts|callouts]], frames for a hint or a warning.

Press {kbd}`Backspace` right after the change to get the characters back as text. [[reference/note-syntax|Note syntax]] shows every form with its result.

## Insert a block from the menu

Type `/` on an empty line, or after a space, to see everything a note can hold. Go on typing to narrow the list, for example `/eq` for an equation, and press {kbd}`Enter`.

![A menu with blocks to insert: a code block, an algorithm, an equation, snippets of Julia and Python, text and headings.](../../shots/malachite-edit-a-note-slash-light.webp)

*Type `/` on an empty line, then a few letters of what you want.*

| Group | What it has |
| --- | --- |
| Math & code | Code block, algorithm, equation, and a Julia and a Python snippet for the [[guides/run/run-cells\|languages your computer can run]] |
| Basic | Text, headings 1 to 3, lists, to-do, quote |
| Insert | Separator, table, a note or file, image, video, audio, diagram |
| Inline | Bold, italic, strikethrough, code, a formula, a link or an embed in the line |

{kbd}`Esc` closes the menu and leaves the `/` as text.

## Format words

Select words, and a small bar appears above them.

![A small bar with bold, italic, strikethrough, code, link and formula above selected words.](../../shots/malachite-edit-a-note-format-light.webp)

*The bar appears over the words you select.*

You can type the marks instead: `**bold**`, `*italic*`, `~~struck out~~` and `` `code` ``. The format starts with the opening mark and ends with the closing one, or with {kbd}`Esc`.

## Move and change blocks

Point at a block. A small sign at its left shows what kind it is. Click the sign for a menu that adds a block below, deletes, duplicates or moves this one, or turns it into another kind, for example a paragraph into a heading.

Drag the sign to move the block. A line shows where it will stand. Near the top or the bottom edge the note scrolls, so that you can take a block a long way. {kbd}`Esc` cancels the move while you still hold the block.

The keyboard does the same. {kbd}`Esc` selects the block the cursor is in; then:

| Keys | What they do |
| --- | --- |
| {kbd}`Up`, {kbd}`Down` | Select the block above or below |
| {kbd}`Shift Up`, {kbd}`Shift Down` | Select more blocks |
| {kbd}`Alt Shift Up`, {kbd}`Alt Shift Down` | Move the selected blocks |
| {kbd}`Ctrl D` | Duplicate them |
| {kbd}`Del` | Delete them |
| {kbd}`Enter` | Go back to typing |

While several blocks are selected, a drag moves all of them, and the menu works on all of them. So **Turn into** makes three paragraphs into one numbered list, and code, tables and embeds between them stay as they are.

{kbd}`Ctrl A` selects the text of one block. Press it again for the whole note.

{kbd}`Backspace` at the start of a line under a code block, a formula, a separator or a picture selects that block and changes nothing. A second press deletes it. At the start of the line under a quote, it takes the words to the end of the quote.

## Paste

Markdown that you paste becomes blocks, whether it comes from a web page, a chat or a code editor. {kbd}`Ctrl Shift V` pastes it as plain text, with its marks. What you copy from a note arrives in other programs as Markdown.

## Find and replace

{kbd}`Ctrl F` opens a bar above the note with **Find** and **Replace**. It can match the case, whole words, or a regular expression. To look through the whole hub, [[guides/see-results/search-a-hub|search it]].

## Edit the Markdown itself

Choose {menu}`View > Edit source` to see the file as it is on disk, and {menu}`View > Back to the note` to return. Malachite writes blocks that you didn't touch exactly as they were, so a file you keep in a repository shows only your changes.

The source can use the keys of Vim or Helix: choose them in {menu}`Edit`, or in {menu}`Settings > Editor`.

## Save and undo

A note saves itself about a second after you stop typing, and {kbd}`Ctrl S` saves at once. The head of the note says *saving…* and *saved*.

If you close Malachite's window before some of your text is saved, it asks *Save changes to drain-test.md?*, with **Cancel**, **Don't save** and **Save**. It asks the same about a [[guides/write/draw-a-diagram#save-a-drawing|drawing]] or a [[guides/write/add-pictures-and-files#edit-a-picture|picture]] that you changed and haven't saved. For more than one file the title gives their number, and their names stand below it. When a file can't be written, the window stays open and the question says why. When Malachite runs in a tab of a browser, the browser shows a warning of its own, which names no file.

When somebody puts the note in the trash from another window while you have it open, nothing more is written to it. The text stays on your screen under *Moved to the trash*, with **Restore**: see [[guides/organise/manage-files#get-back-a-deleted-file|Get back a deleted file]]. If some of it isn't saved, closing its tab asks *Save changes to drain-test.md?*, and **Save** asks for a name to save it under.

{kbd}`Ctrl Z` takes back your last change, also after you looked at other notes in between. It forgets what you did before you reloaded the window or changed the hub. For anything older, [[guides/organise/restore-a-version|restore a version]].

## When the file changes elsewhere

Another program may write the same file while you have it open: an editor, a script, a sync app. Malachite puts its changes and yours together when they are in different lines. When both changed the same line, a dialog asks:

| Choice | What happens |
| --- | --- |
| **Load from disk** | The other program's lines win. Your changes in other lines stay. |
| **Keep mine** | Your lines win. The file as it was stays in its versions. |
| **Not now** | Nothing is written. Malachite asks again when you type on or save. |

When the other writer is a second window of Malachite, yours or in a [[guides/share/work-in-a-shared-hub|shared hub]], and **Keep mine** is pressed there, your window says *Your changes to drain-test.md were replaced*. **Show them** opens the version that has your lines, so you can copy them or restore it.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The note takes no typing | It is [[guides/organise/seal-a-note\|sealed]], or you are in an example. Copy the example to change it. |
| A message says the note isn't saved | The disk is full or the file is read-only. Your text stays in the window: free some room or change the file's permissions, then press {kbd}`Ctrl S`. |

## See also

- **Topics:** [[guides/write/write-lists-and-to-dos|Write lists and to-dos]], [[guides/write/link-notes|Link notes]], [[guides/organise/arrange-the-window|Arrange the window]]
- **Reference:** [[reference/note-syntax|Note syntax]], [[reference/shortcuts|Keyboard shortcuts]]
