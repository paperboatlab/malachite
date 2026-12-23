# Note syntax

A note is GitHub-flavoured Markdown with links, maths, callouts, roles and some special code blocks. This page lists everything a note can hold.

## Blocks

| You write | You get | Typed shortcut | In the `/` menu |
| --- | --- | --- | --- |
| Words on a line | A paragraph | | **Text** |
| `# Title`, `## Part`, `### Step` | Headings | `# `, `## `, `### ` | **Heading 1**, **2**, **3** |
| `#### Detail` to `###### Detail` | Smaller headings | | |
| `- item` | A bulleted list | `- `, `* `, `+ ` | **Bulleted list** |
| `1. item` or `1) item` | A numbered list | `1. `, `1) ` | **Numbered list** |
| `- [ ] task`, `- [x] done` | A to-do with a box to tick | `[] `, `[ ] `, `[x] `, `[X] `, `- [ ] ` | **To-do (checkbox, task)** |
| `> words` | A quote | `> ` | **Quote** |
| `> [!tip] Title` | A callout | | |
| `---`, `***` or `___` | A separator | `---` or `___` on an empty line | **Separator** |
| Three backticks, a language, the code, three backticks | A code block, coloured for its language | three backticks on an empty line | **Code block** |
| Three backticks and `julia` or `python` | A cell that runs | | **Julia snippet**, **Python snippet** |
| `$$` … `$$` | An equation | `$$` | **Equation** |
| Rows with `\|` and a `---` row | A table | {kbd}`\|` | **Table** |
| `![[file]]` alone on a line | An embed | `![[` | **Note or file**, **Image**, **Video**, **Audio** |
| `![Diagram](diagrams/a.diagram.svg)` | A diagram | | **Diagram** |

A list nests by indenting. A numbered list keeps the numbers you wrote. A blank line separates two blocks; a single line break inside a paragraph joins the lines.

The language box of a code block says what it is coloured as. A `mermaid` block shows its source; **Convert to a drawing** turns a flow chart into a diagram.

## Tables

```markdown
| Case | Temperature |
| :--- | ----------: |
| A    |       21 °C |
```

The colons of the second row align a column left, centre or right. A header row of empty cells means no header. A bar inside a cell is written `\|`. Column widths are kept in a comment after the table: `<!-- table widths: auto 18 auto -->`.

## Marks

| You write | You get |
| --- | --- |
| `*words*` or `_words_` | *italic* |
| `**words**` | **bold** |
| `***words***` | ***bold italic*** |
| `~~words~~` or `~words~` | ~~struck through~~ |
| `` `code` `` | `code` |
| `$a^2$` | Maths in the line |
| `\*` | The character itself, with no meaning |

Maths is drawn with KaTeX.

## Links

| You write | You get |
| --- | --- |
| `[[name]]` | A link to a file of the hub |
| `[[folder/name]]` | A link by path from the hub's root |
| `[[name\|words]]` | A link with other words |
| `[[name#Heading]]` | A link to a heading |
| `[[#Heading]]` | A link to a heading of this note |
| `[words](path.md)`, `[words](path.md#heading)` | A Markdown link, path from the note's folder |
| `[words](#heading)` | A link to a heading of this note |
| `[words][label]` and `[label]: address` on its own line | A reference link |
| `https://example.org`, `<https://example.org>` | A web link |
| `[words](https://example.org)`, `[[https://example.org]]` | A web link with or without words |
| `[words](mailto:ana@example.org)` | A mail link |
| `[words](pb:paperboat/reference/interface)` | A page of another guide |
| `#tag`, `#area/pump` | A tag, after a space or at the start of a line; not only digits |

Links go only to `http`, `https`, `mailto`, files of the hub and `pb:`. Anything else shows as its words. A heading link takes the heading's words or its id. Write a bar in a table as `[[a\|b]]`.

## Embeds

An embed stands alone on a line. [[reference/embeds|Embeds]] says what each one draws.

| You write | You get |
| --- | --- |
| `![[pump]]` | The note's text |
| `![[pump#Results]]` | One section |
| `![[data/run.csv]]` or `![](data/run.csv)` | A plot or a table |
| `![[models/step.jl]]`, `![[fit.py]]` | A run card |
| `![[Tank.mo]]` | What the Modelica file declares |
| `![[flows/mix.psf]]`, `![[mix.psf#Shake]]` | A flow, or one part of it |
| `![[bench.pst]]` | A station |
| `![alt](pictures/a.png)` or `![[a.png]]` | A picture |
| `![[clip.mp4]]`, `![[tone.wav]]` | A player |
| `![alt](https://example.org/a.png)` or `![[https://example.org/a.png]]` | A picture from the web |
| `![](diagrams/a.diagram.svg)` | A diagram |

## Roles

| You write | You get |
| --- | --- |
| `` {kbd}`Ctrl Shift Enter` `` | Keys drawn as keys; split on spaces or a `+` between two keys |
| `` {menu}`Edit > Undo` `` | A menu path; split on `>` or `›` |

A plain code span is never read as either.

## Callouts

````markdown
> [!tip] Zero the sensor first
> Before every run.

> [!question]- Why does it drift?
> Temperature, probably.
````

A `+` after the brackets starts a foldable callout open; `-` starts it closed. A click on the icon folds it. Without a title, the kind's name is the title. An unknown kind shows as `note`.

| Kind | Other names | Colour |
| --- | --- | --- |
| `note` | | grey |
| `abstract` | `summary`, `tldr` | grey |
| `info` | | grey |
| `todo` | | grey |
| `tip` | `hint`, `important` | accent |
| `success` | `check`, `done` | accent |
| `question` | `help`, `faq` | grey |
| `warning` | `caution`, `attention` | grey |
| `failure` | `fail`, `missing` | red |
| `danger` | `error` | red |
| `bug` | | red |
| `example` | | grey |
| `quote` | `cite` | grey |

## Code blocks that do something

| Language | What it does |
| --- | --- |
| `julia`, `jl` | A Julia cell that runs; see [[guides/run/run-cells\|Run cells]] |
| `python`, `py` | A Python cell |
| `toctree` | The contents: one `[[link]]` a line |
| `reference` | A table drawn from a docs export |

### toctree

````markdown
```toctree
[[stations/index]]
[[wiring|Wire a station]]
[[https://example.org|Supplier]]
```
````

Blank lines are skipped. A heading of level 2 or deeper above a block names a group in the contents. A line that isn't a link is left out and flagged.

### reference

````markdown
```reference messages
```
````

The kind is `keys`, `commands`, `settings` or `messages`. It reads `export/<kind>.json` at the hub's root, or the file named after the kind. The block's body is empty. Entries that every app shares are one line each, and the file counts as a link of the note. A file it can't read shows a warning, and `--check` fails. GitHub and the editor show the block as code. It is for app documentation.

## Properties

A block between `---` lines at the top of the file holds the note's properties.

```markdown
---
kind: measurement
status: done
project: pump study
tags: [pump, rig]
due: 2026-12-31
assignee: Ana
---
```

| Property | Holds | Written by |
| --- | --- | --- |
| `kind` | What the note is | you |
| `status` | Where it stands; views group by it | you |
| `project` | A project's name | you |
| `tags` | A list | you |
| `due` | A date, `YYYY-MM-DD` | you |
| `assignee` | A name | you |
| `title` | The title, over the first heading | you |
| `help` | Help ids, for app documentation | you |
| `id` | The note's id | Malachite |
| `created`, `author` | When and who | Malachite |
| `sealed`, `sealed_by`, `hash` | The seal | **Seal…** |

Any other name works too. A value is a word or text, `"quoted text"`, a list `[a, b]`, or `- a` lines under the name. A name is letters, digits, `_` and `-`, and starts with a letter or `_`. Nested values are kept as text.

The properties above the text hide `id`, `title`, `hash` and `sealed_by`.

## Queries

A note holds no query. To list notes by their properties, use a [[reference/views\|view]]. To find text, press {kbd}`Ctrl K`.

## Kept as written

Malachite draws HTML, a reference link's definition line and anything else it has no block for as a quiet card marked *kept as written*. Change it in the source. HTML never runs: it shows as text.

Footnotes are not drawn. Highlight (`==words==`), superscript and emoji names such as `:smile:` stay as text.

## See also

- [[reference/embeds|Embeds]]
- [[guides/write/edit-a-note|Editing]]
- [[reference/formats|Formats]]
