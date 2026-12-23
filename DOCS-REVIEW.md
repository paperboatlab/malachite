# Malachite 1.0.0 docs: review checklist

Branch `docs/1.0.0`, made from `origin/main` at d237c63 (0.15.1, still its head at the coverage pass). Remove this file before the merge.

Check run: `malachite hub site docs/ <folder> --check`: 0 errors. Warnings: only `pb:` links without `--guides`.
`npm run docs:export -- --check` passed on main's code; `docs/export/` is unchanged.
Help ids: 295 `help/<id>.html` pages before and after. All 44 interface ids now land on their own section of `reference/interface`.

## Look at these first

1. **CI will fail on the docs action job.** `scripts/docs-offline.ts` (run by `.github/workflows/ci.yml`) still expects the old pages. It is not docs, so I did not change it. It needs: `getting_started.html` -> `getting-started.html`; `help/malachite.panel.files.html` -> `reference/interface.html#files-panel`; the search test `cloud hubs` -> `hubs.html` needs a new query and page (for example `conflict copies` -> `guides/share/sync-with-a-cloud-folder.html`).
2. **Comments still name `docs/malachite-reader.md`:** `ARCHITECTURE.md` (two places), `.github/actions/hub-site/action.yml`, `.github/workflows/ci.yml`. It is now `reference/site-export` and `technical/docs-and-ci`.
3. **Coverage pass: where the old pages' facts are now.** Old pages are those at d237c63. Behaviour that a user sees is in `reference/` or under Variations on the task page.

| Old section | Its facts are now in | Left out as no longer true (changed by) |
| --- | --- | --- |
| getting_started: Start, Examples | `getting-started`, `reference/command-line` | |
| getting_started: The window, Search | `reference/interface`, `guides/see-results/search-a-hub` | The hub control's drop-down and the Connect to a hub dialog (#610, #619) |
| getting_started: Opening and saving, Switch app | `guides/write/edit-a-note`, `reference/interface`, `with-other-apps` | |
| getting_started: When Malachite stops | `troubleshooting`, `reference/interface#malachite-stopped` | The old single stopped window (#564) |
| getting_started: Settings, Help, Files panel | `reference/{settings,interface,editing}`, `guides/organise/manage-files` | Alt S for a screenshot: the command has no key (kit) |
| notes: Blocks and Edit source | `reference/{note-syntax,editing}`, `guides/write/edit-a-note` | `***` typed on an empty line making a separator: it starts bold italic (#590) |
| notes: Undo, the trash | `reference/{editing,interface}`, `guides/organise/{manage-files,use-the-trash}` | |
| notes: Links to unwritten files, templates | `guides/write/{link-notes,create-a-note}`, `reference/interface` | |
| notes: Links and embeds, link actions, flows | `guides/write/link-notes`, `reference/{embeds,note-syntax}` | A heading in a `[[link]]` going unchecked by the export (#381, #499) |
| notes: Diagrams | `guides/write/draw-a-diagram` | |
| notes: toctree, contents order, reference block | `guides/organise/set-contents-order`, `concepts/links-and-contents`, `reference/note-syntax` | |
| notes: Properties, sealing, links, versions | `reference/{note-syntax,formats,interface}`, `guides/organise/{seal-a-note,restore-a-version}` | |
| notes: Callouts, tabs, text size, margin | `reference/{note-syntax,interface,settings}`, `guides/write/edit-a-note` | |
| notes: Views, graph, log | `reference/{views,interface}`, `guides/see-results/*` | Views in `views/` (#479) and `.malachite/` (#603): now `.paperboat/views/` |
| cells | `guides/run/*`, `concepts/cells-and-sessions`, `reference/embeds` | Notes about Paperboat before 0.6.0 (#556) |
| history | `guides/organise/restore-a-version`, `concepts/history-and-sealing` | |
| hubs: settings, icons, reader, machine list | `reference/{hub-settings,reader-settings,formats}`, `guides/organise/manage-hubs` | The `.malachite` folder (#603) |
| hubs: shared by every app, cloud, packages | `concepts/hubs-and-files`, `guides/share/sync-with-a-cloud-folder`, `guides/organise/{manage-hub-packages,make-a-package}` | The "old Paperboat" package notice (#556) |
| malachite-reader: opening, contents, window | `guides/share/read-a-hub`, `concepts/the-reader`, `reference/reader-settings` | Only `##` and `###` having ids (#499) |
| malachite-reader: export, checkout, CI, guides, versions, website | `reference/site-export`, `guides/share/{export-a-site,publish-on-a-website,export-a-note}`, `technical/docs-and-ci` | |
| commands | `reference/{commands,shortcuts,command-line}` | |

Also left out, though not shown to be untrue:

- The paragraph on the toolkits' docs hub: it describes Simplicial's script, not Malachite.
- `paperboat package check` and `update`, `paperboat package doctor --fix`, and Shots' `shots run` reading a screenshot's scene file: other tools' commands, not checked here.
- "From 0.x" history, by the writing rules.

## 1. What changed, page by page

Moved and split (old -> new):

| Old | New |
| --- | --- |
| `getting_started.md` | `getting-started`, `reference/interface`, `reference/shortcuts`, `reference/settings`, `guides/see-results/search-a-hub`, `guides/organise/manage-files`, `guides/share/take-a-screenshot`, `troubleshooting` |
| `notes.md` | `guides/write/*`, `guides/organise/{manage-files,set-contents-order,use-the-trash,seal-a-note}`, `guides/see-results/*`, `reference/{note-syntax,embeds,views}` |
| `cells.md` | `guides/run/*`, `concepts/cells-and-sessions`, `reference/embeds` |
| `history.md` | `guides/organise/restore-a-version`, `concepts/history-and-sealing` |
| `hubs.md` | `guides/organise/{manage-hubs,manage-hub-packages,make-a-package}`, `guides/share/sync-with-a-cloud-folder`, `reference/{hub-settings,reader-settings,formats}` |
| `malachite-reader.md` | `guides/share/{read-a-hub,export-a-note,export-a-site,publish-on-a-website}`, `concepts/the-reader`, `reference/{site-export,reader-settings}`, `technical/docs-and-ci` |
| `commands.md` | `reference/{commands,shortcuts,command-line}` |
| `messages.md` | `reference/messages` |
| `index.md` | rewritten |

New: `reference/editing` (keys, lists, to-dos, paste, undo), `tutorials/*`, `concepts/*`, `guides/*/index`, `guides/share/{share-a-hub,work-in-a-shared-hub}`, `reference/index`, `with-other-apps`, `troubleshooting`, `release-notes`, `technical/{index,architecture}`.

Removed as content: every "From 0.x" note and "Not written yet" box; the old `malachite.toml` migration; the CI toolkits-docs paragraph (it describes Simplicial's script); the old screenshot link to `/dev/`.

## 2. Pages to check by hand

Home and tutorials
- [ ] `index`: the category list. The hub now starts at `getting-started`, whose contents list ends the page (`.paperboat/reader.toml` `start`).
- [ ] `getting-started`: walk it on a fresh hub; New hub folder `~/Documents/paperboat` (`client/SettingsDialog.tsx`, `server/hub.ts`); clicking an unwritten link creates it at once (`client/blockLinks.ts` `followLink`).
- [ ] `tutorials/lab-report`: run the Python cell; the CSV plot (`shared/reader/content.ts`).
- [ ] `tutorials/publish-a-book`: typing a `toctree` block in Blocks (`client/editor/toctreeBlock.ts`).

Write
- [ ] `create-a-note`: front matter of a new note, template rules (`server/hub.ts`, `server/templates.ts`).
- [ ] `edit-a-note`: slash groups and format bar (`client/editor/BlockEditor.tsx`, `rules.ts`), autosave and the changed-on-disk dialog (`client/useDraft.ts`, `ClashDialog.tsx`).
- [ ] `link-notes`: the link menu and rename rewrite (`client/blockLinks.ts`, `server/noteIndex.ts`).
- [ ] `add-properties`: the offered keys (`client/Note.tsx` `PropsEditor`).
- [ ] `make-a-table`: the bar's labels (`client/SourceTableBar.tsx`).
- [ ] `add-pictures-and-files`: pasted file names (`client/noteEditing.tsx` `uploadBeside`).
- [ ] `draw-a-diagram`: tools and the 5000-shape limit (`client/Diagram.tsx`, `shared/diagram.ts`).

Run
- [ ] `run-cells`: Stop after 3 s (`server/sessions.ts`); containers on a Mac (from paperboat#580, not from Malachite's code).
- [ ] `run-a-script`: the card's states and 1 MB limit (`shared/reader/embeds.ts`).
- [ ] `add-packages`: `paperboat addon add julia-package` (taken from the old page; the CLI is Paperboat's).

See results
- [ ] `show-results-in-a-note`, `search-a-hub`: scopes and tag results (`client/windowCommands.tsx`).
- [ ] `use-views`: labels and card moves (`client/ViewsPage.tsx`, `ViewFilters.tsx`, `viewFiles.ts`).
- [ ] `explore-links`: Links panel sections (`client/LinksPanel.tsx`, `Side.tsx`).

Organise
- [ ] `manage-hubs`: the bar's hub icon and the Hubs window (`client/TopBar.tsx`), labels in Settings › Hub (kit `HubSettings`).
- [ ] `manage-files`: file menu (`client/fileMenu.ts`), All files (`client/filesShown.ts`).
- [ ] `set-contents-order`: the row marks (`client/treeOrder.ts`, `tocFixes.ts`).
- [ ] `use-the-trash`: `keep` applies to trash (`server/hub.ts` `KEEP_MS`).
- [ ] `restore-a-version`, `seal-a-note`: dialog words (`client/Side.tsx`, `server/hub.ts`).
- [ ] `manage-hub-packages`, `make-a-package`: trust rules (`server/hubPackages.ts`, `trust.ts`, `make.ts`).

Share
- [ ] `export-a-note`: 25 MB limit (`server/noteHtml.ts`).
- [ ] `read-a-hub`, `export-a-site`, `publish-on-a-website`: (`client/reader/`, `server/site.ts`).
- [ ] `share-a-hub`: options and what guests can do (`server/share.ts` `SHARE_HELP`, `server/shareRoutes.ts`, `client/guest.ts`); 7-day sign-in (`server/sharePeople.ts`). `paperboat share` is from Paperboat's guide.
- [ ] `work-in-a-shared-hub`: people menu and the offline banner (`client/People.tsx`, `useLive.ts`).
- [ ] `sync-with-a-cloud-folder`: conflict copy patterns (`server/knownHubs.ts`).
- [ ] `take-a-screenshot`: Save into `screenshots/` (`client/screenshot.ts`). The commands have no key in the kit; the old page said Alt S.

Concepts
- [ ] `hubs-and-files`, `links-and-contents`, `cells-and-sessions`, `history-and-sealing` (idle 120 s, `server/history.ts`), `live-editing` (8 MB, `server/live.ts`), `the-reader`.

Reference and the rest
- [ ] `interface`: one section per help id (`client/help.ts`).
- [ ] `shortcuts`: the hand-written tables (editor, Files, diagram, reader) against `client/editor/`, `fileMenu.ts`, `Diagram.tsx`.
- [ ] `settings`, `commands`, `messages`: generated blocks render.
- [ ] `editing`: each row of the to-do table (`client/editor/rules.ts`), paste (`shared/noteDocument.ts` `pastedMarkdown`), undo of 20 files (kit `DocStates`).
- [ ] `note-syntax`: every row (`shared/reader/render.ts`, `callouts.ts`, `client/editor/rules.ts`).
- [ ] `embeds`: (`shared/reader/embeds.ts`).
- [ ] `views`: TOML keys and defaults (`client/viewFiles.ts`).
- [ ] `hub-settings`, `reader-settings`: (`server/hub.ts`, `server/readerConf.ts`).
- [ ] `site-export`: options and checks (`server/cli.ts`, `server/siteCheck.ts`, `client/reader/element.ts`).
- [ ] `command-line`: (`server/main.ts`, `server/cli.ts`).
- [ ] `formats`: hidden and minor files (`server/hub.ts`, `shared/starters.ts`).
- [ ] `with-other-apps`, `troubleshooting`, `release-notes`, `technical/architecture`, `technical/docs-and-ci`.

## 3. Not confirmed, and questions

- Kit behaviour taken from the old pages, not re-read in the kit: the rail moving to the bottom under 860 px, the **Menu** key and F10.
- Containers on a Mac (Podman, Docker, Colima tested; Docker Desktop not) come from paperboat#580.
- `technical/docs-and-ci` shows `hub-site@v1.0.0`: the tag does not exist until the release.
- The spec asks `with-other-apps` for "Cell integration when files are linked". I read it as: a cell reads the other apps' files by path. Is something else meant?
- There is no query language; "queries" is covered as view filters and search (`reference/views`).
- Are the tutorials enough? Both use only a hub you make yourself, no example package.

## 4. Screenshot placeholders

| Name | Page | Shows |
| --- | --- | --- |
| `malachite-getting-started-start` | `getting-started` | the Start page with a few recent hubs. |
| `malachite-getting-started-window` | `getting-started` | the Notes page with a note open, Files at the left and Links at the right. |
| `malachite-getting-started-first-note` | `getting-started` | the finished note: title, properties, heading, to-do, link and a cell with its output. |
| `malachite-make-a-package-dialog` | `guides/organise/make-a-package` | the Make a package dialog with two notes ticked. |
| `malachite-manage-files-menu` | `guides/organise/manage-files` | the Files panel with a file's menu open. |
| `malachite-manage-hub-packages-notice` | `guides/organise/manage-hub-packages` | the packages notice and the question a hub asks. |
| `malachite-restore-a-version-diff` | `guides/organise/restore-a-version` | the restore dialog with a difference. |
| `malachite-set-contents-order-card` | `guides/organise/set-contents-order` | a Contents card in a note and the same order in Files. |
| `malachite-run-cells-output` | `guides/run/run-cells` | a note with a Julia cell that drew a plot and a Python cell with an error. |
| `malachite-explore-links-graph` | `guides/see-results/explore-links` | the Graph page. |
| `malachite-search-a-hub-palette` | `guides/see-results/search-a-hub` | the search palette with note, tag and command results. |
| `malachite-show-results-in-a-note-embeds` | `guides/see-results/show-results-in-a-note` | one note with a CSV plot, a run card and a flow drawing. |
| `malachite-use-views-board` | `guides/see-results/use-views` | the Views page as a board. |
| `malachite-read-a-hub-window` | `guides/share/read-a-hub` | Malachite reader on a chapter's page. |
| `malachite-work-in-a-shared-hub-people` | `guides/share/work-in-a-shared-hub` | a note two people edit, with the people menu open. |
| `malachite-add-properties-table` | `guides/write/add-properties` | the properties of a note with status, tags and due. |
| `malachite-create-a-note-templates` | `guides/write/create-a-note` | the *New note from a template* dialog with templates from two packages. |
| `malachite-draw-a-diagram-canvas` | `guides/write/draw-a-diagram` | the diagram canvas open in a note. |
| `malachite-edit-a-note-slash` | `guides/write/edit-a-note` | a note with the `/` menu open. |
| `malachite-lab-report-note` | `tutorials/lab-report` | the finished *Drain test* note with the cell, the plot and the callout. |
| `malachite-publish-a-book-reader` | `tutorials/publish-a-book` | Malachite reader on `stations/wiring`, contents open. |

## 5. App bugs, reader problems, links, features not on main

Possible app bugs
- **The app's docs link does not open the start page.** Help opens `.../docs/malachite/<version>/`, which is `index.html`. `server/site.ts` always writes `index.md` there, whatever `start` says. The reader window, the contents and `/docs/malachite/` on the website do open Getting started. All products with an `index.md` and another `start` have this.
- The Seal dialog says a sealed note "only takes annotations". There is no annotation feature.
- Footnotes are not supported: `[^1]` with `[^1]: note` is drawn as a link to `note`.
- An HTML comment shows as text in the reader and an exported site (only the table-widths comment is hidden).
- Settings › Hub › Keep versions says "Every save is a version". Versions are made after two idle minutes and on a few events, versions are never removed, and the setting only limits the trash. The label and `keep` read as if they pruned history.
- The `reference` block's line about shared entries links `user/shortcuts`, `user/commands`, `user/settings` and `user/messages-launcher` in the Paperboat guide (`shared/reader/reference.ts`). Paperboat's `docs/1.0.0` uses `reference/...`, and has no `user/messages-launcher` now.
- Open issues that touch what the docs say: #614 (the graph and Create all missing resolve links differently from Backlinks), #561 (a rename while someone else types makes two notes), #575 (a plain-text conflict can duplicate a line; it is in `troubleshooting`), #578 (a diagram made by another person may need a refresh), #537 (input-method text after New note can be lost).

Reader
- #454: `reader.toml`'s icon may 404 when the hub is a folder inside a repository, as this one is.

Links into other guides
- Checked with all five guides' `docs/1.0.0` exported together and `--guides` given: every `pb:` link written in a page, with its heading, resolves. The shared line that a `reference` block draws still links old Paperboat pages (below).

Not on main, so not documented
- PR #617: Tank Lab moves into Malachite's `examples/` (draft).
- PR #615: `app.toml` and the release archive for the package index (draft).
- PR #627: Malachite 0.15.2, two fixes for notes several people edit at once. No docs change needed.
- Milestone 1.0.0 issues with nothing on main to document: #330 (`.pbr` embed), #326 (F1 in a docs panel), #171, #172, #173 (cloud sync, iOS, cloud-hub live editing).

## Cross-check of the five guides

Changed:

- `concepts/history-and-sealing`: a version is also made when Malachite closes the hub (`server/main.ts`, `close`).

**App bug (Malachite's reader, `shared/reader/reference.ts`), affects the four app guides:** the line a `reference` block writes about shared entries links `user/shortcuts`, `user/commands`, `user/settings` and `user/messages-launcher` in the Paperboat guide. At 1.0.0 those pages are `reference/...`, so 16 links (four in each app guide) lead nowhere on the site. The export's `--check` does not report them. No docs change can fix it without stand-in pages at the old addresses.

To check by hand:

- [ ] `concepts/history-and-sealing`: close a hub right after an edit and see the version.

## Picking up a new package, checked in code

`main` is still d237c63. A new Julia or Python package needs no restart in a running session; an update or a removal does. `guides/run/add-packages` and `troubleshooting` say so. Why: the julia runtime's load path has `@paperboat`, and the python runtime adds the user's site-packages before every cell, the first package included (paperboat `runtimes/`; both were run). The Launcher's Runtimes page says to restart, which is listed as a bug in Paperboat's review file.

To check by hand:

- [ ] `guides/run/add-packages`: with a Python session open, add a first Python package and import it.
