# The reader

## What it is

Malachite reader shows a hub as a book: the notes in the order of its contents, with a sidebar, previous and next, and search. It edits nothing and runs no cell. It is installed with Malachite.

## Why it works this way

The same reader draws the window in Malachite, an exported site and an embed, so a hub reads the same everywhere. A cell shows its code and its saved output, so a reader needs no runtime.

## What it means in practice

- The contents come from the hub's `toctree` blocks. See [[concepts/links-and-contents|Links and contents]].
- A hub says how it reads in `.paperboat/reader.toml`: title, icon, start note, margin and what to leave out.
- Apps open their documentation in the reader at the place about the panel you are in.

## See also

- [[guides/share/read-a-hub|Read a hub as a book]]
- [[reference/reader-settings|Reader settings]]
