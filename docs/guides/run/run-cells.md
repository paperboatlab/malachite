# Run cells in a note

Use this to run code in a note and keep what it prints.

> [!note] Picture: malachite-run-cells-output
> **Shows:** a Julia cell with its result, and a second one that waits for its first run.
> **State:** the note *Cooling* with the two cells of this page; the first one run, the second one not; the cursor in the first.
> **Labels:** 1 the language, 2 **Run**, 3 the state, 4 the output.
> **Crop:** the two cells.
> **Alt:** A cell with four lines of Julia and its output below, and a second cell that has not run.
> **Caption:** The output stays below the cell and is saved with the hub.

> [!note] Picture: malachite-run-cells-runtimes
> **Shows:** the runtimes of the hub, one of them running a cell.
> **State:** the note *Cooling* of the picture above; the cell `sleep(60)` running; the runtimes key in the bar open.
> **Crop:** the right end of the bar with the list.
> **Alt:** A list with Julia, busy with a cell, and Python, off, with keys to interrupt and restart Julia.
> **Caption:** The runtimes key shows what runs, and stops it.

1. Type `/` and choose **Julia snippet** or **Python snippet**, or choose {menu}`Note > Insert Julia cell`.
2. Type the code.
3. Press {kbd}`Ctrl Enter`, or press **Run**.

The output shows under the cell: text, values, errors with their traceback, and pictures. The first run of a language downloads its runtime, which can take a few minutes.

## Variations

- **Run everything:** {kbd}`Ctrl Shift Enter` runs the note's cells from the top. After a cell fails or is stopped, the rest are skipped and keep their old output.
- **Stop:** press **Stop** on the running cell. A cell that does not stop in 3 seconds restarts its session.
- **Start afresh:** {menu}`Note > Restart the Julia session` or **Restart the Python session**. Variables are lost.
- **Share a variable:** every note of the hub uses one session per language. A variable set in one note is there in the next.
- **Write a file:** a relative path lands beside the note; `../` and absolute paths stay within the hub. The files appear in Files and are versioned a few seconds later. `out/` folders are left out of history.
- **HTML output** shows as text.

## If it doesn't work

- ***Read-only file system*:** the code wrote into `.paperboat/`, or the note is in an example. An example writes nothing.
- **A package is not found:** see [[guides/run/add-packages|Add packages]].
- **On a Mac nothing runs:** cells run in containers. Malachite uses Podman or Docker. Podman's machine and Colima are tested; Docker Desktop is not.

## See also

- [[concepts/cells-and-sessions|Cells and sessions]]
- [[reference/messages|Messages]]
