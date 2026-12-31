# Make and open hubs

Malachite always works in a hub: a folder with the notes, data and code of one project, and with the history of all of it. Make a hub for each project or course. [Hubs](pb:paperboat/concepts/hubs) are the same in all Paperboat apps, so Julix or Simplicial can work in the hub you make here.

## Start an empty hub

1. Press **New hub…** on the Start page. {menu}`File > Close hub` brings you to that page when a hub is open.
2. Type a name, for example `Furuta Lab`, and press **Create**.

The hub is the folder `Furuta Lab` in `Documents/paperboat`, and Malachite works in it at once.

![The Start page with buttons to open or make a hub, a folder, a file or a note, and a list of recent hubs.](../../shots/malachite-manage-hubs-start-light.webp)

*Without a hub, Malachite opens on this page.*

## Turn a folder into a hub

Suppose the notes and measurements of a course are in the folder `tank-course`.

1. Choose {menu}`File > Open folder…` and pick the folder. Malachite says *tank-course isn't a hub*.
2. Press **Make it a hub**.

Your files stay as they are. Malachite adds one folder, `.paperboat`, with the [[reference/hub-settings|settings]] and the history. Every Markdown file in `tank-course` is a note now, and the links between them work.

What you deleted in this folder with Julix, Articula or Simplicial moves into the [[guides/organise/manage-files#get-back-a-deleted-file|trash]] of the hub, where you can put it back. [Turn a folder into a hub](pb:paperboat/guides/hubs/create#turn-a-folder-into-a-hub) in the Paperboat guide shows the same in a terminal.

## Open another hub

{menu}`File > Open recent` lists the hubs you used last, and so does the Start page. For any other hub, choose {menu}`File > Open a hub…`, or press the sign before the hub's name in the bar. The **Hubs** window opens, which has every hub on this computer.

When you change to another hub, the Julia and Python [[concepts/cells-and-sessions|sessions]] of the one you leave end. Its notes and results are as you left them when you come back.

**Open recent**, **Open folder…** and **New hub…** open the other hub in every window of Malachite, and {menu}`File > Close hub` closes the hub in every one. If another window holds text that isn't saved, Malachite asks *Save changes to …?* first, with **Save**, **Don't save** and **Cancel**. For several notes it names the first and says how many more there are. When **Save** can't write one of the notes, the hub stays open and a message names it. When the other window doesn't answer, the question says so, or asks *Leave the hub?*

## Rename a hub

Open {menu}`Settings > Hub` and press **Rename**. All apps show the new name. The folder keeps the one it has, so shortcuts and scripts that name the folder go on working.

## Move a hub

Close the hub first. Then give its name and the new place in a terminal:

```sh
paperboat hub move "Furuta Lab" ~/teaching/furuta-lab
```

The **Hubs** window can do it too: [Rename, move or remove a hub](pb:paperboat/guides/hubs/organise).

## Take a hub off the list

Press **Remove from the list** in {menu}`Settings > Hub`. Paperboat forgets the hub, and the folder with its files stays where it is. If the hub brought packages that nothing else uses, the question lists them, and those you leave ticked are removed too. **Open folder…** puts the hub back on the list.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *… is your home folder, which is never a hub itself* | All your files would belong to the hub. Make a folder for the project and open that one. A disk can't be a hub either. |
| *Some of what you threw away here before isn't in the hub's Trash* | The message names what couldn't be moved, and why. Nothing was deleted: it is where it was. |
| A folder can't be opened as a hub | Its `.paperboat` is a link to another place. It has to be a real folder. |
| **Move…** in the settings only shows a command | A hub can't move while an app has it open. Close it and use the command. |
| {menu}`File > Open a hub…` is missing | Malachite is open in a browser. The entry is there in a Paperboat window. |

## See also

- **Topics:** [[guides/organise/manage-files|Manage files]], [[guides/share/sync-with-a-cloud-folder|Sync with a cloud folder]], [Work with hubs](pb:paperboat/guides/hubs/index)
- **Concepts:** [[concepts/hubs-and-files|Hubs and files]]
- **Reference:** [[reference/hub-settings|Hub settings]], [[reference/command-line|Command line]]
