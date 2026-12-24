# Run code

Run Julia and Python in a note, and keep each result below the code that made it.

A code block in Julia or Python is a cell: you run it, and its output appears below it. A script that lives in a file of its own can stay there. Put it in the note with `![[cooling.jl]]` and it shows as a card with a **Run** button, so the note and the script never drift apart.

Cells and scripts run in a session, a running Julia or Python that remembers its variables from one run to the next. Paperboat starts it in a container, so you install neither language yourself. The output is kept in the hub: whoever opens the note later sees the result without running anything.

> [!note] Picture: malachite-run-note
> **Shows:** a script's card and a cell in one note, each with its output below it.
> **State:** a copy of the example Tank Lab; *Step response at 5 cm* open, run once with {menu}`Note > Run all cells` (the first Julia run installs packages for some minutes); scrolled so that the card of `svgplot.py` and the cell `Plot(rows)` with its plot are in view.
> **Crop:** the note.
> **Alt:** A note with a Python script shown as a card, a short cell below it, and the plot the cell drew.
> **Caption:** A script and a cell in one note. The cell uses what the script defined.

## Topics

### Cells and scripts

```toctree
[[guides/run/run-cells]]
[[guides/run/run-a-script]]
```

### Packages

```toctree
[[guides/run/add-packages]]
```

## Commands

| Key or command | What it does |
| --- | --- |
| {kbd}`Ctrl Enter` | Runs the cell or the card the cursor is in |
| {kbd}`Ctrl Shift Enter`, **Run all cells** | Runs every cell and card of the note, from top to bottom |
| **Restart the Julia session**, **Restart the Python session** | Starts the language afresh, without the variables |
| **Manage runtimes…** | Opens the Launcher where the languages and their packages are |

The commands are in the menu {menu}`Note` and in the search, {kbd}`Ctrl K`.

## Examples

| Example | What it shows |
| --- | --- |
| [[tutorials/lab-report\|Write a lab report]] | A cell that computes from a data file |
| [[tutorials/lab-notebook\|Keep a lab notebook]] | Scripts of a project, run from its notes |

## Related information

- [[concepts/cells-and-sessions|Cells and sessions]]: where code runs, and what it can write
- [[guides/see-results/index|See results]]: what a note can draw
- [Runtimes](pb:paperboat/concepts/runtimes): the Julia and Python that Paperboat brings
