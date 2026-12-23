# Link notes

Use this to connect notes and files, and to show one file inside another.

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
2. Click the link, which shows as *not written yet*.
3. Choose to create it.

The file is made where the link says, with a starter inside. {menu}`Note > Create all missing` makes all of them at once. Undo moves them to the trash.

## Change a link

1. Point at the link and press the ⋯ beside it, or right-click it.
2. Choose **Rename…**, **Copy link**, **Edit link** or **Move to trash**.

## Variations

- **A heading:** `[[note#Heading]]`.
- **Other words:** `[[note|the words shown]]`.
- **A web page:** type `[[https://example.org]]`, or choose {menu}`Note > Insert web link…`.
- **Markdown links:** `[words](path.md)` works too, with a path from the note's folder.

## Rename without breaking links

**Rename…** and moving a file rewrite every link that named it, and the dialog says how many first. Sealed notes are not changed. If a file was renamed outside Malachite, its menu in Files offers **Rewrite links to this note** once the history has seen the rename.

## If it doesn't work

- **The link says *not written yet* though the file exists:** check the path. A plain name finds a file by name; a path is from the hub's root. See [[concepts/links-and-contents|Links and contents]].

## See also

- [[guides/see-results/explore-links|Explore links]]
- [[reference/note-syntax|Note syntax]]
