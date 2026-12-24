# Sync with a cloud folder

Work on the same hub on two computers, for example on the one in the lab and on your laptop. A hub is a folder, so the app of Dropbox, OneDrive, Google Drive or iCloud Drive can keep it the same on both. Paperboat itself sends your files nowhere.

## Put the hub into the synced folder

Close the hub and move it in a terminal:

```text
$ paperboat hub move "Pump study" ~/Dropbox/"Pump study"
moved Pump study: ~/Documents/paperboat/Pump study → ~/Dropbox/Pump study
```

On the other computer, wait until the sync app has copied the folder. Then choose {menu}`File > Open folder…` and pick it. Paperboat knows the folders of these four services and says so in its list:

```text
$ paperboat hub list
HUB          WHERE                            STATE
Pump study   Dropbox · ~/Dropbox/Pump study   Dropbox's app syncs it
tank-lab     Local · ~/lab/tank-lab           on this computer
```

The [[guides/organise/restore-a-version|versions]] travel with the hub. Each computer writes a history file of its own, and the list of versions shows what was done on both.

## When a note was changed on both

A sync app copies whole files and can't put two texts together. If you change *Pump check* on both computers before it has copied anything, it keeps both files and gives one of them another name, such as `pump-check (Mei's conflicted copy 2026-12-01).md`. This is a conflict copy.

Malachite looks for such copies when a hub opens. The bar says how many there are, and **Files** marks each of them with the word *conflict*.

> [!note] Picture: malachite-sync-with-a-cloud-folder-conflict
> **Shows:** a conflict copy, marked in **Files**.
> **State:** a copy of the example Tank Lab in a folder `Dropbox`, with a file `projects/tank-level/notes/pump-check (Mei's conflicted copy 2026-12-01).md` beside `pump-check.md`, in which the gains are *kp 55, ki 3*; the hub opened again, the folder `notes` open in **Files**, the copy selected.
> **Labels:** 1 the number of copies, 2 the copy.
> **Crop:** the left part of the window: the bar with the name of the hub, **Files**, and the note.
> **Alt:** The bar says that there is one conflict copy, and in the tree of files one note is marked as a conflict.
> **Caption:** Malachite marks the copy that the sync app left.

1. Open `pump-check.md` and the copy, each in its own tab, and compare them.
2. Write what is right into `pump-check.md`.
3. Move the copy to the trash.

## Tips

- Give the sync app time to finish before you shut one computer and go on with the other. Most conflict copies come from haste.
- To write in one note at the same moment as somebody else, [[guides/share/share-a-hub|share the hub]] instead.
- A second computer asks before it installs [[guides/organise/manage-hub-packages|packages that the hub brings]], because each computer decides by itself which hubs it trusts.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A conflict copy isn't marked | Malachite knows the names that Dropbox, Syncthing and rclone use: *(… conflicted copy …)*, *.sync-conflict-…* and *.conflict1*. Other apps have names of their own. Look for a second file with nearly the same name. |
| You don't know where the copies are | `paperboat hub show tank-lab` lists them with their folders. |

## See also

- **Topics:** [[guides/organise/manage-hubs|Make and open hubs]], [[guides/organise/restore-a-version|Restore a version]], [[guides/share/share-a-hub|Share a hub]], [Rename, move or remove a hub](pb:paperboat/guides/hubs/organise)
- **Concepts:** [[concepts/history-and-sealing|History and sealing]], [Hubs](pb:paperboat/concepts/hubs)
