# Hubs and files

## What it is

A hub is a folder that has `.paperboat/hub.toml`. Your notes, models, flows, scripts, data and results are plain files in it, in any layout you like. Every Paperboat app opens the same hub. Malachite works in one hub at a time, and only in hubs.

## Why it works this way

Plain files can be read by any tool, copied, synced and versioned. What Paperboat needs for itself is in `.paperboat/`: the settings, the history, the trash, the log, the outputs of cells and the views.

## What it means in practice

- You can edit a note with another editor. Malachite notices and draws it again.
- Delete `.paperboat/out/` and `.paperboat/trash/` when no Malachite has the hub open; keep `hub.toml`, `reader.toml` and `history/`.
- The index of titles, links and tags is built from the files. Nothing lives only in Malachite.
- Files shows your own files by default. Settings files, environments and build folders are there too, under **All files**.
- An example hub is read-only. You change a copy.

What is the same in every app is in the [Paperboat guide](pb:paperboat/concepts/hubs).

## See also

- [[reference/formats|Formats]]
- [[guides/organise/manage-hubs|Make, open and move hubs]]
