# Show a results file

A results file keeps one run of a flow or a script: its signals, with their names and units, and what made them. In a note the run becomes a plot. You zoom into it and measure in it right beside your words.

![[fill-test.pbr]]

In this run a controller fills a tank to 5 cm. The level goes a little too far, to 5.23 cm, and then comes back. The run was saved in Julix. The name of every results file ends in `.pbr`.

## Put a run into a note

1. Save the run in a folder of your hub. The table below says how.
2. In the note, type `![[` on an empty line and a part of the file's name, and press {kbd}`Enter`.

| The run is in | How to save it |
| --- | --- |
| Simplicial | {menu}`Run > Save results…`: see [Save results to a file](pb:simplicial/guides/see-results/save-results) |
| Julix | **Save board as…** in the **⋮** menu of a Board, or `save_results` in the script: see [Save results](pb:julix/guides/share/save-results) |
| A cell or a script in a note | A line of Python or Julia: see [the example below](#make-a-results-file-in-a-cell) |
| A terminal | `paperboat run fill.psf --results runs/fill.pbr` |
| A table of measurements | `paperboat pbr convert bench.csv --out bench.pbr` in a terminal. The first column has to be the time. The unit of a column stands in brackets behind its name, with a space between, as in `level (cm)` or `level [cm]` |

When you run it again and save under the same name, the note shows the new run. To look at a file without a note, click it in **Files**.

## Choose what the plot shows

A results file can hold several *views*. A view is a choice of its signals, saved under a name. The note draws the first view. For another one, write `#` and its name behind the file:

```markdown
![[fill-test.pbr#flow]]
```

![[fill-test.pbr#flow]]

The pump gives all it can, 2 l/min, for the first 37 s, until the level has reached 5 cm. Then it falls back to 1.68 l/min, which is what runs out through the valve.

- A Board saved in Julix has a view for each of its cards, with the name of the card.
- A file without views shows its first three signals.
- If no view has the name that you wrote, the card lists the names there are.

## Read values from the plot

In the app, a bar above the plot has the tools for this. None of them changes the file.

![A plot of a level that rises to 5 cm, with two cursors, a box with the difference between them, and a bar of buttons above it.](../../shots/malachite-show-a-results-file-measure-light.webp)

*Where the run comes from (1), the three kinds of plot (2), **cursors** (3) and what they measure (4), the signals (5), and the menu with the export (6).*

| To | Do this |
| --- | --- |
| Move the plot | Drag it |
| Zoom | Hold {kbd}`Ctrl` and turn the wheel. Or choose **zoom** and drag a box around the part you want |
| See everything again | Double-click the plot |
| Measure | Press **cursors**, and drag the lines A and B. A small box says how far apart they are, in time and in each signal |
| Look at other signals | Tick them under **signals**. A click on a name below the plot hides its curve |
| Draw one signal over another | Tick both, and press **x–y**. The first one goes along the bottom |
| See which frequencies are in a signal | Press **fft** |
| Take the numbers or a picture along | Choose an entry under *Export* in the **⋮** menu of the plot: another results file, CSV, MAT for MATLAB, PNG or SVG |

Try it on the level above. The two cursors start at 60 s and at 120 s, and the box says that the level falls by 0.144 cm in this minute.

## Know where a run comes from

Beside the name of the file you read which flow or script was run, in which app, and when. A Board names no script, so here it is only Julix and the time. These words can follow:

| Word | What it says |
| --- | --- |
| *guaranteed* | If you run the flow again with the same files and versions, you get exactly the same numbers |
| *stale · source changed* | The flow or the script has changed since this run |
| *source not here* | The flow or the script isn't in this hub |
| *stopped* | The run was stopped early. The plot has what there was by then |
| *failed* | The run ended with an error. The plot has what there was by then |
| **Edited** | Somebody changed numbers in the file after the run. Click the word to read what was changed, by whom and when. A mark in the plot shows the place |

Every edit says who made it, with the user name of the account and the name of the computer, for example `mei@workshop`. Everybody who gets the file can read that. In a [[guides/share/work-in-a-shared-hub|shared hub]] it is the name that the person gave when signing in, with the name of the computer that shares the hub.

**Open in** at the right leads to the app that made the file. If a flow made it, you can change the flow there, run it again and save it under the same name.

## Make a results file in a cell

A Python cell can write a results file without any other app. This one computes the fill test:

```python
import paperboat.results as results
from math import pi, sqrt

t, level, flow = [], [], []
now, total, dt = 0.0, 0.0, 0.5                         # cm, cm·s, s
for step in range(361):
    error = 5 - now
    total += error * dt
    pump = min(max(1.2 * error + 0.03 * total, 0), 2)  # l/min, 2 at most
    out = pi * 0.6**2 / 4 * sqrt(2 * 981 * now)        # cm³/s, valve of 0.6 cm
    t.append(step * dt)
    level.append(now)
    flow.append(pump)
    now += dt * (pump * 1000 / 60 - out) / 88          # the tank has 88 cm²

results.save("my-fill.pbr", {"t": t, "level": level, "flow": flow},
             units={"level": "cm", "flow": "l/min"}, title="Fill to 5 cm")
```

Run it, and write `![[my-fill.pbr]]` below it. The plot has both signals, each with an axis of its own. Now open the valve a little more: put `0.7` in the place of `0.6`, and run the cell again. The plot follows. This time the pump gives its 2 l/min to the end, and still the level stays below 4 cm.

[Results in Python and C++](pb:paperboat/develop/results) shows how a script adds views and parameters. If the code is in a script that the note runs, the results file appears [[guides/run/run-a-script#see-the-results-files-of-a-run|below its output]] by itself.

## What readers get

In the [[concepts/the-reader|reader]], on an [[guides/share/export-a-site|exported website]] and in a [[guides/share/export-a-note|note exported as HTML]], the plot is a still picture of the same view, with the same words above it. The file itself doesn't go along.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *… its data is too long for a still picture* | The app draws a run of any length, but readers get no picture of a view with more than 32 MB of data. Zoom to the part that matters, choose **Results (.pbr), visible range…** in the **⋮** menu of the plot, and embed the new file. |
| *… it isn't a results file, or it is damaged* | The file wasn't copied or written to its end. Save the run again. |
| *… a newer Paperboat made it, or it isn't a results file* | Update Paperboat in the Launcher. |
| *x–y takes two signals: pick another in Signals* | **x–y** draws one signal over another, and the plot shows only one. Tick a second one under **signals**. |

## See also

- **Topics:** [[guides/see-results/show-results-in-a-note|Show results in a note]], [[guides/run/run-a-script|Run a script from a note]], [[with-other-apps|Work with other apps]]
- **Concepts:** [Results files](pb:paperboat/concepts/results)
- **Reference:** [[reference/embeds|Embeds]]
- **For developers:** [Results in Python and C++](pb:paperboat/develop/results)
