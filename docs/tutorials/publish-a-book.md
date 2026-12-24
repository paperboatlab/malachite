# Publish a book

Build a small guide for the users of a test rig: six pages, in chapters, with contents and a search. At the end it is a website that you can put on any server. It takes about 20 minutes.

> [!note] Picture: malachite-publish-a-book-result
> **Shows:** the finished book in the reader.
> **State:** the hub *Rig guide* as this page makes it; opened with **Open in reader**, on the page *Wiring*, with the chapter *The rig* open in the contents.
> **Place:** here, at the top. Also in tutorials/index.md, table *Tutorials*, column 3; in index.md, table *Featured examples*, column 3.
> **Crop:** the whole window, which is 16:10.
> **Alt:** The reader with the chapters of a small book at the left and the page Wiring beside them.
> **Caption:** The book at the end of this page, in the reader.

## Make the hub

A book is a [hub](pb:paperboat/concepts/hubs), a folder of notes. Press **New hub…** on the Start page, type `Rig guide`, and press **Create**.

## Plan the chapters

Begin with the contents. Press {kbd}`Ctrl N`, type `index`, and press {kbd}`Enter`: the note `index.md` is the first page of the book.

Press {kbd}`Ctrl A` twice, so that the whole note is selected, and paste this text over it:

````markdown
# Rig guide

How we work with the water tank in room 2.14. Read the first page before you switch anything on.

```toctree
[[before-you-start]]
[[rig/index]]
[[step-test]]
```
````

The block with the language `toctree` lists the pages of the book in reading order. Click the title, and it becomes a card, **Contents**. All three lines say *no such note*, because the pages don't exist yet.

Choose {menu}`Note > Create all missing`. Malachite makes the three notes, and the folder `rig` for the second one. **Files** shows them in the order of the list.

## Make a chapter with pages

*The rig* is a chapter with two pages in it. Open the folder `rig` in **Files**, click its `index.md`, press {kbd}`Ctrl A` twice, and paste:

````markdown
# The rig

A pump fills the tank, a valve drains it, and a sensor measures the level.

```toctree
[[tank-and-pump]]
[[wiring]]
```
````

Choose {menu}`Note > Create all missing` again. The two pages appear in the folder.

## Write the pages

Fill the four empty pages in the same way: click the note in **Files**, press {kbd}`Ctrl A` twice, and paste. First `before-you-start.md`:

```markdown
# Before you start

The pump breaks within a minute when it runs dry.

1. Fill the tank to 2 cm.
2. Check that the valve is open.
3. Switch on the amplifier, then the computer.
```

`tank-and-pump.md` has a table:

```markdown
# Tank and pump

## Sizes

| Part | Value |
| --- | --- |
| Tank | 25 cm high, 20 cm² at the bottom |
| Pump | 12 V, 2 l/min |
| Valve | 6 mm, always fully open |

## Care

- Use distilled water. Tap water leaves a crust on the sensor.
- Rinse the tank every Friday, because dust blocks the pump.
```

`wiring.md` has a warning in a frame, which Malachite calls a [[reference/note-syntax|callout]]:

```markdown
# Wiring

The pump is on output 1 of the amplifier, the level sensor on input 3.

> [!warning] Don't swap the two plugs
> The sensor takes 5 V, and output 1 gives 12 V.
```

And `step-test.md` links back to the first page:

```markdown
# Run a step test

1. Do the checks in [[before-you-start|Before you start]].
2. Set the level to 5 cm and wait 2 minutes.
3. Compare the overshoot with the last test. Under 10 % is fine.
```

Open the first `index.md` once more. The card now shows the titles: *Before you start*, *The rig*, *Run a step test*.

## Read the book

Press {kbd}`Ctrl K`, type `reader`, and choose **Open in reader**. The book opens in a window of its own. The contents at the left have numbers, and *Wiring* is page 2.2. **Previous** and **Next** at the foot of a page go through the book in order, and the search finds every word.

The reader follows what you write. Change a sentence in Malachite, and a moment later it has changed here.

## Export it as a website

1. Press {kbd}`Ctrl K`, type `export`, and choose **Export hub as a site…**.
2. Choose an empty folder outside the hub, for example `rig-guide-site` in your home folder.
3. Press **Open in browser** on the message *Exported the hub as a site*.

The folder has a web page for every note, and all they need to work:

```text
before-you-start.html
index.html
reader/
reader.css
reader.js
README.txt
rig/
step-test.html
```

Copy the folder to a web server, and the book is online. After a change, export again: Malachite remembers the folder and replaces the pages.

## Where to go from here

- Add a picture of the rig: drop the file on the page *The rig*.
- Give the book an icon of its own, under **Reader** in {menu}`Settings > Hub`.
- Put the book inside a page of a website you have. [[guides/share/publish-on-a-website|Publish on a website]] shows how.

## See also

- **Topics:** [[guides/organise/set-contents-order|Set the contents order]], [[guides/share/read-a-hub|Read a hub as a book]], [[guides/share/export-a-site|Export a hub as a website]]
- **Reference:** [[reference/reader-settings|Reader settings]], [[reference/site-export|Site export]]
