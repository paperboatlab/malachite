# Show results in a note

Put the data, the plot or the flow beside the words about it. An embed draws a file in the note, and it draws the file as it is at that moment: when the file changes, so does the note.

## Show a data file

Type `![[` on an empty line, a part of the file's name, and {kbd}`Enter`:

```markdown
![[drain.csv]]
```

![[drain.csv]]

The first column goes along the bottom, and the names come from the first row of the file. In the app you can drag the plot, zoom into it with {kbd}`Ctrl` and the wheel, and measure between two points. Above a plot with several lines is a button for each, which hides and shows it; below the plot is a bar of tools.

![A plot of the level over the time, on a card with the name of its file, with two cursors and the values between them.](../../shots/malachite-show-results-in-a-note-card-light.webp)

*The file (1), its menu (2), and the bar of tools below the plot (4). **Measure** has put two lines on it, and their values and the difference stand below (3).*

| Below the plot | What it does |
| --- | --- |
| **Move** | A drag moves the plot |
| **Zoom** | A drag draws a box to zoom into |
| **Fit** | Shows everything again, as a double click does |
| **Measure** | Two lines, A and B, with the distance between them |
| **More** | Shows or hides the grid |

A file without columns of numbers shows its first rows as a table.

## Compare signals in one plot

When the file has several columns, each one is a line with a colour of its own, and a button with its name stands above the plot. A click hides the line, and a second click shows it again. So a cell can compare two signals without a plotting package: it writes the numbers to a CSV file, and the note draws the file. This cell computes how a tank drains through two valves:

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

![The measured levels as points on the curve of the model, both falling from 40 cm to 0 in 85 s, with their names.](../../shots/malachite-show-results-in-a-note-plot-light.webp)

*The last line of the cell is the figure, so the cell shows it.*

In the app the figure is the plot itself: drag it, hold {kbd}`Ctrl` and turn the wheel to zoom, and use the buttons above it and the bar below it as on the other plots. A plot with three axes turns when you drag it. On paper and in a PDF the figure is a still picture.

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
| `![[fill-test.pbr]]` | A run that Simplicial, Julix or a script saved, [[guides/see-results/show-a-results-file\|as a plot]] |
| `![[ToneFilter.mo]]` | The name of a Modelica model, its description and the models inside it |
| `![[sensor-bracket.stl]]` | A part as a [[guides/write/show-a-3d-model\|3D model]] that you can turn |
| `![[cooling.jl]]` | A script with a button to [[guides/run/run-a-script\|run it]] |
| `![[pump-check]]` | The text of another note |
| `![[pump-check#Result]]` | One section of it |

An embed only shows the file. Point at it and press the button at its right to open the file in the app it belongs to. The **⋮** menu beside it can also rename the file, copy the link, put another file in its place with **Edit embed**, or move it to the trash.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The card names an app and draws nothing | Malachite doesn't draw this kind of file. Press the button on the card to open it. |
| The card says that a heading isn't there | The section was renamed. The card lists the headings the note has. |
| *an embed reads files up to 1 MB* | Make a [[guides/see-results/show-a-results-file\|results file]] of it, which can have any size: `paperboat pbr convert long.csv --out long.pbr`. Or write a shorter file, for example with every tenth row. |

## See also

- **Topics:** [[guides/see-results/show-a-results-file|Show a results file]], [[guides/run/run-cells|Run cells]], [[guides/write/add-pictures-and-files|Add pictures and files]], [[with-other-apps|Work with other apps]]
- **Reference:** [[reference/embeds|Embeds]]
