# Restore a version

Malachite keeps the earlier versions of your notes and files. When a sentence was better yesterday, or a script worked before you changed it, look at the old version and bring it back.

## Bring back a note

Suppose you tried new gains in *Pump check* of Tank Lab, and the old ones were better.

1. Open the note.
2. Go to **Versions** at the foot of the panel **Links**. Each row says when the version was made, what happened and who did it.
3. Press **Restore** on the version from before the change. A dialog shows what is different.
4. Press **Restore this version**.

![A dialog with the text of a note, one line marked with a minus and three with a plus, and a button that restores the version.](../../shots/malachite-restore-a-version-diff-light.webp)

*The lines with a minus come back. The lines with a plus go.*

Read the dialog from the old version to the present. Lines with a minus are in the old version, and you get them back. Lines with a plus are in the note now, and they go:

```text
- These gains go into [[step-response-5cm]]: kp 40, ki 2.
+ These gains go into [[step-response-5cm]]: kp 55, ki 3.
```

**Split** shows the two texts beside each other, the old one at the left.

Nothing is lost by going back. The text you had a moment ago is a version too, so you can restore it in the same way.

## Bring back any other file

Scripts, data and pictures have versions as well. Click the file in **Files**: its versions are in the same place. For a file that you deleted, [[guides/organise/manage-files#get-back-a-deleted-file|the trash]] is quicker.

## Bring back the whole hub

Choose **Whole hub** above the versions. The list now has every change in the hub, such as *Added 3 files* or *Removed tag-check.md*. The dialog lists the files that differ, and a click on one shows its lines.

Restoring the hub puts every file of that version back as it was and brings back the ones deleted since. Files you made later stay. So does the text of a [[guides/organise/seal-a-note|sealed]] note, and the dialog counts them: *2 sealed notes stay as they are.*

In a terminal, name the hub, the version and, for a single file, its path:

```text
$ paperboat hub history "Tank study" levels.md
VERSION        WHEN               WHO   WHAT
e2c047d91a7f   2026-12-23 22:42   Mei   Edited
c67c4acaef68   2026-12-23 22:41   Mei   Added
$ paperboat hub restore "Tank study" c67c4acaef68 levels.md
restored levels.md from c67c4acaef68; the version before is kept
```

From Paperboat 0.17.0 on, the command leaves sealed notes as they are too, and names them:

```text
$ paperboat hub restore "Tank study" c67c4acaef68
restored Tank study from c67c4acaef68; the version before is kept
pump-check.md is sealed: it stays as it is
```

When nothing but sealed notes would change, it says *nothing restored from c67c4acaef68*. An older Paperboat writes the version over a sealed note as well, and one from before the seal takes the seal off.

## Know what is kept

Malachite makes a version when you press {kbd}`Ctrl S`, when you go to another note, when the files have been still for two minutes, and when you close the hub. So press {kbd}`Ctrl S` before a change you aren't sure about. What another program changes while Malachite is closed becomes one version the next time you open the hub.

Versions are kept for as long as the hub exists. The panel lists the last 30 of them, the command the last 200. [[concepts/history-and-sealing|History and sealing]] explains what is left out, and how the history travels with the hub.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *History needs Git on this computer* | The versions are stored with the program Git. Install it and open the hub again. |
| *An example keeps no versions* | [[guides/organise/open-an-example#make-a-copy-to-change\|Copy the example]]. The copy keeps them. |
| A file has no versions | Its name is under **Leave out** in the [[reference/hub-settings\|hub's settings]], or it is in a folder that is a Git repository of its own. |
| **Restore this version** is grey | The note is sealed. Only [[guides/organise/seal-a-note#what-a-seal-doesn-t-stop\|the text that was sealed]] can come back. |
| Several versions show as one row, *2 rapid edits* | They were made within half a minute of each other. Click the row to see each. |

## See also

- **Topics:** [[guides/organise/seal-a-note|Seal a note]], [Go back to an earlier version](pb:paperboat/guides/hubs/history)
- **Concepts:** [[concepts/history-and-sealing|History and sealing]]
- **Reference:** [[reference/interface#links-panel|The Links panel]]
