# Links and contents

## What it is

A link is `[[name]]`, `![[name]]` for an embed, or a Markdown link with a path. The index reads them all. A hub's contents are its `toctree` blocks, starting at the start note.

## Why it works this way

A plain name is short to type and stays right when a file moves, because a rename in Malachite rewrites the links. A path says exactly which file when two share a name. An ordinary code block for contents reads well in any Markdown viewer.

## What it means in practice

- `[[name]]` finds a file by its name or path; when several match, the nearest to the linking note wins. A Markdown path is read from the note's folder.
- Links in code, in inline code and in HTML comments are not links.
- A link to a file that does not exist shows as *not written yet*, and can create it.
- Backlinks and the Links panel come from the same index, so a Markdown link counts as much as a wikilink.
- A `toctree` line is a link too: it shows in backlinks and in the graph.
- The contents have the start note first, then the lines of each index in order. A note in two places counts once. Notes in no toctree are **Other pages**.

## See also

- [[guides/write/link-notes|Link notes]]
- [[guides/organise/set-contents-order|Set the contents order]]
