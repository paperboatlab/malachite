# Link notes

A link joins two notes, or a note and a file. Malachite follows it in both directions: the note you link to shows, under **Backlinks**, that you mentioned it. When you rename a file, its links are rewritten.

## Link to a note or a file

Type `[[` and a part of the name, choose the note in the list, and press {kbd}`Enter`.

> [!note] Picture: malachite-link-notes-picker
> **Shows:** the list of notes that opens when you type two square brackets.
> **State:** a copy of the example Tank Lab; *Pump check* open; on a new line `See [[` typed, then `sensor` in the list.
> **Crop:** the list with the line above it.
> **Alt:** A list of notes and headings that match the word sensor.
> **Caption:** Type `[[` and a part of the name. {kbd}`Enter` puts the link in.

The list also has the headings of your notes, shown as `note › Heading`, and the other files of the hub: scripts, data, flows. A click on the link opens the note. A file of another Paperboat app opens in that app.

To link words you have already written, select them first and then type `[[`. The words stay, and the link lies behind them.

| You write | The link goes to |
| --- | --- |
| `[[pump-check]]` | The note `pump-check.md`, wherever it is in the hub |
| `[[pump-check#Result]]` | The heading *Result* in it |
| `[[pump-check\|the pump test]]` | The same note, with your own words |
| `[[#Result]]` | A heading in this note |
| `[[https://example.org]]` | A web page |

An ordinary Markdown link, `[the pump test](pump-check.md)`, works too. Its path starts at the folder of the note.

## Create a note from a link

Link to a note before you write it. Type `[[Valve check`. When nothing in the hub has that name, the list offers **Create “Valve check”**: press {kbd}`Enter`, and the note exists and is linked. **Undo** in the message that follows takes it back.

A link that somebody typed by hand, or a script wrote, may also name a file that isn't there. It shows as *not written yet*, and a click on it creates the file with a first line or two inside. That works for notes, diagrams, tables, and the files of Julia, Python, Simplicial and Articula. {menu}`Note > Create all missing` creates every file the open note still lacks.

## Change a link

Point at a link. The pencil changes where it goes. The **⋯** menu acts on the note behind it: open it, rename it, copy the link, or move the note to the trash.

> [!note] Picture: malachite-link-notes-menu
> **Shows:** the buttons and the menu of a link.
> **State:** a copy of the example Tank Lab; *Pump check* open; the pointer on the link *step-response-5cm*, its ⋯ menu open.
> **Crop:** the paragraph and the menu.
> **Alt:** A link with a pencil and a menu button beside it, the menu open.
> **Caption:** Point at a link to change it.

## Rename a note that others link to

Rename a note with {menu}`Edit > Rename…`, or from its menu in **Files**. The dialog says how many links it is about to rewrite, for example *Rewrites 4 links across 3 notes*. The same happens when you drag a file to another folder.

| Link before | After renaming `pump-check` to `pump-test` |
| --- | --- |
| `[[pump-check]]` | `[[pump-test]]` |
| `[[pump-check#Result\|the test]]` | `[[pump-test#Result\|the test]]` |
| `![[pump-check]]` | `![[pump-test]]` |
| `[the test](pump-check.md)` | `[the test](pump-test.md)` |

Undo the rename, and the links go back with it. [[guides/organise/seal-a-note|Sealed]] notes keep the old name, because nothing in them may change; a message says how many there are.

If you renamed a file in another program, open its menu in **Files** and choose **Rewrite links to this note**. Malachite offers this once it has recognised the renamed file.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A link says *not written yet*, but the file exists | The name or the path is spelled differently. A name alone finds the file in any folder; a path such as `[[notes/pump-check]]` starts at the top of the hub. |
| A link opens the wrong note | Two files have the same name. Write the link with its folder. [[concepts/links-and-contents\|Links and contents]] says which one a short name finds. |

## See also

- **Topics:** [[guides/see-results/explore-links|Explore links]]
- **Concepts:** [[concepts/links-and-contents|Links and contents]]
- **Reference:** [[reference/note-syntax#links|Links in the note syntax]]
