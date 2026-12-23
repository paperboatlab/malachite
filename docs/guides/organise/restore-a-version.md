# Restore a version

Use this to go back to how a note, or the whole hub, was before.

> [!note] Picture: malachite-restore-a-version-diff
> **Shows:** the dialog that restores a version, with the lines that would change.
> **State:** a copy of the example Tank Lab; in *Pump check* the gains changed from `kp 40, ki 2` to `kp 55, ki 3` and a second paragraph added, each kept as a version; **Restore** pressed on the first version.
> **Crop:** the dialog.
> **Alt:** A dialog with two columns of text, the changed words marked, and a key that restores the version.
> **Caption:** Before anything changes you see what comes back.

1. Open the note.
2. In the Links panel, find **Versions**.
3. Press **Restore** on the version.
4. Read the differences, in **Unified** or **Split** view.
5. Press **Restore this version**.

The old text is back. The current one stays in the versions, so you can return to it.

## Variations

- **The whole hub:** switch from **This note** to **Whole hub**. The dialog lists the files that change.
- **From a terminal:** `paperboat hub history <hub> [path]` and `paperboat hub restore <hub> <version> [path]`.

## If it doesn't work

- **Nothing was restored:** the note has text that is not saved. Save it first.
- **No versions:** history needs Git on the computer. An example keeps none.

## See also

- [[concepts/history-and-sealing|History and sealing]]
