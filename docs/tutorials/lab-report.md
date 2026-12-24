# Write a lab report

You write up a small experiment: how fast a tank drains through its valve. The report holds the readings, the theory and the computation, and at the end you send it as one file. It takes about 15 minutes.

> [!note] Picture: malachite-lab-report-result
> **Shows:** the finished report.
> **State:** the hub *Drain study* and the note *Drain test* as this page makes them, the cell run; scrolled so that the title *Drain test* is at the top and the plot of `drain.csv` and the formula of the law are in view; `drain.csv` beside the note in **Files**.
> **Place:** here, at the top. Also in tutorials/index.md, table *Tutorials*, column 2; in index.md, table *Featured examples*, column 2.
> **Crop:** the whole window, which is 16:10.
> **Alt:** A report with the title Drain test, a plot of the falling level and the formula of the law behind it.
> **Caption:** The report at the end of this page, from its title to the theory.

## Before you start

The computation runs in Python. [[guides/run/run-cells|Run cells]] says what your computer needs for that. You need no measurement of your own, because the readings are on this page.

## Make a hub with the readings

A [hub](pb:paperboat/concepts/hubs) is a folder with everything that belongs to one piece of work.

1. Press **New hub…** on the Start page, type `Drain study` and press **Create**.
2. Press {kbd}`Ctrl N` and type `drain`. In the list below the name choose **Table (.csv)**, and press **Create**.
3. Click into the file, press {kbd}`Ctrl A`, paste these readings over the text that is there, and press {kbd}`Ctrl S`:

```text
time,level
0,40.0
5,35.6
10,31.5
15,27.6
20,24.0
25,20.6
30,17.5
35,14.6
40,12.0
45,9.7
50,7.6
55,5.7
60,4.1
65,2.8
70,1.7
75,0.9
80,0.4
85,0.1
```

The first column is the time in seconds, the second the level in centimetres. With a data logger you would copy its file into the folder of the hub instead.

## Begin the report

Press {kbd}`Ctrl N`, type `Drain test` and press {kbd}`Enter`. The cursor is at the title of the new note. Go to the end of the line, press {kbd}`Enter` and write what was done:

```text
A tank stood 40 cm high in water. Its cross-section is 88 cm². At 0 s the valve was opened, and the level was read every 5 s.
```

On the next line type `![[`, then `drain`, and press {kbd}`Enter` when `drain.csv` is chosen. The readings appear as a plot, level over time. The note draws the file itself, so a corrected reading would show here at once.

![[drain.csv]]

## Write down the theory

Press {kbd}`Ctrl End` to get below the plot, and paste the next part. Between the dollar signs is a [[guides/write/write-equations|formula in LaTeX]]:

```markdown
## What the theory says

A tank that drains through a small hole follows Torricelli's law. The square root of the level $h$ falls on a straight line:

$$
\sqrt{h(t)} = \sqrt{h_0} - k\,t, \qquad k = \frac{a}{A}\sqrt{\frac{g}{2}}
$$

$A$ is the cross-section of the tank, $a$ the one of the hole.

## What the readings say
```

Malachite turns the text into headings and a drawn formula:

$$
\sqrt{h(t)} = \sqrt{h_0} - k\,t, \qquad k = \frac{a}{A}\sqrt{\frac{g}{2}}
$$

## Compute with the readings

So the roots of the levels should lie on a line, and its slope tells how large the hole is. Press {kbd}`Ctrl End` and {kbd}`Enter`, type `/python` and press {kbd}`Enter`. An empty cell opens. Paste this code into it:

```python
import csv
from math import pi, sqrt
from statistics import linear_regression

with open("drain.csv") as f:
    rows = [(float(r["time"]), float(r["level"])) for r in csv.DictReader(f)]

times = [time for time, level in rows]
roots = [sqrt(level) for time, level in rows]
slope, start = linear_regression(times, roots)

k = -slope
hole = k * 88 / sqrt(981 / 2)
print(f"k = {k:.4f}, the tank is empty after {start / k:.0f} s")
print(f"the valve acts like a hole of {10 * sqrt(4 * hole / pi):.1f} mm")
```

Press {kbd}`Ctrl Enter`. The result appears below the code:

```text
k = 0.0713, the tank is empty after 89 s
the valve acts like a hole of 6.0 mm
```

The cell finds `drain.csv` by its name alone, because a cell works in the folder of its note.

## Compare with the drawing

The valve's drawing gives its hole as 7.5 mm, and the readings say 6.0 mm. A plot shows how much that is. Press {kbd}`Ctrl End` and {kbd}`Enter`, make another Python cell, and paste this code:

```python
k_drawn = pi * 0.75**2 / 4 / 88 * sqrt(981 / 2)

with open("drain-compared.csv", "w") as f:
    print("time,readings,7.5 mm hole", file=f)
    for time, level in rows:
        drawn = max(roots[0] - k_drawn * time, 0) ** 2
        print(f"{time:g},{level},{drawn:.1f}", file=f)
```

The cell knows `rows` and `roots` from the first one, because all Python code of a hub runs in one [[concepts/cells-and-sessions|session]]. Press {kbd}`Ctrl Enter`. Nothing is printed, but there is a second file beside `drain.csv` now. Press {kbd}`Ctrl End` and {kbd}`Enter`, type `![[drain-c` and press {kbd}`Enter`. The new file has two columns of levels, so its plot has two lines:

![[drain-compared.csv]]

Through a hole of 7.5 mm the tank would run empty in 57 s, and it took 89 s. The jet behind a hole is narrower than the hole itself, and so the valve acts like a smaller one.

## Say what came out

A reader looks for the result first, so give it a box that stands out. Press {kbd}`Ctrl End` and {kbd}`Enter`, and paste this:

```markdown
## What came out

> [!success] Result
> The tank drains as the law says. The valve acts like a hole of 6.0 mm, not 7.5 mm.
```

Such a box is called a [[reference/note-syntax#callouts|callout]]. In the note it looks like this:

> [!success] Result
> The tank drains as the law says. The valve acts like a hole of 6.0 mm, not 7.5 mm.

The report is finished, so say it: open the menu of **status** above the title, choose **Other…**, type `done` and press {kbd}`Enter`.

## Send it

1. Press {kbd}`Ctrl K`, type `export` and choose **Export note as HTML…**.
2. Choose where to save the file. In a browser tab, the browser downloads it.

`drain-test.html` holds the text, the plots, the formula, the code and its results. It opens in any browser, without Malachite and without a connection. If somebody asks how you got the 6.0 mm, the answer is in the report.

> [!example]- The whole note
> Malachite puts a few lines with the date and the author above this text.
>
> ````markdown
> # Drain test
>
> A tank stood 40 cm high in water. Its cross-section is 88 cm². At 0 s the valve was opened, and the level was read every 5 s.
>
> ![[drain.csv]]
>
> ## What the theory says
>
> A tank that drains through a small hole follows Torricelli's law. The square root of the level $h$ falls on a straight line:
>
> $$
> \sqrt{h(t)} = \sqrt{h_0} - k\,t, \qquad k = \frac{a}{A}\sqrt{\frac{g}{2}}
> $$
>
> $A$ is the cross-section of the tank, $a$ the one of the hole.
>
> ## What the readings say
>
> ```python
> import csv
> from math import pi, sqrt
> from statistics import linear_regression
>
> with open("drain.csv") as f:
>     rows = [(float(r["time"]), float(r["level"])) for r in csv.DictReader(f)]
>
> times = [time for time, level in rows]
> roots = [sqrt(level) for time, level in rows]
> slope, start = linear_regression(times, roots)
>
> k = -slope
> hole = k * 88 / sqrt(981 / 2)
> print(f"k = {k:.4f}, the tank is empty after {start / k:.0f} s")
> print(f"the valve acts like a hole of {10 * sqrt(4 * hole / pi):.1f} mm")
> ```
>
> ```python
> k_drawn = pi * 0.75**2 / 4 / 88 * sqrt(981 / 2)
>
> with open("drain-compared.csv", "w") as f:
>     print("time,readings,7.5 mm hole", file=f)
>     for time, level in rows:
>         drawn = max(roots[0] - k_drawn * time, 0) ** 2
>         print(f"{time:g},{level},{drawn:.1f}", file=f)
> ```
>
> ![[drain-compared.csv]]
>
> ## What came out
>
> > [!success] Result
> > The tank drains as the law says. The valve acts like a hole of 6.0 mm, not 7.5 mm.
> ````

## Where to go from here

- Draw the line of the law through the readings. [[guides/see-results/show-results-in-a-note#draw-a-plot-in-a-cell|Draw a plot in a cell]] does it with these numbers.
- [[guides/organise/seal-a-note|Seal the note]] before you hand it in, so that nothing in it changes any more.
- Make a [[guides/organise/make-a-package|template]] of the headings for your next report.

## See also

- **Topics:** [[guides/write/write-equations|Write equations]], [[guides/run/run-cells|Run cells]], [[guides/share/export-a-note|Export a note]]
- **Examples:** [[tutorials/lab-notebook|Keep a lab notebook]], [[tutorials/publish-a-book|Publish a book]]
- **Reference:** [[reference/note-syntax|Note syntax]]
