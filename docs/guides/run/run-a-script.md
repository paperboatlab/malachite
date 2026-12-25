# Run a script from a note

A script that lives in a file of its own can stay there. Put it in a note as a card, press **Run**, and its output appears in the note. The card shows the file itself, so the note and the script can't come apart.

## Put a script in a note

1. Type `![[` on an empty line.
2. Type a part of the script's name, and press {kbd}`Enter` on the file.
3. Press **Run** on the card.

The example My Hub does this in the note *How fast does my coffee cool?*. The line in the note is short:

```markdown
![[cooling.jl]]
```

The script steps a cup of coffee from 90 °C down to room temperature with Euler's method, and prints:

```text
Drinkable after 11.0 min by Euler (dt = 1.0), 11.2 min exactly.
Euler is never more than 0.66 °C off in the first hour.
```

![A card with the name of a script, a Run button, the folded source and the printed result.](../../shots/malachite-run-a-script-card-light.webp)

*The path of the script (1), the state of the result (2), **Run** (3), the folded code (4), and the output (5).*

The code is folded; press **Source** to read it. The script runs in its own folder, so it finds the files beside it by their plain names.

## Change the script

Click the path on the card. A Julia script opens in Julix if you have it, otherwise the file opens in Malachite.

In `cooling.jl`, change the step `dt` from `1.0` to `5.0` and save. The card in the note notices: it says *stale · file changed*, and the old output stays below, dimmed. Press **Rerun**:

```text
Drinkable after 10.0 min by Euler (dt = 5.0), 11.2 min exactly.
Euler is never more than 3.6 °C off in the first hour.
```

With steps five times as long, the error is about five times as large.

## What the card says

| State | What it means |
| --- | --- |
| *not run* | There is no result yet. |
| *cached* and a time | The output belongs to the file as it is now. |
| *stale · file changed* | The file changed after this output was made. |
| *failed* and a time | The last run ended with an error. The error shows above the last good output. |

The **⋮** menu of the card has **Open**, **Copy path**, **Rerun** and **Clear output**.

## Go on with the result in a cell

A script runs in the same [[concepts/cells-and-sessions|session]] as the cells of its language. After the run, a cell below the card can use what the script defined, here the times `ts` and the temperatures `Ts`:

```julia
ts[end], round(Ts[end]; digits = 1)
```

```text
(60.0, 23.2)
```

That keeps the long part in a file, where you can test it, and leaves the short questions in the note.

{kbd}`Ctrl Shift Enter` runs all cards and cells of the note from top to bottom.

## See the results files of a run

A script can keep its signals in a [[guides/see-results/show-a-results-file|results file]], `.pbr`: with `save_results` in Julia, or with `paperboat.results` in Python. From Paperboat 0.17.0 on, the card shows below the output every results file that the run wrote. The first four are drawn, each as a plot that you can zoom into and measure in. The others stand below them by name, and a click opens one.

![A card with the output of a script and below it a plot of the level in a tank.](../../shots/malachite-run-a-script-results-light.webp)

*The plot below the output is the results file that the script wrote.*

With an older Paperboat the card shows only the output. The file is in the hub all the same, so you can embed it below the card.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Too big to run in a note* | The script is over 1 MB. Run it in Julix or in a terminal. |
| The path opens the file as text | Julix isn't installed. You can edit the script as text, or add Julix in the Launcher. |
| A cell below the card doesn't know a variable | The script hasn't run in this session yet. Press **Run** on the card, then run the cell. |

## See also

- **Topics:** [[guides/run/run-cells|Run cells]], [[guides/see-results/show-a-results-file|Show a results file]], [[guides/see-results/show-results-in-a-note|Show results in a note]], [Run a script in Julix](pb:julix/guides/run/run-code)
- **Concepts:** [[concepts/cells-and-sessions|Cells and sessions]]
- **Reference:** [[reference/embeds|Embeds]]
