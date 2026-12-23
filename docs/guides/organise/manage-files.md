# Manage files

Use this to create, rename, move and tidy the files of a hub.

> [!note] Picture: malachite-manage-files-menu
> **Shows:** the menu of a note in **Files**.
> **State:** a copy of the example Tank Lab; the folder `projects/tank-level/notes` open in **Files**; a right-click on `pump-check.md`.
> **Crop:** the **Files** panel and the menu.
> **Alt:** A tree of files with the menu of one note: open, seal, make a package, rename, copy a link, move to trash.
> **Caption:** A right-click opens the menu of a file or folder.

> [!note] Picture: malachite-manage-files-trash
> **Shows:** the trash of a hub with two files in it.
> **State:** a copy of the example Tank Lab; `sweep.jl` and a note *Old pump check* moved to the trash; **Trash** chosen in the ⋯ menu of **Files**.
> **Crop:** the **Trash** panel.
> **Alt:** The trash with two files, each with its folder, the day it was deleted and a key to restore it.
> **Caption:** The trash takes the place of the tree. **Files** brings the tree back.

1. Right-click a file or folder in Files.
2. Choose **New file here…**, **New folder here**, **Rename…** or **Move to trash**.

To move a file, drag it onto a folder. A folder with over 100 files asks first. **Move to trash** does not ask. Each of these is one step that {kbd}`Ctrl Z` takes back while Files has the focus, and {kbd}`Ctrl Shift Z` does again; {menu}`Edit > Undo` names it. Unsaved text is saved before a move. Undo puts diagrams and rewritten links back too, and a trashed file's tabs reopen.

The keys in Files are {kbd}`F2` to rename and {kbd}`Del` to trash. {kbd}`Left` and {kbd}`Backspace` go up to the folder above.

## Variations

- **Important files and All files:** Files shows your own files. To see generated and settings files too, choose **All files** in the ⋯ menu at the head of Files, or {menu}`View > All files`.
- **Order:** **Contents order** or **By name**, in the same menu. See [[guides/organise/set-contents-order|Set the contents order]].
- **Folder icons:** **Set icon…** on a folder picks an emoji; search it or take a recent one. **Reset icon**, in the menu or at the foot of the picker, removes it. Each is an undo step. Other people see the icon too.
- **Undo a new file:** it goes to the trash, with a warning if you changed it.
- **Reveal:** **Reveal in Files** on a tab shows its file in the tree; **Reveal in file manager** shows it on your computer.
- **Web pages:** an `.html` file opens as source, with **Open in browser**. The page runs apart from Malachite and reaches only the hub's files, never `.paperboat/` or hidden ones.

## If it doesn't work

- **Undo refuses:** something is now in the way, such as a new file with the old name. Move it and try again.

## See also

- [[guides/write/link-notes|Link notes]]: what a rename does to links.
- [[guides/organise/manage-files|Use the trash]]
