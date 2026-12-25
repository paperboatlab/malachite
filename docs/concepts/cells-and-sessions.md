# Cells and sessions

A cell is code in a note. A session is the running Julia or Python that executes it. The cell is text and stays in the note; the session is a program that starts with your first run and ends when you restart it or close the hub.

![[diagrams/cells-and-sessions-1.diagram.svg]]

## One session for each language

A hub has one Python session and one Julia session, and all its notes share them. Cells can therefore build on each other as the lines of one script do, also across notes. If a cell in *Drain readings* sets `rows`, this cell in any other note of the hub finds it:

```python
len(rows)
```

```text
18
```

Load a large file once, in one note, and evaluate it in several.

The two languages don't see each other's variables. To hand a result from one to the other, write it to a file.

## The order of your runs counts

A session knows what you ran, in the order you ran it. The order on the page is another thing. If you run the third cell, change the first and run the third again, the third still works with what the first one did before.

So a note can show results that its cells no longer give when you run them from the top. To be sure of a note, restart the session and [[guides/run/run-cells#run-the-whole-note|run the whole note]].

## A result belongs to its code

Malachite keeps the output of a cell together with the code that made it. Change the code, and the output disappears from the note, because the changed cell hasn't run yet. Undo the change, and the output is back without a run. What stands below a cell is therefore always the result of exactly that code.

The card of a [[guides/run/run-a-script|script]] behaves a little differently. When its file changes, the old output stays in view, dimmed, and the card says *stale · file changed*.

Outputs are saved in the hub, in `.paperboat/out/`. They survive a restart of the computer and move along when you copy the hub. They hang on the note's `id`, so renaming the note doesn't lose them.

## Where the code runs

Malachite runs no code itself. It asks Paperboat for a [runtime](pb:paperboat/concepts/runtimes), a Julia or Python that all the apps use, and Paperboat starts it in a container: a small closed-off system of its own, run by Podman or Docker. Five things follow:

- The version of Julia or Python is the same on every computer, whatever else is installed there.
- Code sees the folder of the hub and no other files of yours. It can write in the hub, except in `.paperboat/`.
- Code has no network. To use data from the internet, download the file and put it in the hub.
- A cell works in the folder of its note, a script in the folder of its file, so short relative paths do.
- Packages come from Paperboat. A package you installed yourself with `pip` or `Pkg` isn't there; [[guides/run/add-packages|add it]] once for all hubs.

On a computer with neither Podman nor Docker, Paperboat uses the Julia or Python that is installed there. The code then runs as any program of yours does, and can reach all your files.

## Examples

The cells of an [[guides/organise/open-an-example|example]] run too, but they can write nothing, because an example is shared by everybody who opens it. Their outputs are kept outside the hub. To let them write, make a copy of the example.

## See also

- **Topics:** [[guides/run/run-cells|Run cells]], [[guides/run/run-a-script|Run a script from a note]], [[guides/run/add-packages|Add Julia and Python packages]]
- **Concepts:** [Runtimes](pb:paperboat/concepts/runtimes) and [Sessions](pb:paperboat/concepts/sessions) in the Paperboat guide
