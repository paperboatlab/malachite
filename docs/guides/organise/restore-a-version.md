# Restore a version

Use this to go back to how a note, or the whole hub, was before.

1. Open the note.
2. In the Links panel, find **Versions**.
3. Press **Restore** on the version.
4. Read the differences, in **Unified** or **Split** view.
5. Press **Restore this version**.

The old text is back. The current one stays in the versions, so you can return to it.

> [!note] Screenshot placeholder: malachite-restore-a-version-diff
> - **Shows:** the restore dialog with a difference.
> - **State:** a note with at least two versions, one line changed between them.
> - **Label:** 1 Unified/Split, 2 changed lines, 3 Restore this version.
> - **Crop:** the dialog. Light and dark.

## Variations

- **The whole hub:** switch from **This note** to **Whole hub**. The dialog lists the files that change.
- **From a terminal:** `paperboat hub history <hub> [path]` and `paperboat hub restore <hub> <version> [path]`.

## If it doesn't work

- **Nothing was restored:** the note has text that is not saved. Save it first.
- **No versions:** history needs Git on the computer. An example keeps none.

## See also

- [[concepts/history-and-sealing|History and sealing]]
