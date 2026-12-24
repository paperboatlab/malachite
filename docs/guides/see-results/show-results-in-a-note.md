# Show results in a note

Put the data, the plot or the flow beside the words about it. An embed draws a file in the note, and it draws the file as it is at that moment: when the file changes, so does the note.

## Show a data file

Type `![[` on an empty line, a part of the file's name, and {kbd}`Enter`:

```markdown
![[drain.csv]]
```

![[drain.csv]]

The first column goes along the bottom, and the names come from the first row of the file. In the app you can drag the plot, zoom into it, and measure between two cursors.

> [!note] Picture: malachite-show-results-in-a-note-card
> **Shows:** a CSV file drawn as a plot in a note, with two cursors that measure.
> **State:** a hub `tank-study` with `drain.csv` (the file `docs/examples/drain.csv`) and a note *Drain readings* with the line `![[drain.csv]]`; **A/B** pressed below the plot and the two cursors at 20 s and 60 s; the pointer on the card, so that its menu button shows.
> **Labels:** 1 the file, 2 its menu, 3 the cursors, 4 the buttons of the plot.
> **Crop:** the card.
> **Alt:** A plot of the level over the time, on a card with the name of its file, with two cursors and the values between them.
> **Caption:** **A/B** puts two cursors on the plot and shows the difference between them.

| Button below the plot | What it does |
| --- | --- |
| **Pan** | Drag to move the plot |
| **Box zoom** | Drag a rectangle to enlarge it |
| **A/B** | Two cursors, with the distance between them |
| **grid** | The grid on or off |
| **Home view** | Everything in view again |

A file without columns of numbers shows its first rows as a table.

## Compare signals in one plot

When the file has several columns, each one is a line with a colour of its own, and their names become the legend. So a cell can compare two signals without a plotting package: it writes the numbers to a CSV file, and the note draws the file. This cell computes how a tank drains through two valves:

```python
from math import pi, sqrt

def level(time, hole):
    """The level in cm after `time` seconds, for a hole of `hole` cm."""
    k = pi * hole**2 / 4 / 88 * sqrt(981 / 2)
    return max(sqrt(40) - k * time, 0) ** 2

with open("valves.csv", "w") as f:
    print("time [s],6 mm valve,8 mm valve", file=f)
    for time in range(0, 95, 5):
        print(f"{time},{level(time, 0.6):.1f},{level(time, 0.8):.1f}", file=f)
```

```markdown
![[valves.csv]]
```

![[valves.csv]]

Change a number in the cell and run it again, and the plot follows.

## Draw a plot in a cell

A [[guides/run/run-cells|cell]] in Julia can draw the plot itself, with points, lines and the names of both axes. It uses JulixPlot, the plotting package that comes with Julix. This cell sets the measured level beside the one the theory gives:

```julia
using JulixPlot

rows = [parse.(Float64, split(line, ",")) for line in readlines("drain.csv")[2:end]]
t, level = first.(rows), last.(rows)

fig = Figure(; size = (640, 320))
ax = Axis(fig[1, 1]; xlabel = "time [s]", ylabel = "level [cm]")
scatter!(ax, t, level; label = "measured")
lines!(ax, t, (sqrt(40) .- 0.0715 .* t) .^ 2; label = "model")
axislegend(ax)
fig
```

> [!note] Picture: malachite-show-results-in-a-note-plot
> **Shows:** the output of a Julia cell: a plot with points and a line.
> **State:** the note *Drain readings* with the Julia cell of this page, run once.
> **Crop:** the output of the cell, from its head with the time to its foot.
> **Alt:** The measured levels as points on the curve of the model, both falling from 40 cm to 0 in 85 s, with a legend.
> **Caption:** The last line of the cell is the figure, so the cell shows it.

If you don't have Julix, install the package by itself with `paperboat package install julixplot`. [Draw a figure](pb:julix/guides/see-results/draw-a-figure) in the Julix guide shows what else it can draw.

## Show a figure from Python

A cell doesn't draw the figures of matplotlib, but it can save them. Write the figure to a file and embed the file. If the cell says *No module named 'matplotlib'*, [[guides/run/add-packages|add the package]] once.

```python
import csv
import matplotlib.pyplot as plt

with open("drain.csv") as f:
    rows = [(float(r["time"]), float(r["level"])) for r in csv.DictReader(f)]

plt.figure(figsize=(6, 3))
plt.plot(*zip(*rows), marker="o")
plt.savefig("drain-plot.svg", bbox_inches="tight")
```

```markdown
![[drain-plot.svg]]
```

Each run of the cell writes the file again, and the picture in the note follows. The line below the cell, *Figures from Python aren't shown …*, is about the cell only: the file is there all the same.

## Show a flow, a model or another note

The files of the other Paperboat apps show in a note as well. This is the flow that waters the pots in the example My Hub:

```markdown
![[watering.psf]]
```

![[watering.psf]]

| You write | The note shows |
| --- | --- |
| `![[watering.psf]]` | A flow of Simplicial with its blocks and wires |
| `![[watering.psf#Each pot]]` | One group of blocks from it |
| `![[ToneFilter.mo]]` | The name of a Modelica model, its description and the models inside it |
| `![[cooling.jl]]` | A script with a button to [[guides/run/run-a-script\|run it]] |
| `![[pump-check]]` | The text of another note |
| `![[pump-check#Result]]` | One section of it |

An embed only shows the file. Point at it and press the button at its right to open the file in the app it belongs to. The **⋯** menu beside it can also rename the file, copy the link, put another file in its place with **Edit embed**, or move it to the trash.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The card names an app and draws nothing | Malachite doesn't draw this kind of file. Press the button on the card to open it. |
| The card says that a heading isn't there | The section was renamed. The card lists the headings the note has. |
| *an embed reads files up to 1 MB* | Write a shorter file, for example with every tenth row, and embed that one. |

## See also

- **Topics:** [[guides/run/run-cells|Run cells]], [[guides/write/add-pictures-and-files|Add pictures and files]], [[with-other-apps|Work with other apps]]
- **Reference:** [[reference/embeds|Embeds]]
