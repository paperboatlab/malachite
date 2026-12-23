# Publish a hub as a book

You give a hub chapters in reading order and export it as a site that any static server can show.

## 1. Make the chapters

1. Make a note named `index` at the hub's root, with the title `Rig guide`.
2. Make a folder `stations` in Files, and in it a note named `index` with the title `Stations`.
3. In `stations`, make the notes `what-a-station-is` and `wiring`.

## 2. Give the reading order

1. In the root `index`, add a code block and set its language to `toctree`.
2. Put one link on each line, here `[[stations/index]]`.
3. In `stations/index`, add a `toctree` block with `[[what-a-station-is]]` and `[[wiring]]`.

Files now follows that order. Each line of a toctree is a row of the contents. See [[reference/note-syntax|Note syntax]].

## 3. Read it

1. Press {kbd}`Ctrl K`, then choose **Open in reader**.

The reader opens in its own window with the contents at the left, and **Previous** and **Next** at the foot of each page.

## 4. Set the title

1. Open {menu}`Settings > Hub > Reader`.
2. Set **Title** to `Rig guide`.

## 5. Export the site

1. Press {kbd}`Ctrl K`, then choose **Export hub as a site…**.
2. Choose a folder outside the hub.
3. Press **Open in browser** in the notification.

> [!note] Screenshot placeholder: malachite-publish-a-book-reader
> - **Shows:** Malachite reader on `stations/wiring`, contents open.
> - **State:** the hub built in this tutorial, exported once.
> - **Label:** 1 contents, 2 chapter number, 3 Previous and Next, 4 On this page.
> - **Crop:** whole window 1440x900. Light and dark.

## See also

- [[guides/organise/set-contents-order|Set the contents order]]
- [[guides/share/export-a-site|Export a hub as a site]]
- [[reference/reader-settings|Reader settings]]
