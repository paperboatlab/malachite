# Commands

Every command of Malachite, as its menus have them. The search finds them too, also by other words: press {kbd}`Ctrl K`, type *kernel*, and it offers **Restart the Julia session** and **Restart the Python session**. A line below the list says what the selected command does.

A command that can't run now is grey and says what is missing, such as *open a note first*.

```reference commands
```

## In the Note menu

| Command | What it does |
| --- | --- |
| **New note from a template…** | Starts a note from a [[guides/write/create-a-note\|template]] that a package brings |
| **Insert Julia cell**, **Insert Python cell** | Puts a [[guides/run/run-cells\|cell]] for code where the cursor is |
| **Insert table** | Puts a [[guides/write/make-a-table\|table]] of three columns there |
| **Insert diagram** | Makes a [[guides/write/draw-a-diagram\|diagram]] and shows it there |
| **Insert web link…** | Asks for an address and puts a link to it there |
| **Insert web embed…** | Asks for the address of a [[guides/write/add-pictures-and-files\|picture on the web]] and shows it there |
| **Create all missing** | Makes every file that the note [[guides/write/link-notes\|links to]] and that isn't there. The number beside it says how many |
| **Run all cells** | Runs every cell and script of the note, from top to bottom. When one fails, those below it are skipped |
| **Seal…** | [[guides/organise/seal-a-note\|Locks the note]] with its results |
| **Show in graph** | Opens **Graph** with this note and the notes around it |
| **Restart the Julia session**, **Restart the Python session** | Starts the language afresh, without the variables |
| **Make a package…** | Puts files of the hub into a [[guides/organise/make-a-package\|package]] for others |
| **Manage runtimes…** | Opens the page of the [runtimes](pb:paperboat/concepts/runtimes) in the Launcher |
| **Show the trash** | Opens the [[reference/interface#trash-panel\|trash]] below **Files** |
| **Empty the trash…** | Deletes what is in the trash, for good |

## In the Edit and View menus

| Command | What it does |
| --- | --- |
| **Undo**, **Redo** | Takes back your last change in the note, or makes it again. While you are in **Files**, it is the last move, new name or deletion |
| **Rename…** | Gives the open file another name or folder. The [[guides/organise/manage-files\|links to it follow]] |
| **Copy link** | Copies a link to the file, such as `[[Drain test]]`, for another note |
| **Copy path** | Copies where the file is in the hub, such as `reports/Drain test.md` |
| **Move to trash** | Takes the file away. You can [[guides/organise/manage-files#get-back-a-deleted-file\|get it back]] |
| **Find and replace…** | Finds words in the open note, and changes them |
| **Notes**, **Views**, **Graph**, **Log** | Goes to a [[reference/interface#rail\|page]] of the window |
| **Files**, **Links** | Shows or hides the panel at the left, or at the right |
| **All files** | Shows in **Files** also [[guides/organise/manage-files#choose-what-files-shows\|what is left out]] otherwise |
| **Edit source** | Shows the Markdown of the note. **Back to the note** takes you back |
| **Bigger note text**, **Smaller note text** | Changes the size of the text in every note, from 80 % to 160 % |
| **Note text at its usual size** | Goes back to 100 % |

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

| Command | What it does |
| --- | --- |
| **Keep open** | Keeps the tab of a file that you only looked at |
| **Open in reader** | Opens the hub [[guides/share/read-a-hub\|as a book]], at this note |
| **Export hub as a site…** | Writes the hub as a [[guides/share/export-a-site\|website]] |
| **Export note as HTML…** | Writes the note as [[guides/share/export-a-note\|one page]] that any browser opens |
| **Open example:** and its name | Opens an [[guides/organise/open-an-example\|example]] of your packages |

## In a shared hub

A guest in a [[guides/share/work-in-a-shared-hub|shared hub]] works on the computer of somebody else. The commands that open other files and folders there aren't shown, and neither are those for templates, packages, runtimes, examples and the website. When only the owner may run cells, **Run all cells** is grey. A hub that is shared from Paperboat, and not from Malachite alone, has **Sign out of shared hub** in the File menu.

## In a terminal

`paperboat` and `malachite` do much of this without a window: they make and move hubs, restore versions and write the website. [[reference/command-line|Command line]] has them all.

## See also

- **Topics:** [[guides/see-results/search-a-hub|Search a hub]], [[guides/organise/arrange-the-window|Arrange the window]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]], [[reference/interface|Interface]], [[reference/command-line|Command line]]
