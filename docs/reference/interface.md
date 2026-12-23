---
help: ["malachite.page.start#start-page", "malachite.panel.rail#rail", "malachite.panel.example-banner#example-banner", "malachite.panel.hub-needs#packages-notice", "malachite.page.notes#notes-page", "malachite.panel.files#files-panel", "malachite.panel.trash#trash-panel", "malachite.panel.note#note", "malachite.panel.links#links-panel", "malachite.page.views#views-page", "malachite.page.graph#graph-page", "malachite.page.log#activity-log-page", "malachite.page.reader#malachite-reader-window", "malachite.dialog.search#search", "malachite.dialog.settings#settings", "malachite.dialog.about#about-malachite", "malachite.dialog.new-hub#new-hub", "malachite.dialog.not-a-hub#not-a-hub", "malachite.dialog.server-gone#malachite-stopped", "malachite.dialog.typed-path#type-a-path", "malachite.dialog.open-from-hub#open-from-the-hub", "malachite.dialog.save-to-hub#save-as-in-the-hub", "malachite.dialog.unsaved#save-changes", "malachite.dialog.changed-on-disk#a-file-changed-on-disk", "malachite.dialog.new-file#new-file", "malachite.dialog.new-folder#new-folder", "malachite.dialog.template-picker#new-note-from-a-template", "malachite.dialog.template-name#name-the-note-from-a-template", "malachite.dialog.rename#rename", "malachite.dialog.move-folder#move-a-large-folder", "malachite.dialog.toc-line#change-the-line-too", "malachite.dialog.rename-from-toc#rename-the-note-too", "malachite.dialog.seal#seal-a-note", "malachite.dialog.property-value#a-property-s-value", "malachite.dialog.restore-version#restore-a-version", "malachite.dialog.empty-trash#empty-the-trash", "malachite.dialog.view-name#name-a-view", "malachite.dialog.rename-hub#rename-the-hub", "malachite.dialog.remove-hub#remove-a-hub-from-your-list", "malachite.dialog.hub-question#a-hub-s-packages-question", "malachite.dialog.make-package#make-a-package", "malachite.dialog.choose-folder#choose-a-folder", "malachite.dialog.example-offer#open-an-example-of-a-package-you-don-t-have", "malachite.dialog.app-switcher#switch-app"]
---

# Interface

Every part of the window, its pages and dialogs. {kbd}`F1` on a panel or dialog opens its section here.

## Bar

The bar at the top holds the menus **File**, **Edit**, **View**, **Note** and **Help**, the hub you work in (its icon opens the hubs; its name shows Files), **New note**, the people in a shared hub, the runtimes, notifications and the panels key. When the bar is narrow, the menus become one **Menu** key ({kbd}`F10`).

> [!note] Picture: malachite-interface-bar
> **Shows:** the bar at the top of the window in a shared hub.
> **State:** a copy of the example Tank Lab opened with `--share`, a second browser signed in as *Mei*; a cell running, so that the runtimes key shows it.
> **Labels:** 1 the menus, 2 the hub's key, 3 the hub's name, 4 **New note** and its arrow, 5 the people, 6 the runtimes, 7 notifications, 8 the panels key.
> **Crop:** the bar; in two rows if it gets too wide to read: its left end and its right end.
> **Alt:** The bar with the menus and the hub at the left, and New note, people, runtimes, notifications and panels at the right.
> **Caption:** The bar of a shared hub.

## Start page

The page while no hub is open. **Open a hub…**, **New hub…**, **Open folder…**, **Open file…**, and the folders, hubs and notes opened last. {kbd}`Ctrl K` runs commands and opens examples here too. See [[guides/organise/manage-hubs|Make, open and move hubs]].

## Rail

The strip at the window's left edge.

| Item | Keys | Opens |
| --- | --- | --- |
| **Notes** | {kbd}`Alt 1` | Files, the note and Links |
| **Views** | {kbd}`Alt 2` | Notes by property |
| **Graph** | {kbd}`Alt 3` | The graph of the hub |
| **Log** | {kbd}`Alt 4` | The activity log |
| **Search** | {kbd}`Ctrl K` | The search palette |
| **Settings** | {kbd}`Ctrl ,` | Settings |
| **Help** | | About Malachite |

In a window narrower than 860 px the rail moves to the bottom. The note keeps at least 360 px.

## Example banner

A line at the top of an example hub. It says the hub is an example and offers **copy it** to make a hub of your own that you can change. An example takes no typing, saves nothing and keeps no versions.

## Packages notice

A line at the top of a hub that asks for packages that are not met. One row per package, with **Install**, and **Install all**. **×** hides it until the hub opens again. See [[guides/organise/manage-hub-packages|Manage a hub's packages]].

## Notes page

The main page: the Files panel, the tabs with the note in the middle, and the Links panel. {kbd}`Ctrl B` and {kbd}`Ctrl Alt B` hide or show the side panels. {kbd}`Ctrl Shift F` is focus mode: both fold, and the same key opens them as they were. Drag a panel's inner edge to size it. In a narrow window they fold to slim bars and lie over the note when opened; {kbd}`Esc` or a click on the note folds them again.

**Tabs.** A file you only look at opens in a preview tab, in italics; the next one takes its place. It becomes a kept tab when you type in it, run it, double-click it, pin it or choose **Keep open**. A preview comes from a click or {kbd}`Enter` in Files, a search pick, a followed link, a backlink, a graph node or a Views row. A new note, a file opened with **Open…** and a renamed preview are kept. The preview is remembered per hub across a reload. Up to 12 tabs are kept; past that the leftmost that is not pinned or shown closes. {menu}`Settings > Editor > Preview tabs` turns previews off. A tab's menu has **Close**, **Close others**, **Close to the right**, **Close saved**, **Close all**, **Pin** and **Reveal in Files**, then the file's menu.

## Files panel

The hub's files as a tree. The head has **New note**, **New folder**, the trash and a ⋯ menu.

> [!note] Picture: malachite-interface-files
> **Shows:** the **Files** panel with the menu of its head open.
> **State:** a copy of the example My Hub; the folders `balcony` and `pedal` open; the ⋯ menu open with **Order** opened out.
> **Labels:** 1 the number of files, 2 **New note**, 3 **New folder**, 4 the menu, 5 the key that hides the panel.
> **Crop:** the panel and the menu.
> **Alt:** A tree of files, and a menu with Collapse all, All files, Order and Trash.
> **Caption:** The files of a hub, and the menu of the panel.

The tree opens with the top level and the open note's folders, and remembers per hub which folders you opened. The open note is shown in it. A chain of folders with one child each is one row, such as `notes/2026`. A long name is cut in the middle and keeps its extension; the tooltip has the full path.

{kbd}`Left` and {kbd}`Backspace` go up to the folder above. Only {kbd}`Del` moves to the trash, and on a Mac also {kbd}`⌘ Backspace`. Undo in Files keeps the last 50 steps. A step is dropped when its file is gone, and it stays when something is now in the way.

| Menu item | Meaning |
| --- | --- |
| **All files** | Show settings, environment and generated files too, with `hub.toml` read-only. Off: your own files only, and one you have open stays, marked *hidden* |
| **Contents order**, **By name** | The order of the tree |
| **Collapse all** | Close every folder |

| File's menu | Keys |
| --- | --- |
| **Open**, **Open to the side** | {kbd}`Enter`, {kbd}`Ctrl Enter` |
| **New file here…**, **New folder here** | |
| **Seal…**, **Open in browser**, **Make a package from these…** | |
| **Rename…** | {kbd}`F2` |
| **Set icon…**, **Reset icon** (folders) | |
| **Rewrite links to this note** or **file** | |
| **Copy link**, **Copy path**, **Reveal in file manager** | |
| **Show in graph**, **Backlinks** | |
| **Move to trash** | {kbd}`Del` |

A file of another app has **Open in** that app. See [[guides/organise/manage-files|Manage files]].

## Trash panel

The hub's trash, newest first, with where each file was, when and who. **Restore**, **Delete forever**, **Empty trash**. See [[guides/organise/manage-files|Use the trash]].

## Note

The note, in Blocks or as Markdown source. The head has the path and the seal key; the path says *sealed*, or that the note is not saved. Properties sit above the text. The foot has Back and Forward, the file's information (words and cells, or lines of code), **Back to the note** in source, and the text size. **Back** and **Forward** follow up to 100 visits and start afresh when you switch hubs.

> [!note] Picture: malachite-interface-note
> **Shows:** a note with its tab, its head, its properties and its foot opened.
> **State:** a copy of the example Tank Lab; *Pump check* open and kept, *Step response at 5 cm* open in a second tab as a preview; the pointer on the foot, so that it shows all its keys.
> **Labels:** 1 a preview tab, 2 the path, 3 *saved*, 4 **Seal…**, 5 the properties, 6 **Add property**, 7 the foot.
> **Crop:** the note with its tabs and its foot.
> **Alt:** A note with two tabs above it, its path and a seal key, its properties, and a foot with back, forward, words and text size.
> **Caption:** The parts of a note.

A click on an embed, not on its key or a link in it, chooses another file. A file that is not a note shows as what it is: a picture, video, sound, CSV plot, or its text, with **Open in** its app.

## Links panel

About the open note: **Local graph** (one link away, either way), **Backlinks** with the line that links and how often, **Links** (a link not written yet says *not yet*; a click creates it), **History** (its lines of the log) and **Versions**, each with **Restore** except the newest. {kbd}`Ctrl Alt B`. See [[guides/see-results/explore-links|Explore links]].

## Views page

The hub's notes by their properties, as **Board**, **List** or **Timeline**, with **group by**, filter chips, **Save view** and the Views menu. See [[reference/views|Views]].

## Graph page

Every note and every linked file, with the links between them, coloured by file type; a link used more than once is drawn thicker. The open note has a ring. The graph follows the current view: the head names it and counts, such as *Work board · 19 notes · 7 links*. **Whole hub** shows everything. A view picked here or on Views stays after a reload.

## Activity log page

What was done in the hub, newest first, with time, file and who. It is only added to; each computer writes its own file for each month.

> [!note] Picture: malachite-interface-log
> **Shows:** the activity log of a hub two people work in.
> **State:** the shared hub of the picture `malachite-share-note`, after Mei made a note *Valve check*, renamed it and changed its status, and *lab* ran a cell and sealed *Pump check*; **Log** open.
> **Crop:** the page, down to the last line.
> **Alt:** A list of what was done in the hub, each with its time, the note and the person.
> **Caption:** Each line says what was done, to which file and by whom.

## Malachite reader window

The reader's window: the bar with **Search** and the contents key; the contents at the left; the page; **On this page** at the right; **Previous** and **Next** at the foot. {kbd}`Ctrl K` searches, {kbd}`Ctrl B` shows the contents. See [[guides/share/read-a-hub|Read a hub as a book]].

## Search

{kbd}`Ctrl K`. Finds notes, files, diagram labels and tags, and runs commands. Scopes: **All**, **Notes**, **Files**, **Commands**. It shows the files that Files shows: important ones, or all. See [[guides/see-results/search-a-hub|Search a hub]].

## Settings

One window with the pages **General**, **Malachite**, **Editor**, **Hub** and **Shortcuts**. {kbd}`Ctrl ,`. Every setting is in [[reference/settings|Settings]].

> [!note] Picture: malachite-interface-settings
> **Shows:** the settings, on the page **Malachite**.
> **State:** a copy of the example Tank Lab; {kbd}`Ctrl ,` pressed and **Malachite** chosen.
> **Crop:** the dialog.
> **Alt:** The settings with five pages at the left, and the size of the note's text, its margin and the files shown at the right.
> **Caption:** The settings that only Malachite has.

## About Malachite

{menu}`Help > About Malachite`, or **Help** on the rail. Shows the version, the hub format, the Paperboat it runs on and the credits. The **Help** menu also has the documentation at the running version, the keyboard shortcuts and **Report an issue…**. **Learn more** on a notification opens its message.

## New hub

Asks a name and makes the hub in the folder of {menu}`Settings > Malachite > New hubs`.

## Not a hub

Shown when you open a plain folder. Make it a hub, leaving its files where they are, or open one of your hubs.

## Malachite stopped

Shown when the window can't reach Malachite. First it says *Malachite isn't answering*, lists what is not saved, with **Copy** for each file, and goes on by itself when Malachite answers; after a minute it says *Malachite stopped*. **Try now** looks again. When another server answers, or another hub is open, it offers **Reload**.

## Type a path

In a browser, **Open folder…** and **Open file…** ask for a path. In a Paperboat window they open the system's dialog.

## Open from the hub

**Open file…** ({kbd}`Ctrl O`) lists the hub's notes to choose from.

## Save as, in the hub

**Save as…** ({kbd}`Ctrl Shift S`) asks a name and a folder of the hub.

## Save changes?

Closing a file, or switching or closing a hub, while text is not saved asks **Save**, **Don't save** or **Cancel**.

## A file changed on disk

Another app changed lines you typed in. **Load from disk** takes the file's text, **Keep mine** yours, **Not now** ({kbd}`Esc`) leaves it for later.

## New file

Asks a name and a type: a note, or a file another app opens. A new file of another type takes no caret.

## New folder

Asks a folder's name.

## New note from a template

Installed templates, by package and version, with **Find a template** and a preview of each file's look. **Next…**, or {kbd}`Enter`, asks the name. The list is read again when the window gets the focus. See [[guides/write/create-a-note|Create a note]].

## Name the note from a template

Asks the title and shows where it goes, such as *In runs/ as pump-3-at-40.md*. **Make the note** creates it in the folder of the open note.

## Rename

Asks the new name and says what it rewrites, such as *Rewrites 7 links across 4 notes*.

## Move a large folder

A drag of a folder with more than 100 files asks before moving.

## Change the line too

Renaming a note that a `toctree` lists asks whether to change its line too.

## Rename the note too

Editing a `toctree` line to a name no note has asks whether to rename the note.

## Seal a note

Asks before freezing a note. See [[guides/organise/seal-a-note|Seal a note]].

## A property's value

Asks the value of a property when none is picked from the list.

## Restore a version

Shows the difference in **Unified** or **Split** view, then **Restore this version**. See [[guides/organise/restore-a-version|Restore a version]].

## Empty the trash

Asks before deleting everything in the trash. It can't be undone.

## Name a view

Asks the name of a view to save or make.

## Rename the hub

Changes the name every app shows. The folder keeps its name.

## Remove a hub from your list

The folder stays on disk. Packages only this hub brought can be removed too.

## A hub's packages question

A hub you don't trust asks before installing its own packages: who made it, what each adds, and **Trust this hub**. **Open without them** or **Install and open**.

## Make a package

Pick files, name the package, see what it becomes and choose where. See [[guides/organise/make-a-package|Make a package]].

## Choose a folder

Asks for a folder, for a package or a site export. A Paperboat window opens the system's dialog; a browser takes a typed path.

## Open an example of a package you don't have

Says what the package adds. **Install and open** installs it for you, then opens the example.

## Switch app

{kbd}`Alt A`. The Paperboat apps running on this hub and its recent files. {kbd}`Alt Left` goes back to the app you came from.

## See also

- [[reference/shortcuts|Shortcuts]]
- [[reference/commands|Commands]]
- [Interface in the Paperboat guide](pb:paperboat/reference/interface)
