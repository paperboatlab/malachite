# Links and contents

A link says that one note has to do with another. The contents say in which order the notes are read. Links make a net and contents make a line, and a hub can have either or both.

## A link is a name

`[[pump]]` names the note `pump.md` and says nothing about its folder. That is short to type, and it stays right when the note moves. When you rename a note in Malachite, the links to it are rewritten.

Two files can have the same name. Suppose a hub is about two tanks, and each has a note on its pump:

```text
index.md
large-tank/index.md
large-tank/pump.md
large-tank/tests/step.md
small-tank/index.md
small-tank/pump.md
small-tank/tests/step.md
```

Malachite then takes the note that is nearest, the one that shares the most folders with the note you write in:

| In the note | The link | Opens |
| --- | --- | --- |
| `small-tank/tests/step.md` | `[[pump]]` | `small-tank/pump.md` |
| `large-tank/tests/step.md` | `[[pump]]` | `large-tank/pump.md` |
| `index.md` | `[[small-tank/pump]]` | `small-tank/pump.md` |
| `index.md` | `[[pump]]` | `large-tank/pump.md` |
| `small-tank/pump.md` | `[[index]]` | `index.md` |

In the fourth line both notes are equally near, and the first in the alphabet counts.

The last line shows the one exception. If the words in the brackets are a complete path from the top of the hub, that file comes first, here the `index.md` at the top. To link the index of the small tank, write `[[small-tank/index]]`.

A Markdown link, `[the pump](pump.md)`, is no name but a path from the folder of the note. It finds that one file and looks nowhere else.

## One list of links

Malachite reads all links of the hub into one list. **Backlinks**, the graph, the renaming of files and the check of a website work with it, so they always agree. In this list are:

- links with double brackets, and Markdown links
- embeds, such as `![[drain.csv]]`
- the lines of contents lists

Text that only looks like a link isn't in it: links in code and in HTML comments. A link to a file that doesn't exist is in it, too. The note shows it as *not written yet*, and a click creates the file.

## Contents are lists of links

The order of a book stands in its notes. The start note, `index.md`, holds a list of links in a block with the language `toctree`, and each note in this list can hold one of its own. The book from the tutorial [[tutorials/publish-a-book|Publish a book]] has two such lists:

![[diagrams/links-and-contents-1.diagram.svg]]

*The start note lists three pages, and the second of them lists two more.*

**Files**, the reader and an exported website all follow these lists. Three rules decide where a note stands:

- The start note comes first. Then each list is read from top to bottom, and the pages of a chapter follow the chapter.
- A note has one place. If two lists name it, the first counts.
- A note in no list is still there. It stands under **Other pages**, after all the others.

The list is part of a note, so it has versions like the text around it, and a program that knows nothing of Malachite shows it as a block of links.

## See also

- **Topics:** [[guides/write/link-notes|Link notes]], [[guides/organise/set-contents-order|Set the contents order]], [[guides/see-results/explore-links|Explore links]]
- **Examples:** [[tutorials/publish-a-book|Publish a book]]
- **Reference:** [[reference/note-syntax#links|Links in the note syntax]]
