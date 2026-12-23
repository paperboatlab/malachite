# Architecture

Malachite is two programs in one repository. The server (`server/`) is Node with TypeScript and works in one hub at a time. The page (`client/`) is React, built into `dist/`, and talks only to its own server over HTTP and Server-Sent Events on `127.0.0.1`. `shared/` holds code both use, including the one renderer of a note.

```mermaid
flowchart LR
  P[page] -- "HTTP + SSE" --> S[server]
  S --> H[(hub folder)]
  S --> G[history: Git outside the hub]
  S -- leases --> D[paperboatd]
  D --> R[Julia or Python session]
  S -- protocol --> R
```

## Rules the code keeps

- The files are the record. The index and most of `.paperboat/` can be deleted.
- There is no Git folder inside a hub.
- The log is only appended to.
- Sealed is final.
- Every path from the page is checked to lie in the hub.
- Malachite runs no code itself.
- The server listens on `127.0.0.1`; `--share` is the one exception.
- A note's text is not trusted as HTML.

The map of modules is in `ARCHITECTURE.md` at the repository root.

## See also

- [[technical/docs-and-ci|Docs and CI]]
