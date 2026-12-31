# Export a hub as a website

Turn a hub into a folder of web pages that anybody can read in a browser, on a phone too. The website looks like [[guides/share/read-a-hub|Malachite reader]], with the contents at the side, a search, and **Previous** and **Next** below each page. The people who read it need no Malachite, and any web server can show it.

## Make the folder

1. Press {kbd}`Ctrl K`, type `export` and choose **Export hub as a site…**.
2. Choose an empty folder outside the hub, for example `rig-guide-site` in your home folder.
3. Press **Open in browser** on the message *Exported the hub as a site*, and read a page or two.

The website is a copy of the hub as it was at that moment. After a change, export again and choose the same folder. Malachite replaces its pages there, and leaves files alone that you put there yourself.

## What goes into it

The book from the tutorial [[tutorials/publish-a-book|Publish a book]] has six notes. Its website looks like this:

```text
before-you-start.html    one page for every note
index.html
rig/
step-test.html
reader.css               the look, the contents and the search
reader.js
reader/
README.txt               how to show the folder
```

The address of the website opens `index.html`, the page of `index.md`. When the hub has another [[reference/reader-settings#start|start page]], it leads on to that one.

Text, formulas, plots and the saved results of cells are on the pages themselves. A plot of a CSV file or a results file, and a figure of a cell, stay live: your readers zoom into them, measure in them and hide lines. On a phone a plot is drawn for the narrow screen, so that you can read its numbers; a finger that goes up or down scrolls the page past it, one that goes sideways moves it in time, and two fingers zoom into it. Where the path above a page is too long for the screen, *…* takes the place of its first parts, and the page keeps its name. Pictures, videos, 3D models and other files come along when a page shows them. The data behind a live plot comes along too, so whoever reads the site can read it: the whole CSV file, or every signal and event of a results file. The [[guides/share/export-a-note#plots-in-the-file|limits of an exported note]] hold for each page. Everything else stays at home: files that no page shows, the version history, and all of `.paperboat/`. A link to a file that isn't part of the website becomes plain text there.

To keep a note or a folder out, add it to **Hidden** in {menu}`Settings > Hub > Reader`.

## Export and check in a terminal

The command `paperboat hub site` makes the same folder without a window. With `--check` it also looks for mistakes. This hub has one link to a note that nobody wrote, and one note that no contents list names:

```text
$ paperboat hub site "Rig guide" ~/rig-guide-site --check
error: step-test.md: safety: a link to no file of the hub
warning: index.md: spare-parts.md is in no toctree; the reader lists it under Other pages
exported Rig guide: 7 pages to ~/rig-guide-site
the check: 1 error, 1 warning
```

The folder is written all the same. The command ends with exit code 1 when there is an error, so a script that publishes your hub can stop there. A warning doesn't count. [[reference/site-export#what-check-reports|Site export]] lists everything it checks.

## Show it on your computer

You can open `index.html` with a double click. The pages and their links work, but a browser doesn't run the search from a file, and the plots are still pictures. For both, start a small web server and open `http://localhost:8000`:

```sh
python3 -m http.server --directory ~/rig-guide-site 8000
```

[[guides/share/publish-on-a-website|Publish on a website]] shows how to put the folder online.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *… is inside Rig guide: export the site to a folder outside the hub* | The pages would become files of the hub. Choose a folder somewhere else. A symbolic link that leads into the hub is refused as well. |
| *… couldn't be read: permission is denied* | You may not read this note, so nothing was exported. Change its permissions, or add it to **Hidden**. |
| *… holds files no export made* | Choose an empty folder or one from an earlier export. |
| **Open in browser** shows pages without contents and search, with still plots | They come from files beside the pages, and Malachite lets a page run and read those only in a hub that you trust. Turn on **Trust this hub** in {menu}`Settings > Hub > Packages`. On your own web server the pages work without it. |
| A note is missing | It is under **Hidden** in the reader's settings, or **Other pages** is set to **Hidden** there and no contents list names the note. |

## See also

- **Topics:** [[guides/organise/set-contents-order|Set the contents order]], [[guides/share/publish-on-a-website|Publish on a website]], [[guides/share/export-a-note|Export a note]]
- **Examples:** [[tutorials/publish-a-book|Publish a book]]
- **Reference:** [[reference/site-export|Site export]], [[reference/reader-settings|Reader settings]]
