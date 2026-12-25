# Search a hub

One field finds a note by its title or the name of its file, any other file by its name, and every command and setting. You don't need to know the folder or the menu it is in.

## Find a note or a file

Press {kbd}`Ctrl K`, or press **Search** at the left edge of the window, and type a word of the name. {kbd}`Up` and {kbd}`Down` go through the results, and {kbd}`Enter` opens one.

![A search field with the word sensor, and under it a tag, a file and two notes that match, each kind under its own heading.](../../shots/malachite-search-a-hub-palette-light.webp)

*What `sensor` finds in the example Tank Lab: the field (1), a heading for each kind (2), a note with its folder (3), and the keys (4).*

The beginning of a word is enough, the words can come in any order, and one wrong letter is forgiven: `step respnse` still finds *Step response at 5 cm*. Names that have only some of the words come last.

| Heading | What it matches | What {kbd}`Enter` does |
| --- | --- | --- |
| Notes | The title, or the name of the file | Opens the note |
| Files | The name of any other file | Opens the file |
| Diagrams | The text in a shape, such as *Fill to the setpoint* | Opens the note that holds the diagram |
| Tags | `#pump`, with the number of notes that have it | Shows the notes that have the tag, in [[guides/see-results/use-views\|Views]] |
| Commands | The name, or another word for it | Runs the command |
| Insert | A kind of block, such as *table* | Puts it into the open note |
| Settings | The name of a setting, such as *margin* | Opens the settings at this place |
| Apps | Another Paperboat app | Opens it on the same hub |
| Guide | The title or a heading of a page in this guide | Opens the page |
| Not installed | What is in a package that you don't have yet | Asks, and then installs the package |

A tag opens the view **All notes** with the tag as its filter. If you are making a view and haven't saved it yet, save it first, because this takes its place.

The heading with the best match comes first. {kbd}`Tab` shows only the kind you have selected, for example the notes, and a second {kbd}`Tab` shows everything again.

## Find words inside a note

{kbd}`Ctrl K` looks at titles and names, not at the text. For the text of the open note, press {kbd}`Ctrl F`.

For the text of all notes, use the search of the [[guides/share/read-a-hub|reader]]:

1. Press {kbd}`Ctrl K`, type `reader`, and choose **Open in reader**.
2. In the reader, press {kbd}`Ctrl K` and type the word.

In Tank Lab, `recalibrating` finds the note *Step response at 5 cm* and shows the sentence around the word.

A hub is a folder of text files, so the tools of your system work on it as well. This command, run in the folder of Tank Lab, lists the notes that have the word:

```sh
grep -rl "recalibrating" --include="*.md" .
```

```text
./projects/tank-level/notes/step-response-5cm.md
```

## Find a command

When you don't remember a key or a menu, type what you want to do. Malachite knows other words for its commands as well: `kanban` finds **Views**, and `delete` finds **Move to trash**. The line below the list says what the command does and in which menu it is. A grey command can't run at the moment, and the same line says why, for example *Open a note first.*

With nothing typed, the list starts with the commands you used lately.

The field also works while no hub is open. It then finds what needs none: commands, settings, the guide and the [[guides/organise/open-an-example|examples]].

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A note isn't found by the name of its file | The search knows notes by their titles. Type a word of the title. |
| A file isn't found | **Files** leaves out the settings and what programs produce. Choose **All files** in its **⋮** menu, and the search finds them too. |

## See also

- **Topics:** [[guides/see-results/use-views|Use views]], [[guides/see-results/explore-links|Explore links]], [[guides/share/read-a-hub|Read a hub]]
- **Reference:** [[reference/commands|Commands]], [[reference/shortcuts|Keyboard shortcuts]]
