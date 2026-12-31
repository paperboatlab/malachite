---
help: ["malachite.page.start#start-page", "malachite.panel.rail#rail", "malachite.panel.example-banner#example-banner", "malachite.panel.hub-needs#packages-notice", "malachite.page.notes#notes-page", "malachite.panel.files#files-panel", "malachite.panel.trash#trash-panel", "malachite.panel.note#note", "malachite.panel.links#links-panel", "malachite.page.views#views-page", "malachite.page.graph#graph-page", "malachite.page.log#activity-log-page", "malachite.page.reader#malachite-reader-window", "malachite.dialog.search#search", "malachite.dialog.settings#settings", "malachite.dialog.about#about-malachite", "malachite.dialog.new-hub#new-hub", "malachite.dialog.not-a-hub#not-a-hub", "malachite.dialog.server-gone#malachite-stopped", "malachite.dialog.typed-path#type-a-path", "malachite.dialog.open-from-hub#open-from-the-hub", "malachite.dialog.save-to-hub#save-as-in-the-hub", "malachite.dialog.unsaved#save-changes", "malachite.dialog.changed-on-disk#a-file-changed-on-disk", "malachite.dialog.new-file#new-file", "malachite.dialog.new-folder#new-folder", "malachite.dialog.template-picker#new-note-from-a-template", "malachite.dialog.template-name#name-the-note-from-a-template", "malachite.dialog.rename#rename", "malachite.dialog.move-folder#move-a-large-folder", "malachite.dialog.toc-line#change-the-line-too", "malachite.dialog.rename-from-toc#rename-the-note-too", "malachite.dialog.seal#seal-a-note", "malachite.dialog.property-value#a-property-s-value", "malachite.dialog.restore-version#restore-a-version", "malachite.dialog.empty-trash#empty-the-trash", "malachite.dialog.view-name#name-a-view", "malachite.dialog.rename-hub#rename-the-hub", "malachite.dialog.remove-hub#remove-a-hub-from-your-list", "malachite.dialog.hub-question#a-hub-s-packages-question", "malachite.dialog.make-package#make-a-package", "malachite.dialog.choose-folder#choose-a-folder", "malachite.dialog.example-offer#open-an-example-of-a-package-you-don-t-have", "malachite.dialog.app-switcher#switch-app"]
---

# Interface

The window of Malachite, part by part, then its dialogs. Press {kbd}`F1` in a panel or a dialog, and its section opens in [a window over your work](#help). The picture in [[getting-started|Getting started]] shows where the parts are.

Much of the window is the same in every Paperboat app. The [Paperboat guide](pb:paperboat/reference/interface) describes those parts in full; here they are short, with what Malachite adds.

## Bar

The strip at the top: the menus, the hub you work in, and what is going on.

![The bar with the menus and the hub at the left, and New note, people, runtimes, notifications and panels at the right.](../shots/malachite-interface-bar-light.webp)

*The bar of a shared hub. The table has the parts by their numbers.*

| Part | What it does |
| --- | --- |
| **File**, **Edit**, **View**, **Note**, **Help** (1) | The menus. [[reference/commands\|Commands]] lists every entry. A grey one says why you can't use it now. |
| The sign before the hub's name (2) | Shows the hub and closes it. In a Paperboat window it opens the list of all your hubs. In a shared hub it has **Sign out**, and **Open hub page** when the hub is shared through Paperboat. |
| The hub's name (3) | Shows **Files**. Red words beside the name count [[guides/share/sync-with-a-cloud-folder\|conflict copies]]. |
| **New note** (4) | Makes a note in the folder of the open one. The arrow beside it has **From a template…** |
| Discs with letters (5) | The people in a [[guides/share/work-in-a-shared-hub\|shared hub]]. The list behind them says who has which note open, and takes you there. |
| **Runtimes** (6) | The Julia and Python that run for this hub, with buttons to interrupt and restart them. A small number on the button means that a cell runs, also one that somebody else started. |
| **Notifications** (7) | What happened, the newest first. A red dot means that something failed. |
| **Panels** (8) | Shows or hides **Files** and **Links** |

In a narrow window the menus become one **Menu** button. {kbd}`Alt` or {kbd}`F10` opens it.

## Start page

What you see while no hub is open. The buttons begin something; beside them are the hubs and files you had open last, the newest first. One that can't be opened any more says why.

| Button | What it does |
| --- | --- |
| **Open a hub…** | Shows your hubs to choose from. It is there in a Paperboat window. |
| **New hub…** | Makes an [[guides/organise/manage-hubs\|empty hub]] |
| **Open folder…** | Opens a hub by its folder. A folder that isn't a hub can [become one](#not-a-hub). |
| **Open file…** | Opens a file and the hub it lies in |
| **New note** | Asks for the hub first, and you make the note there |

{kbd}`Ctrl K` works here as well: it finds commands, and the [[guides/organise/open-an-example|examples]] by their names.

## Rail

The strip of icons at the left edge takes you from page to page.

| Icon | Keys | What it opens |
| --- | --- | --- |
| **Notes** | {kbd}`Alt 1` | The [notes](#notes-page) with **Files** and **Links** |
| **Views** | {kbd}`Alt 2` | The notes by their [properties](#views-page) |
| **Graph** | {kbd}`Alt 3` | The [links](#graph-page) of the hub, drawn |
| **Log** | {kbd}`Alt 4` | [What was done](#activity-log-page) in the hub |
| **Search** | {kbd}`Ctrl K` | The [search](#search) |
| **Settings** | {kbd}`Ctrl ,` | The [settings](#settings) |

{kbd}`Ctrl \` puts the names beside the icons. **Notes** then also counts the notes of the hub, and says *live* while a cell runs. In a window narrower than 860 pixels, the rail is at the bottom.

## Example banner

A line above an [[guides/organise/open-an-example|example]], such as *Tank Lab · This example is read-only. Copy it to make changes.* **Copy to a folder…** makes a hub of your own from it. The example itself takes no typing and keeps no versions.

## Packages notice

A line above a hub that names packages you don't have. Its title counts those. Below it is a row for each package the hub names, with a tick when you have it and **Install** when Paperboat knows a version that fits. **Install all** gets everything that is missing. Notes open all the same. **×** hides the line until you open the hub again. [[guides/organise/manage-hub-packages|Manage a hub's packages]] explains the rows.

## Notes page

The page you work on: [**Files**](#files-panel) at the left, the open [note](#note) in the middle with its tabs above it, and [**Links**](#links-panel) at the right.

| Keys | What they do |
| --- | --- |
| {kbd}`Ctrl B` | Show or hide **Files** |
| {kbd}`Ctrl Alt B` | Show or hide **Links** |
| {kbd}`Ctrl Shift F` | Hide both, and bring them back as they were |

Drag the inner edge of a panel to size it. When the window is so narrow that the note would have less than 360 pixels, the panels fold to slim bars. Opened from there, a panel lies over the note until you press {kbd}`Esc` or click the note.

### Tabs

A file you only look at opens in a *preview* tab, with its name in italics, and the next file takes its place. That goes for a click in **Files**, a link, a result of the search, a circle in the graph and a card in a view.

The tab stays when you type in it, run it, double-click it, or choose **Pin** or **Keep open** in its menu. A note you just made stays too, and so does a file you open with **Open file…**.

Malachite keeps twelve tabs. One more closes the first that isn't pinned or shown. After a reload, the tabs of the hub are back. **Preview tabs** in {menu}`Settings > Editor` turns the preview off: then every file gets a tab that stays.

A right-click on a tab has **Close**, **Close others**, **Close to the right**, **Close saved**, **Close all**, **Pin**, **Reveal in Files**, and below them the menu of the file. [[guides/organise/arrange-the-window|Arrange the window]] shows how to work with them.

## Files panel

The files of the hub as a tree. Drag files or folders from your computer onto a folder here to [[guides/organise/manage-files#add-files-from-your-computer|copy them in]].

![A tree of files, and a menu with Collapse all, All files, Order and Trash.](../shots/malachite-interface-files-light.webp)

*The files of a hub, and the menu of the panel. The numbers are those in the table.*

| At the head | What it does |
| --- | --- |
| The number (1) | How many files the tree has |
| **New note** (2) | Makes a note, or another [kind of file](#new-file) |
| **New folder** (3) | Makes a folder |
| **⋮** (4) › **Collapse all** | Closes every folder |
| **⋮** › **All files** | Shows the settings, environments and what programs produced as well. Without it, one of these that you have open stays in the tree and says *hidden*. |
| **⋮** › **Order** | **Contents order**, as the [[guides/organise/set-contents-order\|contents lists]] have it, or **By name** |
| **⋮** › **Trash** | Shows the [trash](#trash-panel) in place of the tree |
| **Hide Files** (5) | Hides the panel, as {kbd}`Ctrl B` does |

The tree opens the folders of the note you have open, and remembers which others you opened. A folder that holds only another folder shares its row, such as `projects/tank-level`. A long name loses its middle and keeps its ending; the whole path shows when you point at it.

A right-click on a row has its menu:

| Entry | Keys | What it does |
| --- | --- | --- |
| **Open** | {kbd}`Enter` | Shows the file in the preview tab |
| **Open to the side** | | Opens it in a tab beside the current one, which stays in view |
| **New file here…**, **New folder here** | | On a folder: makes one in it |
| **Open in** an app | | For a file of another Paperboat app |
| **Open in browser** | | For a web page of the hub |
| **Seal…** | | [[guides/organise/seal-a-note\|Seals]] a note |
| **Make a package from these…** | | [[guides/organise/make-a-package\|Makes a package]] from the note, or from the files of the folder |
| **Rename…** | {kbd}`F2` | Changes the name or the folder, and the links with it |
| **Set icon…**, **Reset icon** | | On a folder: an emoji in place of the folder sign |
| **Rewrite links to this note** | | After a file was renamed in another program |
| **Copy link**, **Copy path** | | For a note, and for a terminal |
| **Reveal in file manager** | | Opens its folder outside Malachite |
| **Show in graph**, **Backlinks** | | The links of the note |
| **Move to trash** | {kbd}`Del` | Asks nothing; {kbd}`Ctrl Z` brings it back |

{kbd}`Left` or {kbd}`Backspace` goes to the folder above. {kbd}`Ctrl Z` takes back the last of up to 50 steps in the tree, unless something is in the way: then it says what, and nothing changes. The task is [[guides/organise/manage-files|Manage files]].

## Trash panel

What was deleted in the hub, the newest first, each with its folder, the time and the person. It takes the place of the tree in **Files**; the button **Files** or {kbd}`Esc` goes back.

| Button | What it does |
| --- | --- |
| **Restore** | Puts the file back in its folder |
| **×**, **Delete forever** | Deletes this file, after a question |
| **Empty trash…** | Deletes all of them, after a question |

The setting **Keep in Trash** of the hub says how long a file stays here. See [[guides/organise/manage-files#get-back-a-deleted-file|Get back a deleted file]].

## Note

The open note, as you read it and edit it.

![A note with two tabs above it, its path and the button Seal, its properties, and a foot with back, forward, words and text size.](../shots/malachite-interface-note-light.webp)

*The parts of a note, with the numbers of the table.*

| Part | What it shows and does |
| --- | --- |
| The tabs (1) | The files you have open. The one in italics is a [preview](#tabs) |
| The path (2) | Where the file is in the hub |
| *saved* (3) | *saving…* while Malachite writes, and why if it can't. *sealed* on a sealed note, *read-only* in an example |
| **Slides** | Shows the note [[guides/share/show-slides\|as slides]]. It is grey until the note has a `---` line. |
| **Present** in the foot | While the note shows as slides, [[guides/share/show-slides#present-the-slides\|shows them one at a time]] on the whole screen |
| **Export…** in the foot | While the note shows as slides, [[guides/share/show-slides#export-the-slides\|writes them as PDF or HTML]]. It is grey while something doesn't fit. |
| **Seal…** (4) | [[guides/organise/seal-a-note\|Seals the note]] |
| The properties (5) | [[guides/write/add-properties\|Facts about the note]], with **Add property** (6) |
| The foot (7) | The number of words, cells, backlinks and links. Point at it for its buttons. |
| **←** and **→** in the foot | Go back to the notes you looked at before, up to a hundred, and forward again |
| **−** and **+** in the foot | The size of the text, from 80 to 160 % |
| **Back to the note** in the foot | Leaves the [Markdown source](#edit-source) |
| **Slide settings…** in the foot | While the note shows as slides, the foot says which one is in the middle, and has their [[guides/share/show-slides#change-how-the-slides-look\|settings]] |

When another program has changed a [[guides/organise/seal-a-note#what-a-seal-doesn-t-stop|sealed]] note, a line below its path says so.

A file that isn't a note shows as what it is: a picture, a video, a sound, a 3D model, a table with its plot, a [[guides/see-results/show-a-results-file|results file]], or text. If it belongs to another Paperboat app, **Open in** and the name of the app stand above it.

When another window, another person or a program takes the open note or file away, what it showed stays, with a line above it. *Moved to the trash* has **Restore**, **Save as…** and **Download copy**. *This file is no longer there*, for one that was deleted outside Malachite, has the last two. A results file, and a file of more than 25 MB that isn't text, have neither **Save as…** nor **Download copy**. See [[guides/organise/manage-files#get-back-a-deleted-file|Get back a deleted file]].

### Pasting

Markdown becomes blocks, also when you copy it from a chat, a terminal or a code editor. A piece of a web page keeps its headings, lists, tables and links; a link to an unsafe address keeps only its words. Code that you copy from VS Code comes as text. In a code block, everything is pasted as it is, and {kbd}`Ctrl Shift V` does that anywhere.

### Undo

Each note has its own undo, and keeps it while you look at others: the twenty files you used last have theirs. A renamed file keeps it. It is gone after you reload the window, change the hub, or bring a file back from the trash. A change that another program made on disk is one step.

### Edit source

{menu}`View > Edit source` shows the file as text, with an undo of its own. {menu}`Settings > Editor` has the keys of Vim and Helix for it: the mode shows below the text, and `:w` saves.

## Links panel

What belongs to the open note: its nearest neighbours as a **Local graph**, the **Backlinks** with the line that holds each link, its **Links**, its **History** in the log, and its **Versions**. {kbd}`Ctrl Alt B` shows or hides the panel. [[guides/see-results/explore-links|Explore links]] explains each part, and [[guides/organise/restore-a-version|Restore a version]] the last one.

## Views page

The notes of the hub by their properties.

| Control | What it does |
| --- | --- |
| **Views** | The saved views, **All notes**, and **New view…** |
| **⋮** beside the name | Renames or deletes the view |
| The chips | The filters of the view. Click one to change its value or remove it. |
| **Filter** | Adds a filter |
| **group by** | The property that makes the columns |
| **until** | On a timeline: the date at which the bars end |
| **Board**, **List**, **Timeline** | How the notes show |
| **Save view** | Keeps a view you began under a name |

[[guides/see-results/use-views|Use views]] works through one, and [[reference/views|Views]] describes the file behind it.

## Graph page

Notes and files as circles, with their links as lines. A link used more than once is thicker, and the open note has a ring.

| Control | What it does |
| --- | --- |
| **Whole hub** | Shows everything, or goes back to the current view |
| **Views**, **Filter** and the chips | Show only some notes, as on the [Views page](#views-page). The head counts them: *Tank level · 5 notes · 8 links*. |
| **Graph**, **Tree** | The free drawing, or a tree that begins at one note |
| A button with a note's name | In the tree: goes back to where it began before |
| **Fit to view** | Brings everything into the window |

| Do this | And you get |
| --- | --- |
| Click a circle | Its file |
| Drag a circle | It moves, and the others make room |
| Point at a circle | Its neighbours stand out |
| Right-click a circle | **Open**, **Set as root** and **Copy link** |

[[guides/see-results/explore-links|Explore links]] has more.

## Activity log page

What was done in the hub, the newest first, with the time, the file and the person.

![A list of what was done in the hub, each with its time, the note and the person.](../shots/malachite-interface-log-light.webp)

*Each line says what was done, to which file and by whom.*

Lines are only ever added. Each computer writes files of its own, one a month, in `.paperboat/log/`, so two people never write to the same one.

## Malachite reader window

The hub as a book, in a window of its own that only reads.

| Part | What it does |
| --- | --- |
| **Search** {kbd}`Ctrl K` | Finds titles, headings and words in the text of all pages |
| **Contents** {kbd}`Ctrl B` | Shows or hides the contents at the left |
| Signs after **Contents** | Up to three links that the hub has [[reference/reader-settings\|set]], such as its page on GitHub |
| The contents | The chapters with their pages. **Other pages** has the notes that no contents list names. |
| **On this page** | The headings of the page. The one you are reading stands out, and a click goes to another. The arrow hides the list. |
| **Previous**, **Next** | The pages before and after this one |
| The foot | The file, and the place in the book: *page 5 of 6* |
| {kbd}`F1` | Opens [this guide](#help) over the page |

In a narrow window **On this page** goes first. In a narrower one the contents fold to a slim bar, and **Contents** lays them over the page. [[guides/share/read-a-hub|Read a hub as a book]] is the page on using it.

## Search

{kbd}`Ctrl K` finds everything in one field: notes by their titles or the names of their files, other files by their names, the words in diagrams, tags, commands, settings, the other apps, and the pages of this guide. **Not installed** has what a package would bring that you don't have yet. {kbd}`Tab` shows only the kind you selected, and once more shows all. With nothing typed, **Lately** has the commands you used last, and **First steps** some to begin with.

The line below the list says what the selected row does, or why it can't run now. The search looks at the files that **Files** shows: with **All files** on, at all of them. [[guides/see-results/search-a-hub|Search a hub]] has examples.

## Settings

{kbd}`Ctrl ,` opens the settings, on five pages. A change applies at once.

![The settings with five pages at the left, and the size of the note's text, its margin and the files shown at the right.](../shots/malachite-interface-settings-light.webp)

*The settings that only Malachite has.*

[[reference/settings|Settings]] lists every one with its values.

## Switch app

{kbd}`Alt A` lists the other Paperboat apps that work on this hub, and the files you used in it last. An app takes the place of Malachite in this window; {kbd}`Alt Left` comes back. [Switch to another app](pb:paperboat/guides/organise/switch-app) is in the Paperboat guide.

## Help

{kbd}`F1` opens this guide in a window over your work. In a panel or a dialog it opens the section about that part. {kbd}`F1` again closes the window, and so does {kbd}`Esc`. The guide is the one for the Malachite you have, and you can read it without a connection.

![A note with the window of the guide over it, which shows the section Links panel, and the panel Links itself at the right.](../shots/malachite-interface-help-light.webp)

*{kbd}`F1` in the panel **Links** opens its section. Move the window by its bar (1), search the guide (2), show its pages (3), and close it (4).*

| Control | What it does |
| --- | --- |
| The bar | Moves the window when you drag it. An edge or a corner of the window sizes it. Malachite remembers both. |
| **Search** {kbd}`Ctrl K` | Finds titles, headings and words in this guide |
| **On this page** | The headings of the page, when the window is wide enough |
| **Contents** {kbd}`Ctrl B` | Shows the pages of this guide |
| **×** | Closes the window |

There are more ways to the same window:

- {menu}`Help > Malachite docs` opens it at the page you left, the first time at [[getting-started|Getting started]].
- The [search](#search) of Malachite finds the pages of this guide by their titles and headings.
- **Learn more** on a [[reference/messages|message]] opens what the guide says about it.

{kbd}`F1` works in [Malachite reader](#malachite-reader-window) as well. Only this guide comes with Malachite, so a link to another one, such as Paperboat's, is plain text in this window. All of them are at [paperboatlab.org](https://paperboatlab.org/).

## About Malachite

{menu}`Help > About Malachite` shows the version, the version of Paperboat below it, the format of the hub, and the software that Malachite is built on. **Copy version info** is for a report of a fault. **Check for updates** opens the list of versions on GitHub, with what is new in each; a guest of a shared hub doesn't have it.

## Malachite stopped

This window shows when Malachite, the program behind the page, doesn't answer. First it is called *Malachite isn't answering*, and closes by itself as soon as there is an answer. After a minute the title says *Malachite stopped*.

| Title | What happened, and what to do |
| --- | --- |
| *Malachite isn't answering* | It restarts, or the computer was asleep. Wait, or press **Try now**. |
| *Malachite stopped* | It ended, or another program answers at its address. Start Malachite again, and **Reload** if the window offers it. |
| *Access ended*, *The hub is closed* | You are in somebody's shared hub: your sign-in ended (**Sign in, in a new tab**), or they closed the hub |
| *Taken out of this hub* | The host removed you from a shared hub, and the window says who |

Below the text stands what you typed and Malachite couldn't save, each file with a **Copy** button. It is saved as soon as Malachite answers again.

All windows of one Malachite show the same hub. When another window opens another one, or closes yours, a window with text that isn't saved asks: *Your changes to drain-test.md aren't saved*. **Go back to** and the name of your hub opens it again and saves them. **Discard changes** gives them up and goes on with what is open. When the way back fails, **Copy** takes the text to the clipboard.

## Dialogs for hubs

The windows that open over your work come in a few fixed sizes. Their title and keys stay in place, and only what is between them scrolls.

### New hub

Asks for a name. The hub is a folder of that name in your folder for hubs, usually `Documents/paperboat`, and opens at once. See [[guides/organise/manage-hubs|Make and open hubs]].

### Not a hub

You opened a folder that is no hub. **Make it a hub** leaves its files where they are and begins to keep their history. **Open a hub…** shows your hubs.

### Rename the hub

Changes the name that all apps show. The folder keeps its own, so nothing that points to it breaks.

### Remove a hub from your list

Paperboat forgets the hub; the folder and its files stay. If the hub brought packages that no other hub uses, they are listed with a tick and go too. Take off the ticks of those you want to keep.

### A hub's packages question

Somebody else's hub brings packages of its own. The dialog says who made it and what each package adds. Take off the tick of one you don't want, then choose **Install and open** or **Open without them**. **Trust this hub** installs and updates its packages without asking from then on, and lets its web pages read the hub's files. [[guides/organise/manage-hub-packages#open-a-hub-that-brings-its-own-packages|Read this first]].

### Make a package

Turns files of the hub into a package that others install. You choose the files and a name, see what each file becomes, choose the licence and the place, and press **Make package**. [[guides/organise/make-a-package|Make a package]] goes through it.

### Choose a folder

Asks where a package or a website goes. A Paperboat window shows the system's dialog for folders; in a browser you type the path.

### Open an example of a package you don't have

Some [[guides/organise/open-an-example|examples]] belong to a package. The dialog says what the package adds to Paperboat. **Install and open** installs it for you and then opens the example. When the example needs another package as well, that one is offered next. With a hub of yours open, the package is also added to the hub's [[guides/organise/manage-hub-packages#name-a-package-in-your-own-hub|list of packages]].

## Dialogs for files

### Open from the hub

{kbd}`Ctrl O` shows the notes of the hub to choose from, or **All files** of it.

### Type a path

A browser may not show the system's dialogs to Malachite. So **Open folder…** and **Copy to a folder…** ask for a path there, such as `~/lab/tank-lab`. A Paperboat window has the usual dialogs.

### Save as, in the hub

{kbd}`Ctrl Shift S` saves the open file under another name. Choose the folder, type the name, and the dialog says what it makes: *saves as pump-check.md*. A file without an ending, such as `LICENSE`, can take a name without one.

### Save changes?

You are closing a file, or leaving the hub, while some of the text isn't saved yet. **Save** writes it and goes on, **Don't save** gives up what you typed since the last save, and **Cancel** stays where you are.
For a note that is in the trash or deleted, **Save** asks for a name to save it under.

{menu}`File > Close hub`, **Open recent**, **Open folder…** and **New hub…** close the hub in every window of it, so the dialog asks about what your other windows haven't saved too. When one of them doesn't answer, the dialog says so. With no file to name, it is called *Leave the hub?*, with **Leave** and **Cancel**.

Closing Malachite's window asks a question with the same three buttons, which names the file in its title: see [[guides/write/edit-a-note#save-and-undo|Save and undo]]. It comes for a drawing or a picture that isn't saved too.

### A file changed on disk

Another program wrote to a line in which you have typed as well, or somebody changed a [[guides/write/draw-a-diagram#save-a-drawing|drawing]] that you have drawn on.

| Button | What happens |
| --- | --- |
| **Load from disk** | The other lines are taken there. Your changes in the rest of the file stay. |
| **Keep mine** | Yours are saved over them. The file as it was stays in its [[guides/organise/restore-a-version\|versions]]. |
| **Not now** | Nothing is written. Malachite asks again when you type on or save. |

When **Keep mine** in another window replaced words of yours, your window says *Your changes to drain-test.md were replaced*, with **Show them**.

### New file

{kbd}`Ctrl N` asks for a name and a type: a note, a diagram, a table, a Python script, or a file of another Paperboat app you have. An ending in the name, as in `sizes.csv`, chooses the type too. See [[guides/write/create-a-note|Create a note]].

### New folder

Asks for the name. The folder is made inside the one you chose.

### New note from a template

The templates of your packages, each with the beginning of its text. Type to find one, and press **Next…** or {kbd}`Enter`. If the entry in the menu is grey, you have no package with templates: [[guides/organise/make-a-package|make one]].

### Name the note from a template

Asks for the title of the new note, and says where it goes, for example *In runs/ as pump-3-at-40.md*. **Make the note** creates it.

### Rename

The field has the whole path of the file in the hub, so you can change its folder too. The line above it says what follows, such as *Rewrites 5 links across 4 notes*. See [[guides/organise/manage-files#rename-and-move|Rename and move]].

### Move a large folder

You dragged a folder with more than 100 files. A drag can happen by mistake, so Malachite asks first. {kbd}`Ctrl Z` in **Files** takes the move back as well.

### Change the line too

You renamed a note that a [[guides/organise/set-contents-order|contents list]] names. **Change the line** writes the new name there, so that the note keeps its place in the contents.

### Rename the note too

The other way round: you changed a name in a contents list, and no note has the new one. **Rename** gives the note that name.

### Seal a note

**Seal** ends the changes to a note for good, and gives it a fingerprint that shows whether its text was changed afterwards. Read [[guides/organise/seal-a-note|Seal a note]] before you do it.

### A property's value

Asks for a value that isn't in the menu of the [[guides/write/add-properties|property]] yet. From then on the menu has it.

### Restore a version

Shows what the version would change, as **Unified** or **Split** text. **Restore this version** brings it back, and the text of today becomes a version too. The button is grey for a sealed note, except for the text that was sealed. See [[guides/organise/restore-a-version|Restore a version]].

### Empty the trash

Everything in the trash leaves the hub for good. This can't be undone.

### Name a view

Asks for the name of a [[guides/see-results/use-views|view]] you save, make or rename. No two views have the same.

## See also

- **Topics:** [[guides/organise/arrange-the-window|Arrange the window]], [[guides/write/edit-a-note|Edit a note]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]], [[reference/commands|Commands]], [[reference/settings|Settings]], [Interface in the Paperboat guide](pb:paperboat/reference/interface)
