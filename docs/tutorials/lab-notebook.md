# Keep a lab notebook

You take the example Tank Lab, a notebook about one water tank, and carry its project on: read the first step test, plan the second one, compute what it should show, and follow both on a board. It takes about 15 minutes.

> [!note] Picture: malachite-lab-notebook-result
> **Shows:** the board of the project with the new note in the column *in progress*.
> **State:** the copy of Tank Lab as this page leaves it: the note *Step response at 10 cm* made, linked and in progress, *Step response at 5 cm* done; **Views** open on *Tank level*.
> **Place:** here, at the top. Also in tutorials/index.md, table *Tutorials*, column 1; in index.md, table *Featured examples*, column 1.
> **Crop:** the whole window, which is 16:10.
> **Alt:** A board with the tests of a tank, one of them in progress and two done.
> **Caption:** The board at the end of this page: the first test is done, the second is running.

## Before you start

The examples come with the package `paperboat-examples`, which the Launcher has on its page **Packages**. The computations run in Python. [[guides/run/run-cells|Run cells]] says what your computer needs for that.

## Make the notebook yours

1. Press {kbd}`Ctrl K`, type `tank` and choose **Open example: Tank Lab**.
2. The example is read-only. Press **Copy to a folder…** on the banner above the note and choose a folder, for example `Documents`.

A new window opens on the copy, and from here on you work in it. The folder `projects/tank-level` holds everything about the tank: notes, scripts, a picture, and the record of one test run.

## Read the last test

Press {kbd}`Ctrl K`, type `step`, and open *Step response at 5 cm*. The controller had to raise the water from 0 to 5 cm, and the note tells how well it did. Scroll to the script `step_metrics.py` and press **Run** on its card:

```text
overshoot 8.7%, settled after 37.8 s
```

The script has read the record of the run and computed the two numbers from it. The last lines of the note say what comes next: *repeat at 10 cm for tank-characterisation-v2*.

## Start the next test from a link

Click the link `tank-characterisation-v2`. This note is the plan: three tests at three levels, of which one is done. The next test gets a note of its own, and the best place to make it is the plan, because then the two are linked from the start.

1. Click behind the last word of the first paragraph.
2. Type a space, `The second one: `, and two square brackets, `[[`. A list of your notes opens.
3. Type `step-response-10cm`, and choose **Create “step-response-10cm”** at the end of the list.

Malachite makes the note in the folder of the plan and says *Created step-response-10cm.md*.

## Write the plan

Click the link that you have made. The new note opens, with a title and nothing below it. Click the title, press {kbd}`Ctrl A` twice so that the whole note is selected, and paste this text over it:

````markdown
# Step response at 10 cm

The second step of [[tank-characterisation-v2]]: the setpoint goes from 0 to **10 cm**, with the gains from [[pump-check]].

## What to expect

The first step went over its setpoint by this much:

![[step_metrics.py]]

The second one should do the same. Above 8 cm the sensor reads 0.4 mm too much for each cm, see [[sensor-drift]].

```python
peak = 10 * (1 + overshoot)
shown = peak + 0.04 * (peak - 8)
print(f"peak {peak:.1f} cm, the sensor shows {shown:.1f} cm")
```

## Before the run

- [ ] Zero the sensor with [[protocol-level-sensor]]
- [ ] Open the outlet valve fully
- [ ] Limit the pump to 60 %

## Result
````

Press {kbd}`Ctrl Shift Enter`. Malachite runs the script and then the cell below it:

```text
overshoot 8.7%, settled after 37.8 s
peak 10.9 cm, the sensor shows 11.0 cm
```

The cell never says what `overshoot` is. It has the number from the script, because all Python code of a hub runs in one [[concepts/cells-and-sessions|session]]. You now know before the test what it should show.

## Say what kind of note it is

The lines above the title are the properties of the note. They decide where it appears on the board.

1. Click the value beside `kind` and choose **experiment**.
2. Click the value beside `status` and choose **in progress**.
3. Press **Add property**, choose **project**, type `tank-level` and press {kbd}`Enter`.

## Follow the project on the board

Press {kbd}`Alt 2`. The board *Tank level* belongs to the example. It shows every note with the project `tank-level` as a card, in a column for its status, and your new note is there.

*Step response at 5 cm* still stands in the column *in progress*, although the test is over. Drag its card to **done**. Malachite writes the new status into the note.

## Do the test

Click the card *Step response at 10 cm* to go back to the note. In the lab you now tick the boxes one by one, run the test, and write what you saw under *Result*, for example:

```markdown
The level went up to 11.1 cm on the sensor and settled after 39 s. That fits the plan.
```

The panel **Links** at the right has kept the trail meanwhile. **Backlinks** names the plan that led to this test, and **History** lists each run and each change with its time. In a year you can still follow how the result came about.

## Where to go from here

- Plan the third test in the same way. Its gains come from the script `sweep.jl`, which the plan shows as a card.
- [[guides/organise/seal-a-note|Seal the note]] of a finished test, so that nobody changes it by accident.
- Make a [[guides/organise/make-a-package|template]] from your plan, and every test begins with the same three headings.

## See also

- **Topics:** [[guides/write/link-notes|Link notes]], [[guides/write/add-properties|Add properties]], [[guides/see-results/use-views|Use views]], [[guides/run/run-a-script|Run a script from a note]]
- **Examples:** [[tutorials/lab-report|Write a lab report]], [[tutorials/index#examples|Tank Lab and My Hub]]
