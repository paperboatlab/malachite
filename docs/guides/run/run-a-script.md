# Run a script file from a note

Use this to run a `.jl` or `.py` file of the hub and keep its result in a note.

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

## If it doesn't work

- **The card says the file is too big:** a script over 1 MB is not run from a note.
- **The path opens the file as text:** Julix is not installed.

## See also

- [[reference/embeds|Embeds]]
- [[with-other-apps|With other apps]]
