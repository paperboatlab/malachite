# Run a script from a note

Use this to run a `.jl` or `.py` file of the hub and keep its result in a note.

> [!note] Picture: malachite-run-a-script-card
> **Shows:** the card of a Julia script after a run, its source folded.
> **State:** a copy of the example My Hub; *How fast does my coffee cool?* open; the card of `cooling.jl` run once.
> **Labels:** 1 the file, 2 the state, 3 **Run**, 4 the source, 5 the output.
> **Crop:** the card with the sentence above it.
> **Alt:** A card with the name of a script, a Run key, the folded source and the printed result.
> **Caption:** The card shows the script itself, so the note and the file never differ.

1. On an empty line, type `![[` and choose the script.
2. Press **Run** on the card, or {kbd}`Ctrl Enter`.

The script runs in the hub's session, in the script's own folder. Its output shows under the card.

| The card says | It means |
| --- | --- |
| *not run* | No result is kept. |
| *cached* | The result of the file as it is now, with the time it ran. |
| *stale · file changed* | The file changed since. The old output stays, dimmed; **Rerun** runs it again. |
| *failed* | The run failed. The error shows above the last good result. |

The card's menu has **Open**, **Copy path**, **Rerun** and **Clear output**.

## Variations

- **Every card and cell:** {kbd}`Ctrl Shift Enter` runs them in order.
- **In Edit source:** {kbd}`Ctrl Enter` on the embed's line runs it.
- **A failed run** keeps the last good result until a run succeeds or you choose **Clear output**.
- **The code** is folded on the card. The path on it opens the file.

## If it doesn't work

- **The card says the file is too big:** a script over 1 MB is not run from a note.
- **The path opens the file as text:** Julix is not installed.

## See also

- [[reference/embeds|Embeds]]
- [[with-other-apps|With other apps]]
