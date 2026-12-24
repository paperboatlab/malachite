# Open an example

An example is a finished hub to look at and try out. It comes with a [package](pb:paperboat/concepts/packages) and opens read-only, so nothing you do can break it. When you want to change it, take a copy.

Two examples show most of what Malachite does. **Tank Lab** is a lab notebook about a water tank with a controller: tests, a protocol, a plan, and scripts that compute the results. **My Hub** is a private hub with several small projects. The [[tutorials/index#examples|gallery]] shows both.

## Open one

1. Press {kbd}`Ctrl K` and type `example`.
2. Choose **Open example: Tank Lab**. It opens in a window of its own.
3. Open the note *Start here*. It says what each of the other notes shows.

> [!note] Picture: malachite-open-an-example-banner
> **Shows:** the example Tank Lab as it opens, with the banner above the note.
> **State:** the example Tank Lab opened where it is ({kbd}`Ctrl K`, **Open example: Tank Lab**), not copied; *Start here* open.
> **Crop:** the top half of the window.
> **Alt:** Malachite on an example, with a banner that offers a copy to change.
> **Caption:** An example opens read-only. The banner makes a copy of your own.

In a terminal, `paperboat example open malachite/tank-lab` does the same.

## Try it out

You can click every link, use the graph and the views, and run the cells. Open *Step response at 5 cm* and press **Run** on `step_metrics.py`. Its result appears below it, as in a hub of your own:

```text
overshoot 8.7%, settled after 37.8 s
```

Malachite keeps such results beside the example and not in it, so the example stays as it was. Typing, moving files and changing properties do nothing here.

## Make a copy to change

1. Press **Copy to a folder…** on the banner.
2. Choose a folder, for example `Documents/paperboat`.

Malachite makes a folder `tank-lab` in it and opens the copy in a new window. The copy is a hub like any other. It has its own [[guides/organise/restore-a-version|versions]], and later changes to the example don't touch it. [[tutorials/lab-notebook|Keep a lab notebook]] starts from such a copy.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The search lists no examples | The package `paperboat-examples` isn't installed. The Launcher has it on the page **Packages**. |
| The first Julia cell takes minutes | Tank Lab brings a Julia environment, and Julia installs its packages once. |

## See also

- **Topics:** [Open an example in any app](pb:paperboat/guides/packages/examples)
- **Examples:** [[tutorials/index|Tutorials and examples]], [[tutorials/lab-notebook|Keep a lab notebook]]
- **Reference:** [[reference/interface#example-banner|Example banner]]
