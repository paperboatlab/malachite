# Embeds

`![[file]]` draws a file in a note, read-only, on a line of its own, with **Open in** its app. In an example the key may be **Copy to** instead.

| Source | What it gives |
| --- | --- |
| A note, `![[name]]` | Its text |
| A section, `![[name#Heading]]` | From that heading to the next of the same or higher level. A missing heading lists the headings. Embeds inside become links |
| `.csv` | A plot of its numeric columns, or its first 8 rows, with the row and column count |
| `.jl`, `.py` | A run card: **Run**, source folded, output |
| `.mo` | The class, its package, description and inner classes. Articula draws the diagram |
| `.psf`, `.pss` | The flow's blocks and wires, drawn read-only; `#part` shows one group, subsystem or story |
| `.pst` | The station's name, version, objects, toolkits and starter flow |
| `.diagram.svg` | A diagram, edited in place |
| Pictures | The picture. `-light` and `-dark` pairs show by theme. Click to enlarge |
| Video, audio | A player |
| `https://…` picture | The web picture, without sending a referrer |
| Any other file | A card with its name and the app that opens it |

A file over 1 MB is named and not read into the note. A `.jl` or `.py` over 1 MB is not run. A click on an embed, not on its key or a link in it, opens the picker, with *Embedded now* first.

## Flows and stations

Blocks show their type and name; step wires are thicker and have arrows. Frames group blocks, and a subsystem or a story is one block. A drawing fits its width; you can zoom and drag it. The foot names the station and the station values that the flow changes.

`#part` matches a group, subsystem or story by its label, in any case, or by its id; wires to the rest show as dashed stubs. A missing part lists the parts. A plain link `[[flows/mix.psf#Shake]]` reads *flows/mix.psf › Shake*. A file that can't be read says why.

A station shows its name, version, objects, toolkits and starter flow, or the hub's flows that were made on it.

In an example, the card's key copies the flow to Simplicial instead of opening it.

## Pictures and tables

A pair `name-light` and `name-dark` draws as one picture for your theme, in Blocks, the reader and an exported site. GitHub shows the named one. **Edit** changes the one shown; a file opened on its own shows each. A CSV plot draws each numeric column against the first column.

## Run card states

| State | Meaning |
| --- | --- |
| *not run* | No saved result |
| *cached* | The result for the file as it is now |
| *stale · file changed* | The file changed since |
| *failed* | The last run failed |

## See also

- [[guides/see-results/show-results-in-a-note|Show results in a note]]
- [[with-other-apps|With other apps]]
