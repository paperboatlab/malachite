# Sync with a cloud folder

Use this to keep a hub in Dropbox, OneDrive, Google Drive or iCloud Drive. Paperboat syncs nothing itself: the provider's app does.

> [!note] Picture: malachite-sync-with-a-cloud-folder-conflict
> **Shows:** a conflict copy, marked in **Files**.
> **State:** a copy of the example Tank Lab with a file `pump-check (Mei's conflicted copy 2026-12-01).md` beside `pump-check.md`, the gains `kp 55, ki 3` in it; the folder open in **Files**.
> **Crop:** the **Files** panel.
> **Alt:** A tree of files in which one copy of a note is marked as a conflict.
> **Caption:** Malachite marks the copy that the sync app left.

1. Put the hub's folder inside the synced folder, or move it there with **Move…** in {menu}`Settings > Hub`.
2. Open the hub on each computer.

Each computer keeps its own version history file, and the histories travel with the hub.

## Conflict copies

When two computers change the same file, the sync app leaves a conflict copy. Malachite recognises copies named *(… conflicted copy …)*, *.sync-conflict-…* and *.conflictN*. It marks them *conflict* in Files and says so when the hub opens. `paperboat hub list` counts them and names the provider from the folder's path.

1. Open both files.
2. Keep what you want in one.
3. Move the other to the trash.

## If it doesn't work

- **A copy is not marked:** other apps name their copies differently. Compare the files yourself.

## See also

- [[guides/organise/manage-hubs|Make, open and move hubs]]
- [[guides/organise/restore-a-version|Restore a version]]
