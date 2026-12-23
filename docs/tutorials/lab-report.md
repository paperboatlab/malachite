# Write a lab report

You record a measurement, plot it, and send the result as one HTML file. You need a hub and a Python runtime.

> [!note] Picture: malachite-lab-report-result
> **Shows:** the finished report.
> **State:** the note *Drain test* as this page writes it, its cells run; scrolled so that the plot of `drain.csv` and the conclusion are in view; `drain.csv` beside the note in **Files**.
> **Crop:** the whole window, which is 16:10.
> **Alt:** A report with a cell, a plot of the measured level and a conclusion.
> **Caption:** The report at the end of this page.

## 1. Make the data file

1. Press {kbd}`Ctrl N`, name the note `Drain test`, and press {kbd}`Enter`.
2. Type `The tank drains through a 6 mm hole.` and press {kbd}`Enter`.
3. Type `/`, choose **Python snippet**, and type this code:

```text
rows = ["time,level", "0,40", "10,31", "20,23", "30,17", "40,12"]
open("drain.csv", "w").write("\n".join(rows) + "\n")
```

4. Press {kbd}`Ctrl Enter`.

`drain.csv` appears in Files beside the note.

## 2. Show the data

1. On a new line, type `![[drain.csv]]` and press {kbd}`Enter`.

The note draws the `level` column against `time`.

## 3. Add what you concluded

1. Type `## Result`.
2. Type `> [!success] The level falls more slowly as the tank empties.`
3. Add the property `status` with the value `done`.

## 4. Send it

1. Press {kbd}`Ctrl K`, then choose **Export note as HTML…**.
2. Choose where to save, or let your browser download it.

The file opens in any browser with no connection. It holds the code, its saved output and the plot, and it has no script.

## See also

- [[guides/run/run-cells|Run cells]]
- [[guides/see-results/show-results-in-a-note|Show results in a note]]
- [[guides/share/export-a-note|Export a note]]
