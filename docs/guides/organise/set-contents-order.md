# Set the contents order

Give the notes of a hub an order, like the chapters of a book. **Files**, the [[guides/share/read-a-hub|reader]] and an [[guides/share/export-a-site|exported site]] then all follow it. A hub of loose notes does well without; a guide, a thesis or course notes want it.

> [!note] Picture: malachite-set-contents-order-card
> **Shows:** the contents block of a note, and **Files** in the same order.
> **State:** the hub *Rig guide* of the tutorial *Publish a book*, finished; the root `index.md` open with the cursor outside the contents block, so that it shows as a card; the folder `rig` open in **Files**.
> **Crop:** **Files** and the note beside it.
> **Alt:** A tree of files in reading order, and the note that sets this order with a list of three chapters.
> **Caption:** The list in the note sets the order of the tree and of the book.

## Write the list

The order stands in the notes themselves. A block with the language `toctree` in `index.md`, the start note of the hub, names the next pages, one link on each line:

````markdown
```toctree
[[before-you-start]]
[[rig/index]]
[[step-test]]
```
````

To write such a block:

1. Type three backticks on an empty line. A code block opens.
2. Click **language** above it, type `toctree`, and press {kbd}`Enter`.
3. Type the links, one on each line.

When you click somewhere else, the block turns into a card, **Contents**, that shows the titles of the notes. You can also list notes that you haven't written yet: {menu}`Note > Create all missing` makes them all.

## Make a chapter

A chapter is a folder with an `index.md` of its own. The list names that note, like `[[rig/index]]` above, and the note names the pages in the folder:

````markdown
```toctree
[[tank-and-pump]]
[[wiring]]
```
````

The reader numbers the pages from both lists:

```text
Rig guide
1    Before you start
2    The rig
2.1  Tank and pump
2.2  Wiring
3    Run a step test
```

In a long list, put a heading above each group of pages and give every group a block of its own. The headings then show in the contents too, as *Topics* and *Reference* do in this guide.

## Describe the pages in a table

In the reader, the block draws the titles of the notes as a list. When you would rather say something about each page, write a table yourself and put `hidden` after `toctree`:

````markdown
| Page | What it says |
| --- | --- |
| [[tank-and-pump\|Tank and pump]] | The parts and their sizes |
| [[wiring\|Wiring]] | Which plug goes where |

```toctree hidden
[[tank-and-pump]]
[[wiring]]
```
````

The page then shows the table alone, and the order still comes from the block. In the note, the block is the same card as before.

## Change the order

Drag a note in **Files** to its new place between two others. Its line in the list moves with it. A note from another folder moves into this one at the same time. Drop a note on a folder, and its line goes to the end of that folder's list.

In the list itself, click the card and press {kbd}`Alt Up` or {kbd}`Alt Down` to move the line with the cursor.

## Add a note to the list

A note that no list names stays readable. **Files** puts it after the others with the words *other page*, and the reader has it under **Other pages** at the end. To give it a place, open the `index.md` of its folder and press **Add here** under the card.

## Repair a line

When you rename or move a note in Malachite, its line follows. A line can still go wrong, for example when another program renames a file. The card then says what is the matter, with a button that repairs it. **Files** shows the line as a grey row, and a right-click on it has the same choices.

| The card says | What to press |
| --- | --- |
| *no such note* | **Create** makes the note. **Pick…** chooses the one the line means |
| *renamed to* another name | **Change the line** |
| *a folder, not a note* | The button that names the folder's `index` |
| *already listed above*, or in another note | **Remove**. Only the first place counts |
| *contains this note: left out* | Click the card and delete the line: a chapter can't hold itself |
| *not a link* | Click the card and write one link on the line |

## Tips

- **Contents order** in the **⋯** menu of **Files** is the default. **By name** sorts by file name instead, and a drag there only moves files.
- Write another name in a line, and Malachite asks whether to rename the note as well.
- To begin with a note other than `index.md`, choose it as **Start** in {menu}`Settings > Hub`, under **Reader**. This guide begins with `getting-started.md`. [[reference/reader-settings#start|Start]] says which contents list counts then.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| **Contents order** is grey | The start note has no `toctree` block, and no other contents list names it. Write one. |
| The reader lists every note under **Other pages** | The start note is another one than you think. Look at **Start** in the hub's settings. |

## See also

- **Examples:** [[tutorials/publish-a-book|Publish a book]]
- **Concepts:** [[concepts/links-and-contents|Links and contents]]
- **Reference:** [[reference/note-syntax|Note syntax]], [[reference/reader-settings|Reader settings]]
