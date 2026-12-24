# Read a hub as a book

Read the notes of a hub in order, page after page, as you would read a manual. Malachite reader shows them in a window of its own, with the contents at the side and a search over all the text. Use it to read somebody else's hub, or to see your own the way its readers do before you [[guides/share/export-a-site|publish it]].

> [!note] Picture: malachite-read-a-hub-window
> **Shows:** the reader on a page of a book.
> **State:** the hub *Rig guide* of the tutorial *Publish a book*, finished; opened with **Open in reader** on the page *Tank and pump*, whose two headings stand under **On this page**; the chapter *The rig* open in the contents.
> **Labels:** 1 the contents, 2 **Search**, 3 the page, 4 **On this page**, 5 **Previous** and **Next**.
> **Crop:** the whole window.
> **Alt:** The reader with the chapters at the left, a page in the middle and its headings at the right.
> **Caption:** The reader shows the hub as a book.

## Open the reader

Press {kbd}`Ctrl K`, type `reader` and choose **Open in reader**. The reader opens on the note that you had open.

Click a page in the contents to go there, or press **Next** at the foot of a page to read on. The foot of the window counts the pages: *page 5 of 6*. A link to another note goes to its page, and the browser's **Back** returns. A link to a website opens in a new tab.

The reader only reads. You can't edit a note there or run a cell, and a cell shows its code with the output of its last run. When you change a note in Malachite, the reader follows as soon as the note is saved, so the two windows go well side by side.

## Find a page

Press {kbd}`Ctrl K` in the reader and type a word. In the book *Rig guide*, `valve` finds three pages, each with the words around it:

```text
IN THE TEXT
Before you start   …nk to 2 cm. 2. Check that the valve is open. 3. Switch on the amplifier, th…
The rig            …k, a pump that fills it and a valve that drains it. A sensor above the wate…
Tank and pump      …the bottom Pump 12 V, 2 l/min Valve 6 mm, always fully open Care - Use dist…
```

Titles and headings that match stand above the text. `care` finds the heading *Care* on the page *Tank and pump*, and {kbd}`Enter` opens the page at that heading.

## Make room for the text

| You want | Do this |
| --- | --- |
| The page alone | {kbd}`Ctrl B` hides the contents and shows them again |
| The headings of the page out of the way | Press the arrow beside **On this page** |
| A picture as large as the window | Click it |
| Another theme or text size | {menu}`Settings > General` in Malachite; the reader follows |

In a narrow window the contents fold away by themselves. Press **Contents** to lay them over the page.

## Chapters and other pages

The order comes from the hub's contents lists, the `toctree` blocks in its notes. A note that is in no list stands under **Other pages**, below the chapters. A hub without any list, such as Tank Lab, shows its first note and has all others there. [[guides/organise/set-contents-order|Set the contents order]] makes chapters of them.

The name in the bar, the colour, the width of the page and the notes to leave out are [[reference/reader-settings|settings of the hub]], in {menu}`Settings > Hub > Reader`.

## See also

- **Topics:** [[guides/organise/set-contents-order|Set the contents order]], [[guides/share/export-a-site|Export a hub as a website]]
- **Concepts:** [[concepts/the-reader|The reader]]
- **Examples:** [[tutorials/publish-a-book|Publish a book]]
- **Reference:** [[reference/interface#malachite-reader-window|Malachite reader window]], [[reference/reader-settings|Reader settings]]
