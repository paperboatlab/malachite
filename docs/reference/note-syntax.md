# Note syntax

A note is GitHub-flavoured Markdown with links, maths, callouts, roles and some special code blocks. HTML written in a note shows as text.

## Blocks

| You write | You get | Typed shortcut |
| --- | --- | --- |
| `# Title`, `## Part`, `### Step` | Headings | `# `, `## `, `### ` |
| `- item` | A bulleted list | `- `, `* `, `+ ` |
| `1. item` | A numbered list | `1. `, `1) ` |
| `- [ ] task`, `- [x] done` | A to-do with a box to tick | `[] `, `[ ] `, `[x] ` |
| `> words` | A quote | `> ` |
| `---` or `___` | A separator | `---` or `___` on an empty line |
| ```` ```text ```` … ```` ``` ```` | A code block, coloured for its language | three backticks |
| `$$ … $$` | An equation (KaTeX) | `$$` |
| A table with `\|` and a `---` row | A table | {menu}`Note > Insert table` |

Column widths are kept in a comment after a table: `<!-- table widths: auto 18 auto -->`. A header row of empty cells means no header.

## Marks

| You write | You get |
| --- | --- |
| `*words*` | *italic* |
| `**words**` | **bold** |
| `***words***` | ***bold italic*** |
| `~~words~~` | ~~struck through~~ |
| `` `code` `` | `code` |
| `$a^2$` | Maths in the line |
| `[words](https://example.org)` | A web link |
| `[words](path.md#heading)` | A link to a file or heading |
| `[words](#heading)` | A link to a heading on this page |

Links go only to `http`, `https`, `mailto`, files of the hub, and `pb:` (other guides).

## Links and embeds

| You write | You get |
| --- | --- |
| `[[name]]` | A link |
| `[[name\|words]]` | A link with other words |
| `[[name#Heading]]` | A link to a heading |
| `[[https://example.org]]` | A web link |
| `![[name]]` | An embed; see [[reference/embeds\|Embeds]] |
| `![[https://example.org/a.png]]` | A picture from the web |
| `![alt](pictures/a.png)` | A picture, path from the note's folder |
| `#tag` | A tag (not only numbers) |

Write a bar in a table as `[[a\|b]]`.

## Roles

| You write | You get |
| --- | --- |
| `` {kbd}`Ctrl Shift Enter` `` | Keys drawn as keys; split on spaces or `+` |
| `` {menu}`Edit > Undo` `` | A menu path; split on `>` or `›` |

## Callouts

````markdown
> [!tip] Zero the sensor first
> Before every run.

> [!question]- Why does it drift?
> Temperature, probably.
````

A `+` after the brackets starts a foldable callout open; `-` starts it closed. Without a title, the kind's name is the title. An unknown kind shows as `note`.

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
```
````

Blank lines are skipped. A heading of level 2 or deeper above a block names a group in the contents. A line that isn't a link is left out and flagged.

### reference

````markdown
```reference messages
```
````

The kind is `keys`, `commands`, `settings` or `messages`. It reads `export/<kind>.json` at the hub's root, or the file named after the kind. It is for app documentation.

## Front matter

A block between `---` lines at the top holds the note's properties. See [[reference/formats|Formats]].

## See also

- [[reference/embeds|Embeds]]
- [[guides/write/edit-a-note|Edit a note]]
