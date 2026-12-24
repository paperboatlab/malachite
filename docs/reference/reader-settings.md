# Reader settings

The settings in `.paperboat/reader.toml` decide how a hub looks when it is read as a book: in [[guides/share/read-a-hub|Malachite reader]], on an [[guides/share/export-a-site|exported website]], and [[guides/share/publish-on-a-website|inside another web page]]. They belong to the hub and travel with it.

Change them in {menu}`Settings > Hub`, under **Reader**. Only the links in the bar and the size of screenshots are written in the file itself. This is the file of a guide about a test rig:

```toml
title = "Rig guide"
icon = "pictures/rig.svg"
accent = "blue"
margin = "zen"
hidden = ["drafts", "**/*.csv"]

[[links]]
title = "Book the rig"
icon = "calendar"
url = "https://booking.example.org/rig"
```

> [!note] Picture: malachite-reader-settings-example
> **Shows:** the reader with the settings of the file above.
> **State:** the hub *Rig guide* of the tutorial *Publish a book*, finished; its `.paperboat/reader.toml` as on this page, with the picture `docs/examples/rig.svg` as `pictures/rig.svg`, a folder `drafts` with one note and one `.csv` file; opened with **Open in reader** on the page *Tank and pump*.
> **Labels:** 1 the icon and the title, 2 the link.
> **Crop:** the whole window, at 1200 × 700.
> **Alt:** A reader with a blue icon and the title Rig guide at the left of its bar, a calendar button at the right, a narrow page, and no drafts in the contents.
> **Caption:** The guide with its own icon, title, colour and link.

## All settings

| Setting | Key | Values | Without it |
| --- | --- | --- | --- |
| [**Title**](#title-icon-and-accent) | `title` | Text | *Malachite reader* |
| [**Icon**](#title-icon-and-accent) | `icon` | A square picture in the hub | The mark of Malachite |
| [**Accent**](#title-icon-and-accent) | `accent` | `vermilion`, `blue`, `purple`, `green`, `slate` | `green` |
| [**Links**](#links) | `[[links]]` | Up to three links | None |
| [**Start**](#start) | `start` | A note of the hub | `index.md` |
| [**Other pages**](#other-pages) | `other_pages` | `listed`, `hidden` | `listed` |
| [**On this page**](#on-this-page) | `on_this_page` | `shown`, `hidden` | `shown` |
| [**Margin**](#margin) | `margin` | `zen`, `normal`, `fill` | `normal` |
| [**Hidden**](#hidden) | `hidden` | A list of folders, files and patterns | Nothing is hidden |
| [The size of screenshots](#the-size-of-screenshots) | `shots_scale` | A number from `1` to `4` | `1` |

A hub without the file has all of these defaults. When you set a value back to its default, Malachite takes its line out of the file.

## Title, icon and accent

The title and the icon stand at the left end of the bar, and the title is also in the name of the browser's tab. The icon is a `.png`, `.jpg`, `.gif`, `.webp` or `.svg` file, as wide as it is high. Its path begins at the hub's folder.

The accent colours the links, the chosen page and the numbers of the chapters. Each of the five is made to read well on a light and on a dark page, so there is no way to set another one.

## Links

Up to three buttons at the right end of the bar lead out of the book, for example to the page of the project. Each one is a `[[links]]` block at the end of the file:

| Key | Value |
| --- | --- |
| `title` | Where the link goes. It appears when you point at the button. |
| `icon` | The name of one of Paperboat's icons |
| `url` | A web address with `https://` or `http://`, or `mailto:` and an email address |

Icons that suit a link are `github`, `link-external`, `book`, `calendar`, `comment`, `question`, `person`, `database` and `file-pdf`.

## Start

The page on which the book opens, and the note from which the [[guides/organise/set-contents-order|contents]] are read. It does both when it has a contents list of its own.

A start page without a list can stand in the list of `index.md`. Then the contents stay those of `index.md`, and the book opens on the start page all the same. So a guide can begin with *Getting started* and keep its overview.

The address of an exported website, such as `https://example.org/rig/`, leads to the start page too.

## Other pages

What happens to the notes that no contents list names. `listed` puts them at the end of the contents, under **Other pages**. With `hidden` they have no page at all.

## On this page

Whether the headings of a page show at the right when somebody opens the book. A reader who hides or shows them keeps their own choice.

## Margin

How wide the text is: 580 pixels with `zen`, 760 with `normal`. `fill` takes the whole width of the page.

## Hidden

What the reader and the website leave out. A hidden note has no page, the search doesn't find it, and a link to it becomes plain words. The start page always stays, and so does a picture that a page shows.

| Entry | What it hides |
| --- | --- |
| `drafts` | The folder `drafts` and everything in it |
| `rig/old-pump.md` | One note |
| `rig/*.svg` | The SVG files in `rig`, without its folders |
| `**/*.csv` | The CSV files in all folders |
| `test-?.md` | `test-1.md` to `test-9.md`: `?` stands for one character |

Every path begins at the hub's folder, and capital letters count.

## The size of screenshots

A picture of a window is often taken with two pixels for each one of the window, so that its text is sharp. The reader would show it twice as large as the window is. This line gives such pictures their real size:

```toml
shots_scale = 2
```

A dialog 440 pixels wide, taken as a picture of 880, then shows 440 pixels wide. A click still enlarges it.

The line counts for the pictures in the folder `shots` of the hub, but not for drawings in `.svg`. The [[guides/share/take-a-screenshot|screenshot tool]] saves into `screenshots`, so move its pictures to `shots`. The settings window has no row for this value; write it into the file, above the first `[[links]]`.

## When a value is wrong

The reader uses the default instead, and the row of the setting says why, for example: *accent is vermilion, blue, purple, green or slate, not "pink" · the reader stays green*. A start page that isn't there is replaced by the first note of the hub. A link without a title, with an unknown icon or with another kind of address is left out. A wrong margin counts as `normal`, without a word.

## Set them in a terminal

The command [[reference/command-line|malachite hub config]] prints the settings of a hub or changes one. The keys of the reader have `reader.` in front:

```sh
malachite hub config "Rig guide"
malachite hub config "Rig guide" reader.accent blue
malachite hub config "Rig guide" reader.hidden "drafts,**/*.csv"
```

## See also

- **Topics:** [[guides/share/read-a-hub|Read a hub as a book]], [[guides/share/export-a-site|Export a hub as a website]], [[guides/organise/set-contents-order|Set the contents order]]
- **Concepts:** [[concepts/the-reader|The reader]]
- **Examples:** [[tutorials/publish-a-book|Publish a book]]
- **Reference:** [[reference/hub-settings|Hub settings]], [[reference/site-export|Site export]]
