# Pictures of the guide

Each scene gives one pair of pictures in `docs/shots/`, light and dark. In a shell that sourced a test copy's `env.sh`:

```sh
shots/take.sh                      # every scene
shots/take.sh <name> [<name>...]   # some
```

Most scenes start the released Malachite on a scratch copy of their folder. The folder's `shots-setup.sh` fills it.
For the scenes with no folder, `take.sh` starts what they open and stops it again (`serve/serve.sh`): servers on the
ports 32041 to 32044, and for the shared hub the other people as headless browsers (`serve/actors.mjs`). The scenes
that sign in hold `SHARE-CODE` where the code goes; `take.sh` fills it into a copy that it throws away.

A scene with the line `# corners 14` at its head is a window cut at its border: `corners.sh` makes what lies outside
its rounded corners clear.

| Scene | Folder | Shown on (under `docs/`) |
| --- | --- | --- |
| `malachite-add-pictures-and-files-editor` | `tank/tank-lab` | guides/write/add-pictures-and-files.md |
| `malachite-add-properties-table` | `tank/tank-lab` | guides/write/add-properties.md |
| `malachite-arrange-the-window-focus` | `tank/tank-lab` | guides/organise/arrange-the-window.md |
| `malachite-create-a-note-templates` | `templates/tank-lab` | guides/write/create-a-note.md |
| `malachite-draw-a-diagram-canvas` | `diagram/tank-lab` | guides/write/draw-a-diagram.md |
| `malachite-edit-a-note-format` | `tank/tank-lab` | guides/write/edit-a-note.md |
| `malachite-edit-a-note-slash` | `tank/tank-lab` | guides/write/edit-a-note.md |
| `malachite-examples-my-hub` | `tank/my-hub` | tutorials/index.md |
| `malachite-examples-tank-lab` | `tank/tank-lab` | tutorials/index.md |
| `malachite-explore-links-graph` | `tank/tank-lab` | guides/see-results/explore-links.md |
| `malachite-explore-links-panel` | `tank/tank-lab` | guides/see-results/explore-links.md |
| `malachite-explore-links-tree` | `tank/tank-lab` | guides/see-results/explore-links.md |
| `malachite-export-a-note-file` | `tank/tank-lab` | guides/share/export-a-note.md |
| `malachite-getting-started-window` | `gs/tank-study` | getting-started.md |
| `malachite-interface-bar` | a server | reference/interface.md |
| `malachite-interface-files` | `mei/my-hub` | reference/interface.md |
| `malachite-interface-help` | `tank/tank-lab` | reference/interface.md |
| `malachite-interface-log` | a server | reference/interface.md |
| `malachite-interface-note` | `tank-mei/tank-lab` | reference/interface.md |
| `malachite-interface-settings` | `tank/tank-lab` | reference/interface.md |
| `malachite-lab-notebook-result` | `notebook/tank-lab` | index.md, tutorials/index.md, tutorials/lab-notebook.md |
| `malachite-lab-report-result` | `report/Drain study` | index.md, tutorials/index.md, tutorials/lab-report.md |
| `malachite-link-notes-menu` | `tank/tank-lab` | guides/write/link-notes.md |
| `malachite-link-notes-picker` | `tank/tank-lab` | guides/write/link-notes.md |
| `malachite-make-a-package-dialog` | `templates/tank-lab` | guides/organise/make-a-package.md |
| `malachite-make-a-table-bar` | `tank/tank-lab` | guides/write/make-a-table.md |
| `malachite-manage-files-menu` | `tank/tank-lab` | guides/organise/manage-files.md |
| `malachite-manage-files-rename` | `tank/tank-lab` | guides/organise/manage-files.md |
| `malachite-manage-files-trash` | `trash/tank-lab` | guides/organise/manage-files.md |
| `malachite-manage-hub-packages-notice` | `furuta/Furuta Lab` | guides/organise/manage-hub-packages.md |
| `malachite-manage-hub-packages-question` | `furuta-new/furuta-lab-copy` | guides/organise/manage-hub-packages.md |
| `malachite-manage-hub-packages-settings` | `furuta/Furuta Lab` | guides/organise/manage-hub-packages.md |
| `malachite-manage-hubs-start` | a server | guides/organise/manage-hubs.md |
| `malachite-open-an-example-banner` | `tank/tank-lab` | guides/organise/open-an-example.md |
| `malachite-organise-window` | `pedal/my-hub` | guides/organise/index.md |
| `malachite-overview-window` | `tank/tank-lab` | index.md |
| `malachite-publish-a-book-result` | a server | index.md, tutorials/index.md, tutorials/publish-a-book.md |
| `malachite-publish-on-a-website-embed` | a server | guides/share/publish-on-a-website.md |
| `malachite-read-a-hub-window` | a server | guides/share/read-a-hub.md |
| `malachite-reader-settings-example` | a server | reference/reader-settings.md |
| `malachite-restore-a-version-diff` | `versions/tank-lab` | guides/organise/restore-a-version.md |
| `malachite-run-a-script-card` | `mei/my-hub` | guides/run/run-a-script.md |
| `malachite-run-a-script-results` | `fill/tank-study` | guides/run/run-a-script.md |
| `malachite-run-cells-output` | `cells/tank-study` | guides/run/run-cells.md |
| `malachite-run-cells-runtimes` | `runtimes/tank-study` | guides/run/run-cells.md |
| `malachite-run-note` | `tank/tank-lab` | guides/run/index.md |
| `malachite-seal-a-note-sealed` | `tank-mei/tank-lab` | guides/organise/seal-a-note.md |
| `malachite-search-a-hub-palette` | `tank/tank-lab` | guides/see-results/search-a-hub.md |
| `malachite-see-results-note` | `tank/my-hub` | guides/see-results/index.md |
| `malachite-set-contents-order-card` | `book/Rig guide` | guides/organise/set-contents-order.md |
| `malachite-share-a-hub-sign-in` | a server | guides/share/share-a-hub.md |
| `malachite-share-note` | a server | guides/share/index.md |
| `malachite-show-a-3d-model-card` | `tank-study` | guides/write/show-a-3d-model.md |
| `malachite-show-a-results-file-measure` | `tank-study` | guides/see-results/show-a-results-file.md |
| `malachite-show-results-in-a-note-card` | `card/tank-study` | guides/see-results/show-results-in-a-note.md |
| `malachite-show-results-in-a-note-plot` | `plot/tank-study` | guides/see-results/show-results-in-a-note.md |
| `malachite-sync-with-a-cloud-folder-conflict` | `dropbox/Dropbox` | guides/share/sync-with-a-cloud-folder.md |
| `malachite-show-slides-export` | `slides/tank-lab` | guides/share/show-slides.md |
| `malachite-take-a-screenshot-editor` | `tank/tank-lab` | guides/share/take-a-screenshot.md |
| `malachite-use-views-board` | `tank/tank-lab` | guides/see-results/use-views.md |
| `malachite-use-views-timeline` | `tank/tank-lab` | guides/see-results/use-views.md |
| `malachite-work-in-a-shared-hub-people` | a server | guides/share/work-in-a-shared-hub.md |
| `malachite-write-an-algorithm-card` | `tank-study` | guides/write/write-an-algorithm.md |
| `malachite-write-an-algorithm-people` | a server | guides/write/write-an-algorithm.md |
| `malachite-write-equations-edit` | `tank/tank-lab` | guides/write/write-equations.md |
| `malachite-write-lists-and-to-dos-list` | `todo/my-hub` | guides/write/write-lists-and-to-dos.md |
| `malachite-write-note` | `tank/tank-lab` | guides/write/index.md |
