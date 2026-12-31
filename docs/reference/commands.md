# Commands

Every command of Malachite, as its menus have them. The search finds them too, also by other words: press {kbd}`Ctrl K`, type *kernel*, and it offers **Restart the Julia session** and **Restart the Python session**. A line below the list says what the selected command does.

A command that can't run now is grey and says what is missing, such as *open a note first*.

```reference commands
```

## More about some commands

| Command | Good to know |
| --- | --- |
| **Undo**, **Redo** | While you are in **Files**, they are about the last move, new name or deletion there. |
| **Rename…** | The file stays in its folder, unless you change the path before the name. [[guides/organise/manage-files\|Manage files]] says what happens to links. |
| **Copy link**, **Copy path** | A link looks like `[[Drain test]]`, a path like `reports/Drain test.md`. |
| **All files** | [[guides/organise/manage-files#choose-what-files-shows\|Choose what Files shows]] lists what is left out otherwise. |
| **Edit source** | While you see the source, the command is called **Back to the note**. |
| **Slides** | [[guides/share/show-slides\|Show a note as slides]]. It is grey until the note has a `---` line. While the slides show, **Edit source**, **Find** and the text size are grey. |
| **Present** | [[guides/share/show-slides#present-the-slides\|Present the slides]] on the whole screen. It is grey until the note has a `---` line. |
| **Insert callout** | A [[reference/note-syntax#callouts\|callout]] at the cursor, and the list of its kinds |
| **Insert Julia cell**, **Restart the Julia session**, and the same for Python | They are there only for the [[guides/run/run-cells\|languages your computer can run]]. |
| **Bigger note text**, **Smaller note text** | The size goes from 80 % to 160 %. |
| **New note from a template…** | A [[guides/write/create-a-note\|template]] comes with a package. |
| **Insert table**, **Insert algorithm**, **Insert diagram** | Each has a page: [[guides/write/make-a-table\|Make a table]], [[guides/write/write-an-algorithm\|Write an algorithm]], [[guides/write/draw-a-diagram\|Draw a diagram]]. |
| **Create all missing** | It makes scripts, tables and other files as well as notes. The number beside it says how many. |
| **Run all cells** | It runs the [[guides/run/run-a-script\|scripts]] in the note too. When one of them fails, those below it are skipped. |
| **Seal…** | [[guides/organise/seal-a-note\|Seal a note]] says what a seal keeps, and how to take it off. |
| **Make a package…** | [[guides/organise/make-a-package\|Make a package]] goes through the dialog. |
| **Show the trash** | The [[reference/interface#trash-panel\|trash]] opens below **Files**. |

## In every Paperboat app

These commands do the same in every app.

| Command | Keys | What it does |
| --- | --- | --- |
| **File › New note** | {kbd}`Ctrl N` | Makes an [[guides/write/create-a-note\|empty note]], or another file |
| **File › Open file…** | {kbd}`Ctrl O` | Opens a file, with the hub around it |
| **File › Open folder…** | {kbd}`Ctrl Shift O` | Opens a hub by its folder |
| **File › Open recent** | | Opens a hub or a file that you had open before |
| **File › Open a hub…** | | Shows [[guides/organise/manage-hubs\|your hubs]] to choose from |
| **File › Save** | {kbd}`Ctrl S` | Writes the note to its file |
| **File › Save as…** | {kbd}`Ctrl Shift S` | Saves a copy in the hub, and goes on in it |
| **File › Close file** | {kbd}`Ctrl W` | Closes the tab |
| **File › Close hub** | | Goes back to the Start page |
| **File › Settings…** | {kbd}`Ctrl ,` | Opens the [[reference/settings\|settings]] |
| **Edit › Editor keys** | | Standard keys, or those of Vim or Helix |
| **View › Focus mode** | {kbd}`Ctrl Shift F` | Folds all panels away, and brings them back |
| **View › Theme** | | Light, Dark, or as your computer has it |
| **View › Show files** | {kbd}`Ctrl Shift E` | Puts the keyboard into **Files** |
| **View › Switch app…** | {kbd}`Alt A` | Goes to another app on the same folder |
| **View › Screenshot and annotate…** | | Takes a [[guides/share/take-a-screenshot\|picture of the window]] to draw on |
| **View › Screenshot the window to the clipboard** | | Copies a picture of the window |
| **View › Retake the last screenshot** | | Takes it again, with your marks |
| **Help › Search…** | {kbd}`Ctrl K` | Opens the [[guides/see-results/search-a-hub\|search]] |

**Open a hub…** is there in a Paperboat window. In a browser, use **Open folder…** or **Open recent**.

## Only in the search

Some commands are in no menu. Press {kbd}`Ctrl K` and type a word of their name:

| Command | What it does |
| --- | --- |
| **Keep open** | Keeps the tab of a file that you only looked at |
| **Open in reader** | Opens the hub [[guides/share/read-a-hub\|as a book]], at this note |
| **Export hub as a site…** | Writes the hub as a [[guides/share/export-a-site\|website]] |
| **Export note as HTML…** | Writes the note as [[guides/share/export-a-note\|one page]] that any browser opens |
| **Export note as PDF…** | Makes [[guides/share/export-a-note#make-a-pdf\|pages to print or send]] of the note |
| **Export slides as PDF…** | Shows the note as slides and opens the window that [[guides/share/show-slides#export-the-slides\|exports them]], as PDF or HTML |
| **Open example:** and its name | Opens an [[guides/organise/open-an-example\|example]] of your packages |

[[guides/see-results/search-a-hub|Search a hub]] shows what else the field finds.

## In a shared hub

A guest in a [[guides/share/work-in-a-shared-hub|shared hub]] works on the computer of somebody else. The commands that open other files and folders there aren't shown, and neither are those for templates, packages, runtimes, examples and the website. When you [[guides/share/work-in-a-shared-hub#run-cells|may not run cells]], **Run all cells** is grey. A hub that is shared from Paperboat, and not from Malachite alone, has **Sign out of shared hub** in the File menu.

## In a terminal

`paperboat` and `malachite` do much of this without a window: they make and move hubs, restore versions and write the website. [[reference/command-line|Command line]] has them all.

## See also

- **Topics:** [[guides/see-results/search-a-hub|Search a hub]], [[guides/organise/arrange-the-window|Arrange the window]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]], [[reference/interface|Interface]], [[reference/command-line|Command line]]
