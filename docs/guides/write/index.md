# Write notes

Make notes, give them structure, and put tables, formulas, pictures and links in them.

A note is a Markdown file in your [hub](pb:paperboat/concepts/hubs), the folder that holds a project. You edit it as it reads: type `## ` at the start of a line and the line becomes a heading, type `- ` and it becomes a list. For everything else type `/` on an empty line and choose from the menu. The file stays plain text that any editor opens, and Malachite saves it while you type.

Above its text a note has properties, such as its kind, its status and its tags. In the text it has links to other notes and files. The properties let you sort notes on a board; the links let you follow a result back to the test it came from.

> [!note] Picture: malachite-write-note
> **Shows:** one note with properties, links, a tag, a table and a diagram.
> **State:** a copy of the example Tank Lab; *Tank characterisation v2* open at its top; the pointer away from the table, so that no bar shows above it.
> **Crop:** the note, from its path to the end of the diagram; make the window taller if the diagram is cut.
> **Alt:** A note with its properties at the top, two paragraphs with links, a table of tests and a diagram.
> **Caption:** Properties, text with links, a table and a diagram in one note.

## Topics

### Notes

```toctree
[[guides/write/create-a-note]]
[[guides/write/edit-a-note]]
[[guides/write/write-lists-and-to-dos]]
[[guides/write/add-properties]]
```

### Tables, equations and pictures

```toctree
[[guides/write/make-a-table]]
[[guides/write/write-equations]]
[[guides/write/add-pictures-and-files]]
[[guides/write/draw-a-diagram]]
```

### Links

```toctree
[[guides/write/link-notes]]
```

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
