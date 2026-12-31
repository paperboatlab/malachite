---
id: n_notesyntax
---

# Note syntax

A note is a text file in Markdown, the plain format that GitHub and many other programs read as well. Malachite adds a few things for lab work: links between notes, formulas, algorithms, callouts, cells that run, and files shown in place. This page has all of it. Each part shows what stands in the file, and right below it what you see.

You rarely type all the signs. The note shapes a line as you write it, and the `/` menu inserts the rest; [[guides/write/edit-a-note|Edit a note]] shows both. To see the signs, choose {menu}`View > Edit source`.

## At a glance

| Part | Type in the note | In the `/` menu |
| --- | --- | --- |
| [Heading](#headings) | `#`, `##` or `###`, then a space | **Heading 1** to **Heading 3** |
| [Bulleted list](#lists) | `-`, `*` or `+`, then a space | **Bulleted list** |
| [Numbered list](#lists) | `1.` or `1)`, then a space | **Numbered list** |
| [To-do](#to-dos) | `[]`, `[ ]` or `[x]`, then a space | **To-do** |
| [Quote](#quotes) | `>`, then a space | **Quote** |
| [Bold, italic, code](#words) | `**`, `*`, `` ` `` around the words | **Bold**, **Italic**, **Inline code** |
| [Link](#links) | `[[` | **Link** |
| [Embed](#embeds) | `![[` | **Embed**, **Note or file**, **Image**, **Video**, **Audio** |
| [Formula in a sentence](#formulas) | `$` | **Math** |
| [Formula on its own line](#formulas) | | **Equation** |
| [Table](#tables) | | **Table** |
| [Code block](#code) | three backticks and the language, then {kbd}`Enter` | **Code block** |
| [Cell that runs](#cells) | the same with `julia` or `python` | **Julia snippet**, **Python snippet** |
| [Algorithm](#algorithms) | three backticks and `algorithm`, then {kbd}`Enter` | **Algorithm** |
| [Diagram](#diagrams) | | **Diagram** |
| [Separator](#separators) | `---` on an empty line | **Separator** |
| [Callout](#callouts) | `> [!tip]` | |
| [Contents](#contents) | three backticks and `toctree`, then {kbd}`Enter` | |
| [Properties](#properties) | **Add property** above the title | |

## Headings

```markdown
# Step response at 10 cm
## Results
### Overshoot
```

One to six `#` and a space make a heading of level 1 to 6. The title of this page is a heading of level 1, and *Headings* above is one of level 2. The levels 2 and 3 are listed under **On this page**.

A note takes its title from the property `title`. Without one it is the first heading of level 1, and without that, the name of the file.

## Paragraphs

```markdown
The pump runs at 60 %.
The level rises slowly.

After a minute it stands still.
```

The pump runs at 60 %.
The level rises slowly.

After a minute it stands still.

An empty line starts a new paragraph. A single line break only joins the lines, as the first two show. To break a line inside a paragraph, press {kbd}`Shift Enter`. In the file, such a line ends with a backslash or with two spaces:

```markdown
Pump 2, on the bench\
Room 114
```

Pump 2, on the bench\
Room 114

## Words

| You write | You see |
| --- | --- |
| `*slowly*` or `_slowly_` | *slowly* |
| `**60 %**` | **60 %** |
| `***never***` | ***never*** |
| `~~5 cm~~` | ~~5 cm~~ |
| `` `level` `` | `level` |
| `\*as typed\*` | \*as typed\* |

A backslash before a sign takes away its meaning.

## Lists

```markdown
- Tank
  - level sensor on the lid
  - valve at the outlet
- Pump

1. Fill the tank.
2. Open the valve.
```

- Tank
  - level sensor on the lid
  - valve at the outlet
- Pump

1. Fill the tank.
2. Open the valve.

Spaces at the start of the line put an item inside the one above it. Two are enough under a bullet, three under a number. A numbered list counts on from its first number.

## To-dos

```markdown
- [x] Zero the sensor
- [ ] Fill the tank to 40 cm
```

- [x] Zero the sensor
- [ ] Fill the tank to 40 cm

A click on the box in a note writes the `x` or takes it away. [[guides/write/write-lists-and-to-dos|Write lists and to-dos]] has the keys for lists.

## Quotes

```markdown
> The level settles at 5.2 cm, 38 seconds after the step.
```

> The level settles at 5.2 cm, 38 seconds after the step.

## Callouts

A callout is a frame around a hint or a warning. It is a quote whose first line names the kind and the title:

```markdown
> [!tip] Zero the sensor first
> Its reading drifts by 2 mm in an hour.

> [!question]- Why does it drift?
> The electronics warm up.
```

> [!tip] Zero the sensor first
> Its reading drifts by 2 mm in an hour.

> [!question]- Why does it drift?
> The electronics warm up.

A `-` after the bracket folds the callout until somebody clicks its title. A `+` makes it foldable and leaves it open. Without a title, the callout has the name of its kind.

| Kind | Other names for it | Colour |
| --- | --- | --- |
| `note`, `info`, `todo`, `example` | | grey |
| `abstract` | `summary`, `tldr` | grey |
| `question` | `help`, `faq` | grey |
| `warning` | `caution`, `attention` | grey |
| `quote` | `cite` | grey |
| `tip` | `hint`, `important` | green |
| `success` | `check`, `done` | green |
| `failure` | `fail`, `missing` | red |
| `danger` | `error` | red |
| `bug` | | red |

Any other word gives a `note`.

To write a callout in a note, type `[!` at the start of a line. A list of the kinds opens at the cursor: type part of a kind's name, or of another name for it, and press {kbd}`Enter`. `[!tip]` typed to its end makes that callout at once. Type the title next; {kbd}`Enter` goes on to the text below it. {kbd}`Backspace` right after the callout appears gives back what you typed.

**Insert callout**, in the **Note** menu and {kbd}`Ctrl K`, puts a `note` callout at the cursor and opens the same list, where {kbd}`Esc` keeps the `note`. With lines selected, they become the text of the callout. To change the kind of a callout that is already there, [[guides/write/edit-a-note#edit-the-markdown-itself|edit the source]].

## Tables

```markdown
| Valve | Opening | Drain time |
| --- | --- | --- |
| A | 6.0 mm | 89 s |
| B | 8.0 mm | 50 s |
```

| Valve | Opening | Drain time |
| --- | --- | --- |
| A | 6.0 mm | 89 s |
| B | 8.0 mm | 50 s |

- Colons in the second row align a column: `:---` left, `:---:` centre, `---:` right.
- Write a bar inside a cell as `\|`. That goes for links too: `[[pump-check\|the check]]`.
- Leave the cells of the first row empty for a table without a header.
- When you drag a column wider, Malachite notes the widths in a line below the table: `<!-- table widths: auto 18 auto -->`. It doesn't show in the note.

You don't have to line up the bars; the note does it when you [[guides/write/make-a-table|change the table]] there.

## Formulas

```markdown
The water leaves with the speed $v = \sqrt{2 g h}$.

$$
A \frac{dh}{dt} = -a \sqrt{2 g h}
$$
```

The water leaves with the speed $v = \sqrt{2 g h}$.

$$
A \frac{dh}{dt} = -a \sqrt{2 g h}
$$

The formulas are LaTeX, drawn by KaTeX. In a sentence the dollar signs must touch the formula, and no digit may follow the second one. So *between $5 and $10* stays as it is. `\$` is always a dollar sign. [[guides/write/write-equations|Write equations]] has a table of common forms.

## Code

~~~markdown
```toml
[tank]
height = 40.0
outlet = "6 mm"
```
~~~

```toml
[tank]
height = 40.0
outlet = "6 mm"
```

The word after the three backticks is the language. Julia, Python, Bash, JSON, TOML, YAML and Modelica have colours, and in the reader C++, JavaScript and HTML have them too. Any other code is plain text. To show a whole block with its backticks, as this page does, put `~~~` or four backticks above and below it. What stands inside is an example, and never runs.

## Cells

A block in Julia (`julia` or `jl`) or Python (`python` or `py`) is a cell when its three backticks start the line. In a list, in a quote or indented, it is shown as code and doesn't run. In a note a cell has a **Run** button, and the result stands below the code:

~~~markdown
```python
level = [40.0, 31.5, 24.0, 17.5, 12.0]
sum(level) / len(level)
```
~~~

```python
level = [40.0, 31.5, 24.0, 17.5, 12.0]
sum(level) / len(level)
```

The result isn't part of the note's text. Malachite keeps it in the hub beside the note, so others see it without running anything. [[guides/run/run-cells|Run cells]] is the page on using them.

## Algorithms

An `algorithm` block holds the steps of a method. The note numbers them and draws them as a paper does:

~~~markdown
```algorithm
Algorithm: Fill the tank
Input: the wanted level h_0

switch the pump on
repeat until h >= h_0
  wait one second  // the pump is slow
  read the level h
switch the pump off
```
~~~

```algorithm
Algorithm: Fill the tank
Input: the wanted level h_0

switch the pump on
repeat until h >= h_0
  wait one second  // the pump is slow
  read the level h
switch the pump off
```

`Algorithm:`, `Input:` and `Output:` stand at the top, and you can leave out each of them. The words after `Algorithm:` are its title, by which a note [[guides/write/write-an-algorithm#link-to-an-algorithm|links to it or shows it]]. Below them every line is a step. Spaces at the start of a line put the step inside the loop or the choice above it, and `//` begins a remark.

You rarely type these lines: in the note, a card has a field for each part. [[guides/write/write-an-algorithm|Write an algorithm]] shows it, with the words for loops and choices and the signs for formulas.

## Diagrams

A diagram is a picture file of Malachite's own, with a name that ends in `.diagram.svg`. The note embeds it:

```markdown
![The steps of a drain test](diagrams/drain-test-1.diagram.svg)
```

![The steps of a drain test](../guides/write/diagrams/draw-a-diagram-1.diagram.svg)

The words in brackets stand below the drawing. **Edit** opens its canvas in the note; see [[guides/write/draw-a-diagram|Draw a diagram]]. A `mermaid` code block from another program shows as its text. **Convert to a drawing** turns a flow chart in it into such a diagram.

## Links

```markdown
[[link-notes]] is about links, and [[link-notes#Change a link|one section]] about changing them.
The sensor is described on [the maker's page](https://example.org).
```

[[link-notes]] is about links, and [[link-notes#Change a link|one section]] about changing them.
The sensor is described on [the maker's page](https://example.org).

| You write | The link goes to |
| --- | --- |
| `[[pump-check]]` | A note or another file, found by its name in any folder |
| `[[tests/pump-check]]` | The same by its path from the top of the hub |
| `[[pump-check\|the check]]` | The same, shown with your own words |
| `[[pump-check#Result]]` | A heading in that note, or an [[guides/write/write-an-algorithm#link-to-an-algorithm\|algorithm]] of that title |
| `[[#Result]]` or `[the result](#result)` | The same in this note |
| `[the check](../tests/pump-check.md)` | A file, by its path from the folder of this note |
| `https://example.org` or `<https://example.org>` | A web page |
| `[the maker](https://example.org)` or `[[https://example.org\|the maker]]` | A web page, shown with your own words |
| `[Ana](mailto:ana@example.org)` | A mail address |
| `[the check][1]`, and on a line of its own `[1]: tests/pump-check.md` | An address written once and used in several places |
| `[Hubs](pb:paperboat/concepts/hubs)` | A page of a Paperboat guide, for example [Hubs](pb:paperboat/concepts/hubs) |

In the [[concepts/the-reader|reader]], a link without words of your own shows the title of the note. So the first link above is written `[[link-notes]]` and reads *Link notes*.

A link can go to the hub's files, to `http` and `https`, to a mail address, and to a guide with `pb:`. With any other address, such as `file:`, only the words show. [[concepts/links-and-contents|Links and contents]] says which file a short name finds when two have the same.

## Tags

```markdown
The seal of the pump leaks a little. #pump #maintenance/seals
```

The seal of the pump leaks a little. #pump #maintenance/seals

A tag is a `#` with a word right behind it, after a space or at the start of a line. The word has letters, digits, `-`, `_` and `/`, and at least one of them isn't a digit: `#114` is no tag. In the text it looks as you typed it. [[guides/see-results/use-views|Views]] find and group notes by their tags, also by those in the property `tags`.

## Embeds

An exclamation mark before a link shows the file in place:

```markdown
![[guides/write/add-properties#Tag words in the text]]
```

![[guides/write/add-properties#Tag words in the text]]

An embed stands on a line of its own. The same sign shows data, saved runs, scripts, flows, 3D models and more; [[reference/embeds|Embeds]] has each kind with its result.

## Pictures

```markdown
![The level falls from 40 cm to zero in 85 seconds](examples/drain.svg)
```

![The level falls from 40 cm to zero in 85 seconds](../examples/drain-light.svg)

The words in brackets are the caption, and a screen reader reads them out. A line in italics below the picture [[guides/write/add-pictures-and-files#give-a-picture-a-caption|takes the place of the caption]]. The path starts at the folder of the note. `![[drain.svg]]` works too and finds the picture by its name. A picture is as wide as the text allows, or as its own size if that is smaller.

## Keys and menus

```markdown
Press {kbd}`Ctrl S`, or choose {menu}`File > Save`.
```

Press {kbd}`Ctrl S`, or choose {menu}`File > Save`.

Use a space between the keys and a `>` between the steps of a menu.

## Contents

A `toctree` block lists the notes that belong under this one. It makes the [[guides/organise/set-contents-order|contents of the hub]], the order that **Files** and the reader follow:

~~~markdown
```toctree
[[tests/index]]
[[protocol|Protocol: how we test]]
[[https://example.org|The maker's page]]
```
~~~

- [[tutorials/lab-report|Tests]]
- [[tutorials/lab-notebook|Protocol: how we test]]
- [The maker's page](https://example.org)

Each line is one link. Without words of its own, it shows the title of the note. Empty lines don't matter. A heading of level 2 or deeper above the block becomes the name of the group.

With `toctree hidden` in the first line, the block sets the order in the same way, and the reader doesn't draw it. That suits a page that lists its notes in [[guides/organise/set-contents-order#describe-the-pages-in-a-table|a table of its own]].

## Separators

```markdown
---
```

---

`***` and `___` do the same.

## Properties

Properties are the first lines of the file, between two lines of dashes. They say what the note is, for [[guides/see-results/use-views|views]] and for people:

```markdown
---
title: Pump check
kind: experiment
status: done
project: tank-level
tags: [pump, tank-level]
due: 2027-02-15
assignee: Mei
supply: "24 V: from the cabinet"
---
```

| Property | What it holds | Who writes it |
| --- | --- | --- |
| `kind` | What the note is, such as *experiment* or *protocol* | you |
| `status` | How far it has got | you |
| `project` | The project it belongs to | you |
| `tags` | A list of words | you |
| `due` | A day, written `YYYY-MM-DD` | you |
| `assignee` | Who works on it | you |
| `title` | A title that differs from the first heading | you |
| `help` | The help pages that open here, for the guide of an app | you |
| `id` | The note's own name in the hub, which stays when the file is renamed | Malachite |
| `created`, `author` | When the note was made, and by whom | Malachite |
| `sealed`, `sealed_by`, `hash` | The [[guides/organise/seal-a-note\|seal]] | Malachite |

You can add any other name. A name starts with a letter or `_` and goes on with letters, digits, `-` and `_`. The value is one of these:

| Value | Example |
| --- | --- |
| Words | `status: in progress` |
| Text in quotes, when it has a colon, a comma or a `#` | `supply: "24 V: from the cabinet"` |
| A list in one line | `tags: [pump, rig]` |
| An item with a comma, in quotes | `tags: [pump, "tank, big"]` |
| A list with a line for each item | `tags:`, then `- pump` and `- rig` on the lines below |

A value inside another value isn't read; it stays in the file as you wrote it. Above the note you see all properties except `id`, `title`, `hash` and `sealed_by`.

## Tables from an app's lists

The guides of the Paperboat apps draw some tables from files that the app writes, so the guide always agrees with the app. A `reference` block does this:

~~~markdown
```reference commands
```
~~~

After `reference` stands what the table shows: `keys`, `commands`, `settings` or `messages`. It is read from `export/commands.json` at the top of the hub, or from a file that you name after it. The block itself stays empty. The table shows in the [[concepts/the-reader|reader]] and in an exported site; in the note the block is code. [[reference/commands|Commands]] is a page made this way, and [[technical/docs-and-ci#draw-lists-from-the-code|Build an app's guide]] shows what such a file holds.

## What stays as you wrote it

- **HTML** shows as text and never runs. In the note it stands on a card that says *kept as written*. A comment, `<!-- like this -->`, is on such a card too, and your readers don't see it.
- **Footnotes**, highlighted words (`==like this==`), raised numbers (`x^2^`) and names of emoji (`:smile:`) show as the characters you typed. For raised numbers, use a formula: $x^2$.
- **Questions to the hub**, such as "all open experiments", have no sign. That is what a [[guides/see-results/use-views|view]] is for.

Malachite changes nothing it doesn't understand: such lines stay in the file exactly as they are.

## See also

- **Topics:** [[guides/write/edit-a-note|Edit a note]], [[guides/write/link-notes|Link notes]], [[guides/run/run-cells|Run cells]]
- **Reference:** [[reference/embeds|Embeds]], [[reference/shortcuts|Keyboard shortcuts]], [[reference/formats|File formats]]
