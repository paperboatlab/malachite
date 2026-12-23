# Cells and sessions

## What it is

A cell is a code block whose language is `julia`, `jl`, `python` or `py`. It runs in the hub's session for that language. Malachite itself runs no code: it asks Paperboat's runtime daemon for a session.

## Why it works this way

One session per language lets notes build on each other, as a script would. Running in a runtime keeps the app small and the code apart from it.

## What it means in practice

- Cells of one language run one after another. A variable set in one note is there in the next.
- A cell runs in its note's folder, and a run card in its file's folder, so relative paths are theirs.
- The files a cell writes are yours, in your hub. A cell can't write `.paperboat/`. An example takes no writes at all.
- Outputs are kept in `.paperboat/out/`, or in Paperboat's cache for an example, so they survive a restart.
- With containers, the hub is mounted and `.paperboat/` is read-only inside. Without a container engine, the runtime is your own process and nothing guards `.paperboat/`.
- On a Mac, runtimes use Podman or Docker.

## See also

- [[guides/run/run-cells|Run cells]]
- [[with-other-apps|With other apps]]
