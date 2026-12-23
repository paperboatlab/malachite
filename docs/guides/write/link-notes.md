# Link notes

Use this to connect notes and files, and to show one file inside another.

> [!note] Picture: malachite-link-notes-picker
> **Shows:** the list of notes that opens when you type two square brackets.
> **State:** a copy of the example Tank Lab; *Pump check* open; on a new line `See [[` typed, then `sensor` in the list.
> **Crop:** the list with the line above it.
> **Alt:** A list of notes and headings that match the word sensor.
> **Caption:** Type `[[` and a part of the name. {kbd}`Enter` puts the link in.

> [!note] Picture: malachite-link-notes-menu
> **Shows:** the keys and the menu of a link.
> **State:** a copy of the example Tank Lab; *Pump check* open; the pointer on the link *step-response-5cm*, its ⋯ menu open.
> **Crop:** the paragraph and the menu.
> **Alt:** A link with a pencil and a menu key beside it, the menu open.
> **Caption:** Point at a link to change it.

## Link to a note or file

1. Type `[[`.
2. Type part of the name.
3. Press {kbd}`Enter` on the file you want.

A click on the link opens the file: a note in Malachite, another app's file in its app when it is installed.

## Embed a file

1. Type `![[` on an empty line.
2. Choose the file.

The note draws the file read-only, with a key to open it. [[reference/embeds|Embeds]] says what each kind draws.

## Link to what is not written yet

1. Type `[[pump check]]` for a note, or `![[models/plant.jl]]` for a script.
2. The link shows as *not written yet*.
3. Click it.

The file is made where the link says, with a starter inside, and its folders if needed. A plain name is made beside the note; a path in `[[ ]]` starts at the hub's root. **Undo** removes the file and the folders it made while they are empty. Other kinds of file are not offered, and an example offers none. {menu}`Note > Create all missing` makes all of them at once. Undo moves them to the trash.

## Change a link

1. Point at the link and press the ⋯ beside it, or right-click it.
2. Choose from the menu. A file has **Open**, **Rename…**, **Copy link**, **Edit link** and **Move to trash**. A link not written yet has **Create & open**, **Edit link** and **Copy link**. An embed has **Open**, **Rename…**, **Copy link**, **Edit embed** and **Move to trash**. Sealed notes and examples show none of these.

## Variations

- **A heading:** `[[note#Heading]]`.
- **Other words:** `[[note|the words shown]]`.
- **A web page:** type `[[https://example.org]]`, or choose {menu}`Note > Insert web link…`.
- **Markdown links:** `[words](path.md)` works too, with a path from the note's folder.

## Rename without breaking links

**Rename…** and moving a file rewrite every link that named it, and the dialog says how many first. That covers `[[links]]`, embeds, `toctree` lines, Markdown links, images and reference lines. The words after `|`, the `#part`, a title, `%20` and `<…>` stay as written. A plain name stays plain where it still finds the file; else it becomes a path.

Moving a note rewrites its own relative paths. A moved folder's contents keep theirs. Web and absolute addresses are left alone, and so are links in code and comments.

Undo the rename and the links come back with it. Sealed notes keep the old name, and a notification counts them. If a file was renamed outside Malachite, its menu in Files offers **Rewrite links to this note** (or **to this file**) once the history has seen the rename.

## If it doesn't work

- **The link says *not written yet* though the file exists:** check the path. A plain name finds a file by name; a path is from the hub's root. See [[concepts/links-and-contents|Links and contents]].

## See also

- [[guides/see-results/explore-links|Explore links]]
- [[reference/note-syntax|Note syntax]]
