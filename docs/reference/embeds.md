---
id: n_embeds
---

# Embeds

An embed shows a file inside a note: `![[drain.csv]]` on a line of its own draws the readings, where `[[drain.csv]]` is only a link to them. The note draws the file as it is on disk, so when the file changes, the note follows. This page shows what each kind of file looks like. [[guides/see-results/show-results-in-a-note|Show results in a note]] teaches how to use them.

| File | What the note shows |
| --- | --- |
| [Note](#notes), `.md` | Its text, or one section of it |
| [Data](#data), `.csv` | A plot, or the first rows |
| [Results file](#results-files), `.pbr` | The signals of a run, as a plot |
| [Script](#scripts), `.jl` or `.py` | Its code, a button to run it, and its result |
| [Modelica model](#modelica-models), `.mo` | Its name and description, and the models inside it |
| [Flow](#flows), `.psf` or `.pss` | Its blocks and wires, or one part of them |
| [Station](#flows), `.pst` | Its name and version, and the flow that comes with it |
| [Diagram](#diagrams), `.diagram.svg` | The drawing |
| [Picture](#pictures), `.svg`, `.png`, `.jpg`, `.webp`, `.avif`, `.gif`, `.bmp` | The picture |
| [3D model](#3d-models), `.stl`, `.obj`, `.ply`, `.glb`, `.gltf` | The model, to turn and zoom |
| [Video](#video-and-sound), `.mp4`, `.m4v`, `.webm`, `.mov`, `.ogv` | A player |
| [Sound](#video-and-sound), `.mp3`, `.m4a`, `.wav`, `.ogg`, `.oga`, `.flac` | A player |
| [Any other file](#other-files) | A card with its name |

## The two forms

```markdown
![[drain.csv]]
![](../data/drain.csv)
```

The first form finds the file by its name, in any folder of the hub. The second is ordinary Markdown: the path starts at the folder of the note, and other programs understand it too. Both draw the same.

In the app, a card has the name of its file at the top, and a click on it opens the file. If the file belongs to another Paperboat app, there is a button beside it, such as **Open in Simplicial**. In an example a second button, **Copy to Simplicial**, makes a copy that you can change.

## Notes

```markdown
![[arrange-the-window#See two notes at once]]
```

![[guides/organise/arrange-the-window#See two notes at once]]

`![[pump-check]]` shows the whole note, and `![[pump-check#Result]]` the section below that heading, up to the next heading of the same level. The title of an [[guides/write/write-an-algorithm#link-to-an-algorithm|algorithm]] can stand there too: `![[bisection#Find the valve opening]]` shows that algorithm alone, numbered from 1. An embed inside the shown note is a link, so notes that embed each other don't go round in circles.

If the note has neither a heading nor an algorithm of that name, the card lists the headings it has.

## Data

```markdown
![[drain.csv]]
```

![[examples/drain.csv]]

A CSV file is drawn as a plot when its first column and at least one other hold only numbers. The first column is the horizontal axis, and the names come from the first row, where a name with a comma in it stands in quotes, as in `"R[1,1]"`. An empty cell, `NaN` or `Inf` in another column is no point. In a note {kbd}`Ctrl` with the wheel zooms the plot, and the wheel alone scrolls the note. Every other column of numbers is a line of its own, with a button above the plot that hides it, so one file can compare two valves:

![[examples/valves.csv]]

A file with words in the first column shows as a table with its first 8 rows:

![[examples/parts.csv]]

## Results files

```markdown
![[fill-test.pbr]]
```

![[guides/see-results/fill-test.pbr]]

A run that Simplicial, Julix or a script saved is drawn with the first view in the file. The name of another view goes behind `#`:

```markdown
![[fill-test.pbr#flow]]
```

A file without views shows its first three signals. The file can have any size. In the app, on an exported website and in a note exported as HTML, the plot has tools to zoom, to measure and to choose other signals. [[guides/see-results/show-a-results-file|Show a results file]] explains them, and the words that can stand above the plot.

## Scripts

```markdown
![[valve.py]]
```

![[examples/valve.py]]

The script runs in its own folder, so it finds the files beside it. **Source** unfolds the code. The word beside the name says how the result stands to the file: *cached* while it belongs to it, *stale · file changed* after you edit the script. [[guides/run/run-a-script|Run a script]] has all the states, and shows how a cell uses the variables of a script.

## Modelica models

```markdown
![[Tank.mo]]
```

![[examples/Tank.mo]]

A Modelica file shows what it declares. Its diagram and its simulation are in [Articula](pb:articula/index).

## Flows

```markdown
![[watering.psf]]
```

![[examples/watering.psf]]

A flow of [Simplicial](pb:simplicial/index) is drawn with its blocks, wires and groups. You can drag and zoom the drawing in the note, and nothing in the flow changes. The last line names the station the flow is made for: the program that runs it.

Add the name of a group, a subsystem or a story to show only that part:

```markdown
![[watering.psf#Each pot]]
```

![[examples/watering.psf#Each pot]]

Dashed ends are wires to the rest of the flow. A `.pss` file is one subsystem or story by itself. A `.pst` file is a station package; its card shows the name, the version and the starter flow.

## Diagrams

```markdown
![The steps of a drain test](diagrams/drain-test-1.diagram.svg)
```

![The steps of a drain test](../guides/write/diagrams/draw-a-diagram-1.diagram.svg)

These are the drawings you [[guides/write/draw-a-diagram|make in a note]]. **Edit** opens the canvas in place.

## Pictures

```markdown
![[drain-light.svg]]
```

![[examples/drain-light.svg]]

A picture has its own size and is never wider than the text. A drawing (`.svg`) that states no size, only a `viewBox`, is as wide as the text when it stands on a line of its own. To see it large, click it in the reader, or press **Full screen** at its corner in a note.

Two files whose names differ only in `-light` and `-dark` are one picture: the note shows the one that suits the theme. Embed either of them. The two behind this plot came from a cell:

```python
import csv
import matplotlib.pyplot as plt

with open("drain.csv") as f:
    rows = [(float(r["time"]), float(r["level"])) for r in csv.DictReader(f)]

parts = ["text.color", "axes.labelcolor", "axes.edgecolor", "xtick.color", "ytick.color"]
for theme, ink, line in [("light", "#1c1c1c", "#2a78d6"), ("dark", "#ececec", "#3987e5")]:
    with plt.rc_context(dict.fromkeys(parts, ink)):
        plt.figure(figsize=(6, 3))
        plt.plot(*zip(*rows), marker="o", color=line)
        plt.xlabel("time [s]")
        plt.ylabel("level [cm]")
        plt.savefig(f"drain-{theme}.svg", bbox_inches="tight", transparent=True)
        plt.close()
```

A picture on the web shows as well, as `![The rig](https://example.org/rig.png)`. The site it comes from isn't told which page shows it.

## 3D models

```markdown
![[sensor-bracket.stl]]
```

![[guides/write/sensor-bracket.stl]]

Drag the model to turn it. [[guides/write/show-a-3d-model|Show a 3D model]] has the keys, the largest size of a file, and what its messages mean.

## Video and sound

```markdown
![[drain-test.mp4]]
![[pump-noise.wav]]
```

Both get a player with the usual controls. Which of the formats play depends on the browser.

## Other files

A PDF, a spreadsheet, a STEP file: the note shows a card with the name of the file and the app that opens it. Click the card to open the file.

An address on the web that isn't a picture, such as `![[https://example.org]]`, shows as a link.

## What a card can say

| Message | Why |
| --- | --- |
| *not written yet · click to create …* | No file has this name. For a note, a script, a table, a flow or a model, a click makes one. |
| *… has no heading “…”. It has:* | The section was renamed. Below it are the headings there are. |
| *… has no group, subsystem or story “…”* | The part was renamed in the flow |
| *… has no view “…”. It has:* | The results file has no view of this name. Below it are the names there are. |
| *Several parts of … are called “…”* | Two parts of the flow have this name. Rename one of them in Simplicial. |
| *… an embed reads files up to 1 MB* | The file is too big to draw. Embed a shorter one, such as every tenth row, or [[guides/see-results/show-results-in-a-note#troubleshooting\|make a results file of it]]. |
| *Can't show …: …, line …* | A quote is out of place in a CSV file, as a lone `6"` is. The line is the one where reading stopped, which for a quote that is never closed is the end of the file. Write a cell that holds a quote in quotes and double the quote inside it, close an open quote, or take it out. |
| *… its data is too long for a still picture* | On a website or in the reader, a view of a results file has more than 32 MB of data. Save a part of the run as a file of its own. |
| *A still picture: a plot is live up to 8 MB of data, …*, or *… the page's live plots … stop at 25 MB* | On an exported website or in a note exported as HTML, the plot has more data than the page takes along. Save the part that matters as a file of its own. |
| *… declares no Modelica class Malachite can find* | The file has no `model`, `block` or `package` in it, or it has a mistake |
| *The picture could not be loaded* | The computer is offline, or the picture isn't there any more |

## See also

- **Topics:** [[guides/see-results/show-results-in-a-note|Show results in a note]], [[guides/see-results/show-a-results-file|Show a results file]], [[guides/write/add-pictures-and-files|Add pictures and files]], [[guides/run/run-a-script|Run a script from a note]], [[with-other-apps|Work with other apps]]
- **Reference:** [[reference/note-syntax|Note syntax]], [[reference/formats|File formats]]
