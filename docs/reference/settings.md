# Settings

{menu}`File > Settings…` ({kbd}`Ctrl ,`) opens the settings. A change takes effect at once, in every open window, and there is nothing to save.

| Page | What it has |
| --- | --- |
| **General** | The theme, the size of everything in the window, and how other apps open |
| **Malachite** | How notes look, and what **Files** shows |
| **Editor** | How scripts and the source of a note look, and how typing works in them |
| **Hub** | The hub that you work in: its name, its packages, and how it reads as a book |
| **Shortcuts** | Every key |

All Paperboat apps share what you choose on **General** and **Editor**: the theme that you set in Malachite is also the theme of Julix. [Settings in every app](pb:paperboat/reference/settings) explains the page **General**. A guest in a [[guides/share/work-in-a-shared-hub|shared hub]] has settings of their own, which their browser keeps, and no page **Hub**.

## Malachite

```reference settings
```

**Note text size** and **Margin** change how you see your notes, in every hub, and nothing in the notes themselves. {kbd}`Ctrl =`, {kbd}`Ctrl -` and {kbd}`Ctrl 0` change the size too, and so does the number at the foot of a note.

| Margin | How wide the text is |
| --- | --- |
| **Zen** | A narrow column with short lines, for reading |
| **Normal** | A column that suits most windows |
| **Fill** | The whole width, for wide tables and plots |

**Files shows** and **Files order** decide what the tree at the left lists: [[guides/organise/manage-files#choose-what-files-shows|Choose what Files shows]].

The page has four more rows, which only tell you how Malachite works: a note opens in blocks, its lines wrap, its cells run in the folder of the note, and new hubs are made in `~/Documents/paperboat`.

## Editor

| Setting | Choices | At first |
| --- | --- | --- |
| **Theme** | Follow the app, Fleet, Paperboat, or one of your own | Fleet |
| **Font** | IBM Plex Mono, System mono, Serif | IBM Plex Mono |
| **Size** | 11, 12, 12.5, 13, 14, 15 or 16 px | 12.5 px |
| **Line height** | 20, 22, 24, 26 or 28 px | 20 px |
| **Keys** | Standard, Vim, Helix | Standard |
| **Tab size** | 2, 4 or 8 spaces | 4 |
| **Wrap lines** | On, off | Off |
| **Autocomplete** | On, off | On |
| **Close brackets** | On, off | On |
| **Lint** | On, off | On |
| **Preview tabs** | On, off | On |

They are for scripts, for data files and for the source of a note. A cell in a note takes only the colours of **Theme**, and the lines of a note always wrap. The theme of the window is on **General**.

With the **Keys** of Vim or Helix, the mode and the `:` line show below the text, and `:w` saves. The keys of the window stay the same.

**Lint** marks mistakes in Julia and Python while you type, and **Autocomplete** offers names. Both ask the [[concepts/cells-and-sessions|session]] of the hub, so they begin once a cell has run.

With **Preview tabs**, all files that you only look at share one tab in italics. Turn it off, and each of them opens in a tab that stays.

## Hub

| Row | What it does |
| --- | --- |
| **Name** | The name that the apps show. **Rename** changes it; the folder keeps its own |
| **Author** | The name on the notes you make and on your changes |
| **Folder** | Where the hub is. **Move…** takes it to another folder |
| **Keep in Trash**, **Leave out** | See [[reference/hub-settings\|Hub settings]] |
| **Remove from the list** | Takes the hub off your list. Its files stay |
| **Packages** | The [[guides/organise/manage-hub-packages\|packages]] of the hub, with **Add to this hub…** and **Make a package…** |
| **Trust this hub** | The hub may install and update its packages without asking, and its web pages may read its files. A hub that you made on this computer is trusted already |
| **Reader** | How the hub reads as a book: see [[reference/reader-settings\|Reader settings]] |

All but **Trust this hub** are kept in the hub, so everybody who works in it has the same. In an example they can only be read, and **Copy it…** makes a copy for you to change. With no hub open, the page has a button to open one.

## In a terminal

`paperboat settings set` changes settings without a window. This gives your notes a narrow column and larger text:

```sh
paperboat settings set '{"malachite.margin": "zen", "malachite.noteSize": 1.25}'
```

It prints every setting that you have changed so far:

```text
{
  "malachite.margin": "zen",
  "malachite.noteSize": 1.25,
  "rev": 1,
  "version": 1
}
```

An open window follows at once. `null` as the value puts a setting back to what it was at first. `rev` and `version` belong to Paperboat, and the settings of a hub have [[reference/hub-settings#set-them-in-a-terminal|a command of their own]].

## What the window remembers

The browser or the Paperboat window also keeps how you left things: which panels show and how wide they are, the open and the pinned tabs of each hub, the open folders in **Files**, and where you moved the notes on **Graph**. Another browser starts without it.

## See also

- **Topics:** [[guides/organise/arrange-the-window|Arrange the window]], [[guides/organise/manage-hubs|Make and open hubs]]
- **Reference:** [[reference/hub-settings|Hub settings]], [[reference/reader-settings|Reader settings]], [Settings in every app](pb:paperboat/reference/settings)
