# Run cells

A cell is a block of Julia or Python code in a note. You run it, and what it prints, returns or draws appears below it. The output is saved with the hub, so the note still shows it tomorrow and on another computer.

## Write a cell and run it

1. Type `/python` on an empty line and press {kbd}`Enter`. For Julia, type `/julia`.
2. Write the code in the block.
3. Press {kbd}`Ctrl Enter`, or press **Run** on the cell.

This cell reads the level of a draining tank from `drain.csv`, a file beside the note:

```python
import csv

with open("drain.csv") as f:
    rows = [(float(r["time"]), float(r["level"])) for r in csv.DictReader(f)]

print(len(rows), "readings, the last at", rows[-1][0], "s")
```

```text
18 readings, the last at 85.0 s
```

A cell runs in the folder of its note, so the name of the file is enough.

The first run of a language downloads it, which takes a few minutes. After that a cell starts at once.

> [!note] Picture: malachite-run-cells-output
> **Shows:** two Python cells of a note, each with its output below it.
> **State:** a hub `tank-study` with `drain.csv` (the file `docs/examples/drain.csv`) and a note *Drain readings* that holds the first two cells of this page; both run; the cursor in the first.
> **Labels:** 1 the language, 2 **Run**, 3 when it ran and how long it took, 4 the output, 5 the Python that ran it.
> **Crop:** the two cells.
> **Alt:** Two cells of Python with their code, the printed results below, and a foot that names the Python version.
> **Caption:** The output stays below the cell and is saved with the hub.

## Go on from an earlier cell

The next cell knows what the first one left behind, here `rows`:

```python
half = next(t for t, level in rows if level <= rows[0][1] / 2)
print("half empty after", half, "s")
max(level for t, level in rows)
```

```text
half empty after 30.0 s
40.0
```

The last line has no `print`. A cell shows the value of its last line by itself, as a prompt does.

The cells run in a session, a Python that stays open while you work. One session serves the whole hub, so a variable you set in one note is there in the next one as well. [[concepts/cells-and-sessions|Cells and sessions]] explains when that helps and when it surprises.

## Use Julia and Python in one note

Each language has a session of its own. A Julia cell doesn't see `rows`, but it can read the same file:

```julia
levels = [parse(Float64, split(line, ",")[2]) for line in readlines("drain.csv")[2:end]]
round.(diff(sqrt.(levels))[1:4]; digits = 2)
```

```text
4-element Vector{Float64}:
 -0.36
 -0.35
 -0.36
 -0.35
```

The square root of the level falls by the same amount every five seconds, as the [[guides/write/write-equations#give-an-equation-its-own-line|equation of the tank]] says it should.

## What a cell shows

| The code | Below the cell |
| --- | --- |
| Prints | The text |
| Ends with a value | The value |
| Ends with a plot or a picture | The picture. [[guides/see-results/show-results-in-a-note\|Show results in a note]] has examples. |
| Fails | The error, with the line of the note it came from |

## Run the whole note

{kbd}`Ctrl Shift Enter`, or {menu}`Note > Run all cells`, runs every cell and every [[guides/run/run-a-script|script]] of the note from top to bottom. When one fails, the ones below it are skipped and keep the output they had.

Before you hand a note to somebody, restart the session with {menu}`Note > Restart the Python session` and run the whole note once. This finds every cell that still relied on something you have deleted.

## Stop a cell

Press **Stop** on the running cell. The session and its variables stay. If the code doesn't react within three seconds, Malachite restarts the session, and its variables are gone.

The **Runtimes** button in the bar lists the sessions of the hub. You can interrupt or restart each of them there.

> [!note] Picture: malachite-run-cells-runtimes
> **Shows:** the runtimes of the hub, one of them running a cell.
> **State:** the note of the picture above with a third cell `import time; time.sleep(60)`, running; one Julia cell run before; the **Runtimes** list in the bar open.
> **Crop:** the right end of the bar with the list.
> **Alt:** A list with Python, busy with a cell, and Julia, idle, each with its memory and buttons to interrupt and restart.
> **Caption:** The list says what runs and how much memory it holds.

## Write a file from a cell

A cell can write files too. A name without a folder lands beside the note, and the file shows in **Files** a moment later:

```python
with open("result.csv", "w") as f:
    f.write("time,level\n30,20\n")
```

A cell can write anywhere in the hub except in `.paperboat/`, where Malachite keeps its own files, and nowhere outside the hub. Put large results that you can compute again in a folder named `out`: Malachite keeps no earlier versions of what is in there, and **Files** doesn't list it.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Read-only file system* | The code writes outside the hub, into `.paperboat/`, or into an example. Write beside the note, or [[guides/organise/open-an-example\|copy the example]] first. |
| *No module named …* or *Package … not found* | The package isn't installed. [[guides/run/add-packages\|Add it]]. |
| A variable has an old value | A cell you changed hasn't run again. Restart the session and run the whole note. |
| **Run** is grey | The note is [[guides/organise/seal-a-note\|sealed]]. Its output stays as it is. |
| *Temporary failure in name resolution* | The code asks for something from the internet, and cells have no network. Download the file yourself and put it in the hub. |
| No cell runs at all | Paperboat finds no Podman, no Docker, and no Julia or Python of your own. Its [requirements](pb:paperboat/reference/requirements) say what to install. |

## See also

- **Topics:** [[guides/run/run-a-script|Run a script from a note]], [[guides/run/add-packages|Add Julia and Python packages]], [[guides/see-results/show-results-in-a-note|Show results in a note]]
- **Concepts:** [[concepts/cells-and-sessions|Cells and sessions]]
- **Reference:** [[reference/messages|Messages]]
