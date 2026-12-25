# Pictures of the guide

Each scene gives one pair of pictures in `docs/shots/`, light and dark. In a shell that sourced a test copy's `env.sh`:

```sh
shots/take.sh                      # every scene
shots/take.sh <name> [<name>...]   # some
```

Most scenes start the released Malachite on a scratch copy of their folder. The folder's `shots-setup.sh` fills it.
The scenes with no folder open a server that must run already, so without one they fail; `take.sh` names them at the end.

| Scene | Folder | Shown on (under `docs/`) |
| --- | --- | --- |
| `malachite-add-pictures-and-files-editor` | `tank/tank-lab` | guides/write/add-pictures-and-files.md |
| `malachite-add-properties-table` | `tank/tank-lab` | guides/write/add-properties.md |
| `malachite-arrange-the-window-focus` | `tank/tank-lab` | guides/organise/arrange-the-window.md |
| `malachite-create-a-note-templates` | `templates/tank-lab` | guides/write/create-a-note.md |
| `malachite-draw-a-diagram-canvas` | `tank/tank-lab` | guides/write/draw-a-diagram.md |
| `malachite-edit-a-note-format` | `tank/tank-lab` | guides/write/edit-a-note.md |
| `malachite-edit-a-note-slash` | `tank/tank-lab` | guides/write/edit-a-note.md |
| `malachite-examples-my-hub` | `tank/my-hub` | tutorials/index.md |
| `malachite-examples-tank-lab` | `tank/tank-lab` | tutorials/index.md |
| `malachite-explore-links-graph` | `tank/tank-lab` | guides/see-results/explore-links.md |
| `malachite-explore-links-panel` | `tank/tank-lab` | guides/see-results/explore-links.md |
| `malachite-explore-links-tree` | `tank/tank-lab` | guides/see-results/explore-links.md |
| `malachite-export-a-note-file` | `tank/tank-lab` | guides/share/export-a-note.md |
| `malachite-getting-started-window` | `gs/tank-study` | getting-started.md |
| `malachite-interface-bar` | a server, see below | reference/interface.md |
| `malachite-interface-files` | `mei/my-hub` | reference/interface.md |
| `malachite-interface-log` | a server, see below | reference/interface.md |
| `malachite-interface-note` | `tank-mei/tank-lab` | reference/interface.md |
| `malachite-interface-settings` | `tank/tank-lab` | reference/interface.md |
| `malachite-lab-notebook-result` | `notebook/tank-lab` | index.md, tutorials/index.md, tutorials/lab-notebook.md |
| `malachite-lab-report-result` | `report/Drain study` | index.md, tutorials/index.md, tutorials/lab-report.md |
| `malachite-link-notes-menu` | `tank/tank-lab` | guides/write/link-notes.md |
| `malachite-link-notes-picker` | `tank/tank-lab` | guides/write/link-notes.md |
| `malachite-make-a-package-dialog` | `templates/tank-lab` | guides/organise/make-a-package.md |
| `malachite-make-a-table-bar` | `tank/tank-lab` | guides/write/make-a-table.md |
| `malachite-manage-files-menu` | `tank/tank-lab` | guides/organise/manage-files.md |
| `malachite-manage-files-trash` | `trash/tank-lab` | guides/organise/manage-files.md |
| `malachite-manage-hub-packages-notice` | `furuta/Furuta Lab` | guides/organise/manage-hub-packages.md |
| `malachite-manage-hub-packages-question` | `furuta-new/furuta-lab-copy` | guides/organise/manage-hub-packages.md |
| `malachite-manage-hub-packages-settings` | `furuta/Furuta Lab` | guides/organise/manage-hub-packages.md |
| `malachite-manage-hubs-start` | a server, see below | guides/organise/manage-hubs.md |
| `malachite-open-an-example-banner` | `tank/tank-lab` | guides/organise/open-an-example.md |
| `malachite-organise-window` | `pedal/my-hub` | guides/organise/index.md |
| `malachite-overview-window` | `tank/tank-lab` | index.md |
| `malachite-publish-a-book-result` | a server, see below | index.md, tutorials/index.md, tutorials/publish-a-book.md |
| `malachite-publish-on-a-website-embed` | a server, see below | guides/share/publish-on-a-website.md |
| `malachite-read-a-hub-window` | a server, see below | guides/share/read-a-hub.md |
| `malachite-reader-settings-example` | a server, see below | reference/reader-settings.md |
| `malachite-restore-a-version-diff` | `versions/tank-lab` | guides/organise/restore-a-version.md |
| `malachite-run-a-script-card` | `mei/my-hub` | guides/run/run-a-script.md |
| `malachite-run-cells-output` | `cells/tank-study` | guides/run/run-cells.md |
| `malachite-run-cells-runtimes` | `runtimes/tank-study` | guides/run/run-cells.md |
| `malachite-run-note` | `tank/tank-lab` | guides/run/index.md |
| `malachite-seal-a-note-sealed` | `tank-mei/tank-lab` | guides/organise/seal-a-note.md |
| `malachite-search-a-hub-palette` | `tank/tank-lab` | guides/see-results/search-a-hub.md |
| `malachite-see-results-note` | `tank/my-hub` | guides/see-results/index.md |
| `malachite-set-contents-order-card` | `book/Rig guide` | guides/organise/set-contents-order.md |
| `malachite-share-a-hub-sign-in` | a server, see below | guides/share/share-a-hub.md |
| `malachite-share-note` | a server, see below | guides/share/index.md |
| `malachite-show-results-in-a-note-card` | `card/tank-study` | guides/see-results/show-results-in-a-note.md |
| `malachite-show-results-in-a-note-plot` | `plot/tank-study` | guides/see-results/show-results-in-a-note.md |
| `malachite-sync-with-a-cloud-folder-conflict` | `dropbox/Dropbox` | guides/share/sync-with-a-cloud-folder.md |
| `malachite-take-a-screenshot-editor` | `tank/tank-lab` | guides/share/take-a-screenshot.md |
| `malachite-use-views-board` | `tank/tank-lab` | guides/see-results/use-views.md |
| `malachite-use-views-timeline` | `tank/tank-lab` | guides/see-results/use-views.md |
| `malachite-work-in-a-shared-hub-people` | a server, see below | guides/share/work-in-a-shared-hub.md |
| `malachite-write-equations-edit` | `tank/tank-lab` | guides/write/write-equations.md |
| `malachite-write-lists-and-to-dos-list` | `todo/my-hub` | guides/write/write-lists-and-to-dos.md |
| `malachite-write-note` | `tank/tank-lab` | guides/write/index.md |

## Scenes that need a server

"Copy a folder" below means: copy it to `$HOME`, run its `shots-setup.sh` inside and delete the script from the copy.
Stop each server after its pictures.

- `publish-a-book-result`, `read-a-hub-window`: copy `book/Rig guide`, then `malachite "$HOME/Rig guide" --port 32042`.
- `publish-on-a-website-embed`: export that book as a website to `$HOME/site/guide`, save the `html` page of
  `docs/guides/share/publish-on-a-website.md` as `$HOME/site/index.html`, then
  `python3 -m http.server 32044 --bind 127.0.0.1 --directory "$HOME/site"`.
- `reader-settings-example`: copy `book/Rig guide` to `$HOME/reader-example/`, give it another hub id, add
  `pictures/rig.svg` (from `docs/examples/`), `drafts/ideas.md`, `drafts/values.csv` and the `.paperboat/reader.toml`
  shown in `docs/reference/reader-settings.md` (with the one link *Book the rig*, icon `calendar`), then
  `malachite "$HOME/reader-example/Rig guide" --port 32043`.
- `manage-hubs-start`: make the hubs `Furuta Lab`, `tank-study` and `my-hub` with `paperboat hub new`, write a note at
  `$HOME/Documents/notes/meeting.md`, have the four in `$PAPERBOAT_HOME/recent.json` with times before the scene's
  date, then `malachite --port 32042`.

### The shared hub

`share-a-hub-sign-in`, `share-note`, `work-in-a-shared-hub-people`, `interface-bar` and `interface-log` use a copy of the
example Tank Lab (`tank/tank-lab/shots-setup.sh`):

```sh
malachite "$HOME/share/tank-lab" --share 127.0.0.2:32041 --share-cells --port 32042
```

The scenes that sign in hold `SHARE-CODE` where the code goes. Put the code of the terminal there for the capture, and
never commit it. The other people are further browsers (headless will do) signed in at `http://127.0.0.2:32041/`,
kept open during the capture:

- `share-note`: *Mei* with *Pump check* open, `60 %` selected, the pointer after the end of the line.
- `work-in-a-shared-hub-people`: Mei as above, and *Lea* with *Tank level* open.
- `interface-bar`: Mei; a note `settling-time.md` with a Python cell that sleeps, which the scene runs.
- `interface-log`: Mei makes a note *Valve test*, renames its file to `valve-check.md` and sets its status to *done*;
  then, at `http://127.0.0.1:32042/`, a cell is run in *Pump check* (add a short one to the copy first) and the note
  is sealed. Take the scene right after.
