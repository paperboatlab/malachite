# Manage files

**Files**, at the left of the window, is the folder of your hub. Make, rename, move and delete files there: Malachite then keeps the links between your notes right, and you can undo every step.

![A tree of files with the menu of one note: open, seal, make a package, rename, copy a link, move to trash.](../../shots/malachite-manage-files-menu-light.webp)

*A right-click opens the menu of a file or folder.*

## Make files and folders

Right-click the folder where the new one should go, and choose **New file here…** or **New folder here**. A file can be a note, a diagram, a table or a script: [[guides/write/create-a-note#make-another-kind-of-file|Create a note]] lists the kinds.

## Add files from your computer

Drag files or folders from your file manager onto a folder in **Files**, and Malachite copies them there. A closed folder opens while you hold them over it. The row of a file stands for its folder, and the space below the last row for the top.

A file that is there already stays as it is, and the new one gets the next free name: `level.csv` becomes `level 2.csv`. A message says what was added, such as *2 files added to data*, and offers **Undo**. {kbd}`Ctrl Z` takes it back too, while the keyboard is in **Files**.

A file that you drop on a note goes beside the note, and the note [[guides/write/add-pictures-and-files|shows or links it]]. You can also copy files into the hub's folder with your file manager, and **Files** shows them a moment later.

## Rename and move

Press {kbd}`F2` on a file to rename it. In Tank Lab, do it on `pump-check.md`. The field holds its whole path in the hub, and the name in it is selected. Type `pump-test`: the folder and the ending stay.

![A dialog with the path of a note, its name selected, and a line that says how many links change.](../../shots/malachite-manage-files-rename-light.webp)

*Only the name is selected, so the folder and the ending stay.*

```text
projects/tank-level/notes/pump-test.md
```

Above the field you read what else happens, here *Rewrites 5 links across 4 notes*. Press **Rename**. The other notes now say `[[pump-test]]`.

To move a file, drag it onto a folder. You can also change the folders in the path. A name with no folder before it moves the file to the top of the hub.

A note keeps its ending `.md`, also when you type a new name without one: *Tank notes* becomes `Tank notes.md`. The dot in a name such as `controller v2.0` counts as part of the name. Any other ending that you type stays as you typed it, and the file is no note then.

A folder moves with everything in it. For one with more than 100 files, Malachite asks first.

## Undo a step

{kbd}`Ctrl Z` takes back the last step in **Files**, with the links it rewrote, and {kbd}`Ctrl Shift Z` does it again. Click in **Files** first, because the same key in a note takes back your typing. The menu **Edit** names the step, for example **Undo rename of pump-check.md**. The notification after a step also has **Undo**.

## Get back a deleted file

{kbd}`Del`, or **Move to trash** in the menu, asks nothing. The file goes to the trash of the hub, and you can get it back later:

1. Open the menu **⋮** at the head of **Files** and choose **Trash**.
2. Press **Restore** beside the file.

![The trash with two files, each with its folder, a button to restore it and one to delete it.](../../shots/malachite-manage-files-trash-light.webp)

*The trash takes the place of the tree. **Files** brings the tree back.*

The file goes back to its folder. If another file has the name by now, the old one comes back as `sweep (restored).jl`.

A note may go to the trash while somebody has it open, in another window or in a [[guides/share/work-in-a-shared-hub|shared hub]]. What they typed stays on their screen under *Moved to the trash*, and nothing more is written to the file. **Restore** there brings the note back with what was typed. **Save as…** makes another file of the text, and **Download copy** downloads it. A note that was deleted outside Malachite says *This file is no longer there*, and has the last two.

The same line stands over a file that isn't a note. A text stays on your screen with the same buttons. Any other file of up to 25 MB has **Save as…** and **Download copy** too, and a picture, a video or a sound of that size can still be seen or played. A [[guides/see-results/show-a-results-file|results file]] has neither button.

**Keep in Trash** in the [[reference/hub-settings#keep-in-trash|hub's settings]] says how long the trash keeps a file. The **×** beside a file, **Delete forever**, and **Empty trash…** remove it for good, and both ask first. All Paperboat apps use the same trash for a hub: [Get back what you deleted](pb:paperboat/guides/organise/trash).

## Choose what Files shows

**Files** leaves out what you rarely open: settings, environments and what programs produce. **All files** in the menu **⋮** shows them.

What stands under **Leave out** in the [[reference/hub-settings#leave-out|hub's settings]] never shows, such as a folder `out`. For Malachite these files aren't there: a note can't show one or link to it, and the search doesn't find it.

**Order**, in the same menu, sorts the files **By name** or in **Contents order**, the order in which a book lists its chapters. [[guides/organise/set-contents-order|Set the contents order]] explains it.

**Set icon…** in the menu of a folder gives it an emoji instead of the folder sign, so that you find it at a glance. The icon belongs to the hub, and others who open the hub see it too. **Reset icon** takes it away.

## Tips

- **Reveal in file manager** opens the folder of a file outside Malachite.
- A file of another Paperboat app has **Open in** with the name of the app in its menu.
- An `.html` file opens as text. **Open in browser** shows it as a page. In a hub that you trust, its scripts can read the files of the hub, and nothing else of Malachite.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| An undo is refused | Something is in the way, such as a newer file with the old name. Rename that one and undo again. |
| The menu greys **Rename…** and **Move to trash** | The hub is an example. [[guides/organise/open-an-example\|Copy it]] to change it. |
| *Couldn't add …* | The message says why. A file can have 2 GiB at most, so copy a larger one with your file manager. Nothing goes into `.git` or `.paperboat`, and a guest of a shared hub can't add a name that begins with a dot. |
| Nothing lights up under what you drag | The hub is an [[guides/organise/open-an-example\|example]], which can't be changed. |
| A file of the hub isn't in **Files** | Choose **All files**. If it isn't there either, the hub's settings [[reference/hub-settings#leave-out\|leave it out]]. |

## See also

- **Topics:** [[guides/write/link-notes|Link notes]], [[guides/organise/restore-a-version|Restore a version]], [Manage files in the Paperboat guide](pb:paperboat/guides/organise/files)
- **Reference:** [[reference/interface#files-panel|The Files panel]]
