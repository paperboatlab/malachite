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

A file over 1 MB is named and not read into the note. A `.jl` or `.py` over 1 MB is not run.

A click on an embed opens the picker to choose another file.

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
