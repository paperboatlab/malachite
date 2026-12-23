# Search a hub

One field finds a note by its title, a file by its name, and every command of Malachite. You don't need to know the folder it is in.

## Find a note or a file

Press {kbd}`Ctrl K`, or press **Search** at the left edge of the window, and type a part of the name. {kbd}`Up` and {kbd}`Down` go through the results, and {kbd}`Enter` opens one.

> [!note] Picture: malachite-search-a-hub-palette
> **Shows:** the search window with notes, files and tags that match a word.
> **State:** a copy of the example Tank Lab; {kbd}`Ctrl K` pressed and `level` typed; **All** chosen.
> **Labels:** 1 the field, 2 what to search in, 3 a note, 4 a file, 5 a tag.
> **Crop:** the search window.
> **Alt:** A search field with the word level, and a list of notes, files and tags that match it.
> **Caption:** The result for `level` in the example Tank Lab.

The letters only have to come in the right order. `step respnse` still finds *Step response at 5 cm*.

| The list has | What it matches | What {kbd}`Enter` does |
| --- | --- | --- |
| Notes | The title | Opens the note |
| Files | The name of the file | Opens the file |
| Words in a diagram | The text of its shapes, such as *Fill to the setpoint* | Opens the note that holds the diagram |
| Tags | `#pump`, with the number of notes that have it | Opens **Views**, where you can [[guides/see-results/use-views\|filter by the tag]] |
| Commands | Their names, such as *Restart the Python session* | Runs the command |

**All**, **Notes**, **Files** and **Commands** above the list narrow it. {kbd}`Tab` goes from one to the next.

## Find words inside a note

{kbd}`Ctrl K` looks at titles and names, not at the text. For the text of the open note, press {kbd}`Ctrl F`.

For the text of all notes, use the search of the [[guides/share/read-a-hub|reader]]:

1. Press {kbd}`Ctrl K`, type `reader`, and choose **Open in reader**.
2. In the reader, press {kbd}`Ctrl K` and type the word.

In Tank Lab, `recalibrating` finds the note *Step response at 5 cm* and shows the sentence around the word.

A hub is a folder of text files, so the tools of your system work on it as well:

```sh
grep -rn "recalibrating" --include="*.md" .
```

```text
projects/tank-level/notes/step-response-5cm.md:14:Second step test on the tank after recalibrating the level sensor (see [[protocol-level-sensor]]).
```

## Find a command

When you don't remember a key or a menu, type what you want to do. `seal`, `export` or `screenshot` finds the command, with its key beside it. A grey command can't run at the moment. Point at it to read why.

The field also works while no hub is open. It then finds commands and the [[guides/organise/open-an-example|examples]].

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A note isn't found by the name of its file | The search knows notes by their titles. Type a word of the title. |
| A file isn't found | **Files** leaves out the settings and what programs produce. Choose **All files** in its **⋯** menu, and the search finds them too. |

## See also

- **Topics:** [[guides/see-results/use-views|Use views]], [[guides/see-results/explore-links|Explore links]], [[guides/share/read-a-hub|Read a hub]]
- **Reference:** [[reference/commands|Commands]], [[reference/shortcuts|Keyboard shortcuts]]
