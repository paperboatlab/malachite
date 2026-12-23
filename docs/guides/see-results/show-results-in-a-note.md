# Show results in a note

Use this to put data, scripts, models and flows next to what you wrote about them.

1. On an empty line, type `![[`.
2. Choose the file.

The note draws it read-only, with a key to open it in its app.

| You embed | You see |
| --- | --- |
| A `.csv` file | A plot of its numeric columns, or its first rows |
| A `.jl` or `.py` file | A [[guides/run/run-a-script\|run card]] |
| A Modelica `.mo` file | The class it declares and the classes inside |
| A Simplicial flow or station | A drawing of its blocks and wires |
| A note, or `note#Heading` | Its text, or that section |

> [!note] Picture: malachite-show-results-in-a-note-card
> **Shows:** a CSV file drawn as a plot in a note, with the menu of its card.
> **State:** a copy of the example Tank Lab; a note *Level* beside `runs/2026-11-17_14-01/level.csv` with the line `![[level.csv]]`; the ⋯ menu of the card open.
> **Crop:** the card with the menu.
> **Alt:** A plot of the level over the time, on a card with the name of its file and a menu.
> **Caption:** Every embedded file sits on a card. Its menu opens the file where it belongs.

## Variations

- **One part of a flow:** `![[flows/mix.psf#Shake]]` draws only that group, subsystem or story.
- **A light and dark pair:** embed either picture of a `-light` and `-dark` pair.

## If it doesn't work

- **The card says the app:** that file opens in its app and is not drawn.
- **A heading is not found:** the card lists the headings the note has.

## See also

- [[reference/embeds|Embeds]]
- [[with-other-apps|With other apps]]
