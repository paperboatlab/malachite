# Keyboard shortcuts

Every key of Malachite. The window lists those of its commands too: press {kbd}`Ctrl /`, or choose {menu}`Help > Keyboard shortcuts`.

## Commands with a key

```reference keys
```

These keys are in no menu:

| Keys | What they do |
| --- | --- |
| {kbd}`Ctrl \` | Shows the names beside the icons at the left edge, or hides them |
| {kbd}`Alt`, {kbd}`F10` | In a narrow window: opens **Menu**, the one button that holds the menus there |

## While you write a note

| Keys | What they do |
| --- | --- |
| `/` | Opens the [[guides/write/edit-a-note\|menu of blocks]] |
| `[[`, `![[` | Offers the files of the hub, to link to one or to show it |
| {kbd}`Enter` | Starts the next paragraph, or the next item of a list. On an empty item it ends the list |
| {kbd}`Shift Enter` | Starts a new line in the same paragraph |
| {kbd}`Tab`, {kbd}`Shift Tab` | Moves an item of a list in, or out |
| {kbd}`Backspace` | Right after a line became a heading or a list: brings back what you typed |
| {kbd}`Ctrl Enter` | Runs the cell that the cursor is in |
| {kbd}`Ctrl A` | Selects the text of the block. Pressed again, the whole note |
| {kbd}`Ctrl Home`, {kbd}`Ctrl End` | Goes to the start of the note, or to its end |
| {kbd}`Ctrl Shift V` | Pastes as plain text |
| {kbd}`Ctrl Y` | Makes the change again, as {kbd}`Ctrl Shift Z` does |
| {kbd}`Esc` | Ends bold, italic or code. Pressed again, it selects the block |

Bold and italic have no key. Type the marks, as in `**bold**`, or select the words and use the bar above them.

## With a block selected

{kbd}`Esc` selects the block that the cursor is in.

| Keys | What they do |
| --- | --- |
| {kbd}`Up`, {kbd}`Down` | Selects the block above, or below |
| {kbd}`Shift Up`, {kbd}`Shift Down` | Selects more blocks |
| {kbd}`Alt Shift Up`, {kbd}`Alt Shift Down` | Moves the blocks |
| {kbd}`Ctrl D` | Duplicates the blocks |
| {kbd}`Ctrl C`, {kbd}`Ctrl X` | Copies or cuts them, as Markdown for other programs |
| {kbd}`Del`, {kbd}`Backspace` | Deletes them |
| {kbd}`Enter`, {kbd}`Esc` | Goes back to the text |

Moving and duplicating work while you type too, on the block with the cursor. While you [[guides/write/edit-a-note#move-and-change-blocks|drag a block]] with the mouse, {kbd}`Esc` cancels the move.

## In special blocks

| Keys | Where | What they do |
| --- | --- | --- |
| {kbd}`Tab`, {kbd}`Shift Tab` | In a table | Goes to the next cell, or the one before |
| {kbd}`Enter` | In a table | Goes to the cell below. In the last row it adds a row |
| {kbd}`Enter` | In an [[guides/write/write-an-algorithm\|algorithm]] | Goes to the next field, and after the last one adds a step. In an empty step it leaves the loop or the choice |
| {kbd}`Backspace` | In an empty step of an algorithm | Removes the step |
| {kbd}`Up`, {kbd}`Down`, {kbd}`Left`, {kbd}`Right` | On the dots of a step | Moves the step: past the others, out of a loop, or into one |
| {kbd}`Esc` | In an algorithm or an equation | Closes it |
| {kbd}`Enter` | In the field of a formula | Puts the formula into the sentence |
| {kbd}`Alt Up`, {kbd}`Alt Down` | In a [[guides/organise/set-contents-order\|contents list]] | Moves the line |

## In the bar for finding

| Keys | What they do |
| --- | --- |
| {kbd}`Enter`, {kbd}`Shift Enter` | Goes to the next match, or the one before. In **Replace**, {kbd}`Enter` changes the match |
| {kbd}`Esc` | Closes the bar |

## In the source and in scripts

{menu}`View > Edit source`, a script and a data file show their text in an editor for code. It has keys of its own:

| Keys | What they do |
| --- | --- |
| {kbd}`Ctrl D` | Selects the word, and then its next match too |
| {kbd}`Ctrl Shift L` | Selects every match of the selected text |
| {kbd}`Ctrl Alt Up`, {kbd}`Ctrl Alt Down` | Puts a second cursor in the line above, or below |
| {kbd}`Alt` and a drag | Puts a cursor in every line that you drag over |
| {kbd}`Alt L` | Selects the line |
| {kbd}`Alt Up`, {kbd}`Alt Down` | Moves the line up, or down |
| {kbd}`Shift Alt Up`, {kbd}`Shift Alt Down` | Copies the line above, or below |
| {kbd}`Ctrl Shift K` | Deletes the line |
| {kbd}`Ctrl /` | Makes the line a comment, or a line of code again |
| {kbd}`Tab`, {kbd}`Shift Tab` | Moves the line in, or out. In a table, goes to the next cell or the one before |
| {kbd}`F3`, {kbd}`Shift F3` | Goes to the next match, or the one before |
| {kbd}`Ctrl Alt G` | Goes to the line whose number you type |
| {kbd}`Ctrl Space` | Opens the list of names that fit, once a cell of the hub has run |

With the [[reference/settings#editor|keys of Vim or Helix]] this editor takes theirs. {kbd}`Ctrl S` and the keys that run cells stay the same.

## In a diagram

| Keys | What they do |
| --- | --- |
| {kbd}`V`, {kbd}`R`, {kbd}`D`, {kbd}`A`, {kbd}`T` | Choose **Select**, **Box**, **Decision**, **Arrow** or **Label** |
| {kbd}`Enter` | Opens the text of the selected shape. In the text it starts a new line |
| {kbd}`Ctrl Enter`, {kbd}`Esc` | Ends the text |
| {kbd}`Del`, {kbd}`Backspace` | Deletes what is selected |
| {kbd}`Ctrl Z`, {kbd}`Ctrl Shift Z` | Takes back the last step of the drawing, or makes it again |
| {kbd}`Esc` | On the canvas: writes the drawing and closes it |

## In Files

| Keys | What they do |
| --- | --- |
| {kbd}`Up`, {kbd}`Down` | Goes to the row above, or below |
| {kbd}`Right`, {kbd}`Left` | Opens a folder, or closes it |
| {kbd}`Backspace` | Goes to the folder around the row. It never deletes |
| {kbd}`Enter`, {kbd}`Space` | Opens the file, or the folder |
| {kbd}`F2` | Renames the file or the folder |
| {kbd}`Del` | Moves it to the trash. On a Mac, press {kbd}`⌘ Backspace` |
| {kbd}`Ctrl Z`, {kbd}`Ctrl Shift Z` | Takes back the last step in the tree, or makes it again |

## On slides

| Keys | What they do |
| --- | --- |
| {kbd}`PageDown`, {kbd}`PageUp` | Scrolls the [[guides/share/show-slides\|slides]] |
| {kbd}`Up`, {kbd}`Down`, {kbd}`Left`, {kbd}`Right` | On a block that has the keyboard: [[guides/share/show-slides#move-and-resize-blocks\|moves it]] |
| {kbd}`Ctrl Z`, {kbd}`Ctrl Shift Z` | Takes back the last move or size, or makes it again |

While you [[guides/share/show-slides#present-the-slides|present]]:

| Keys | What they do |
| --- | --- |
| {kbd}`Right`, {kbd}`Space`, {kbd}`PageDown` | The next slide |
| {kbd}`Left`, {kbd}`PageUp` | The slide before |
| {kbd}`Esc` | Ends the talk |

## In the reader, and in the window of this guide

| Keys | What they do |
| --- | --- |
| {kbd}`Ctrl K` | Searches the pages |
| {kbd}`Ctrl B` | Shows the contents, or hides them |

## One key in several places

| Key | Where | What it does |
| --- | --- | --- |
| {kbd}`Ctrl Z` | In a note | Takes back your last change of the text |
| | In **Files** and on **Views** | Takes back the last move, new name or deletion |
| {kbd}`Ctrl B` | In the window | Shows or hides **Files** |
| | In the reader | Shows or hides the contents |
| {kbd}`Ctrl /` | In the source and in scripts | Makes the line a comment |
| | Elsewhere | Shows the keyboard shortcuts |
| {kbd}`F1` | In a panel or a dialog | Opens this guide at the section about it, in a [[reference/interface#help\|window over your work]] |
| | In that window | Closes it |
| | Elsewhere | Opens the window where you left it, or closes it |

## Tips

- In a browser, {kbd}`Ctrl N`, {kbd}`Ctrl W` and a few others belong to the browser. A Paperboat window has them all.
- In an example and in a [[guides/organise/seal-a-note|sealed note]], the keys that would change the text do nothing. Those for moving, copying and searching work.
- The commands for screenshots have no key. Press {kbd}`Ctrl K` and type `screenshot`.

## See also

- **Topics:** [[guides/write/edit-a-note|Edit a note]], [[guides/organise/arrange-the-window|Arrange the window]]
- **Reference:** [[reference/commands|Commands]], [Keyboard shortcuts of every app](pb:paperboat/reference/shortcuts)
