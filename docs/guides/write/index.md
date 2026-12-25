# Write notes

Make notes, give them structure, and put tables, formulas, pictures and links in them.

A note is a Markdown file in your [hub](pb:paperboat/concepts/hubs), the folder that holds a project. You edit it as it reads: type `## ` at the start of a line and the line becomes a heading, type `- ` and it becomes a list. For everything else type `/` on an empty line and choose from the menu. The file stays plain text that any editor opens, and Malachite saves it while you type.

Above its text a note has properties, such as its kind, its status and its tags. In the text it has links to other notes and files. The properties let you sort notes on a board; the links let you follow a result back to the test it came from.

![A note with its properties at the top, two paragraphs with links, a table of tests and a diagram.](../../shots/malachite-write-note-light.webp)

*Properties, text with links, a table and a diagram in one note.*

## Topics

### Notes

```toctree hidden
[[guides/write/create-a-note]]
[[guides/write/edit-a-note]]
[[guides/write/write-lists-and-to-dos]]
[[guides/write/add-properties]]
```

- [[guides/write/create-a-note|Create a note]]: begin with an empty page, or with a template
- [[guides/write/edit-a-note|Edit a note]]: shape lines as you type, move whole blocks, and find and replace words
- [[guides/write/write-lists-and-to-dos|Write lists and to-dos]]: put items inside each other, and tick off what is done
- [[guides/write/add-properties|Add properties]]: say what a note is and how far it has got, so that you can sort and find it

### Tables, equations and pictures

```toctree hidden
[[guides/write/make-a-table]]
[[guides/write/write-equations]]
[[guides/write/write-an-algorithm]]
[[guides/write/add-pictures-and-files]]
[[guides/write/show-a-3d-model]]
[[guides/write/draw-a-diagram]]
```

- [[guides/write/make-a-table|Make a table]]: fill it in the note, sort it, or paste the rows from a spreadsheet
- [[guides/write/write-equations|Write equations]]: write a formula in a sentence or on a line of its own, and see it drawn as you type
- [[guides/write/write-an-algorithm|Write an algorithm]]: set down the steps of a method with loops, choices and formulas, as a paper prints them
- [[guides/write/add-pictures-and-files|Add pictures and files]]: bring photos, videos and data into the note, and mark up a picture
- [[guides/write/show-a-3d-model|Show a 3D model]]: put a part into the note that readers can turn and zoom
- [[guides/write/draw-a-diagram|Draw a diagram]]: draw boxes, decisions and arrows in the note

### Links

```toctree hidden
[[guides/write/link-notes]]
```

- [[guides/write/link-notes|Link notes]]: join notes to each other, and see which notes mention this one

## Syntax

What you type most. [[reference/note-syntax|Note syntax]] has all of it, each with its result.

| Type | You get |
| --- | --- |
| `## ` | A heading |
| `- `, `1. `, `[] ` | A list, a numbered list, a to-do |
| `**bold**`, `*italic*`, `` `code` `` | Bold, italic and code in a line |
| `$h$` | A formula in a line |
| `[[pump-check]]` | A link to a note |
| `![[drain.csv]]` | The file itself, drawn in the note |
| `/` on an empty line | The menu of blocks |

## Examples

| Example | What it shows |
| --- | --- |
| [[tutorials/lab-report\|Write a lab report]] | A note with data, a plot and a conclusion |
| [[tutorials/lab-notebook\|Keep a lab notebook]] | Notes that link to each other, with properties and a board |

## Related information

- [[concepts/links-and-contents|Links and contents]]: how a link finds its file
- [[guides/run/index|Run code]]: Julia and Python in a note
