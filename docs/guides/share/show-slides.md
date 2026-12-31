# Show a note as slides

Look at a note one slide after the other, with its pictures and plots, or present it on the whole screen, for a meeting at the bench or a talk about a result. You write no second file: a line of three dashes says where the next slide begins.

## Cut the note into slides

Type `---` on an empty line where the next slide begins. Malachite draws it as a line across the note. This note has three slides:

```markdown
# Level control review

Mei, bench 2

---

## The rig

- Setpoint from 0 to 5 cm
- Pump limited to 60 %

![[tank-rig.jpg]]

---

## One run

![[fill-test.pbr]]
```

What stands above the first `---` is the first slide. A line inside a callout or a quote doesn't cut. When you write the file in another program, leave an empty line above `---`, or Markdown reads the words above it as a heading. `***` and `___` cut as well.

## Look at the slides

Press **Slides** beside **Seal…**, above the note. The button is grey as long as the note has no line that cuts it. The slides stand one below the other: scroll, or press {kbd}`PageDown`. The foot says which one is in the middle, such as *2 of 3*.

> [!note] Picture: malachite-show-slides-view
> **Shows:** the note *Level control review* as slides: the slide *The rig* in the middle, a list beside a photo of the tank, with part of the title slide above and of the next slide below.
> **State:** the example Tank Lab copied to a folder `tank-lab`, with a note `Level control review.md` as written under *Cut the note into slides*. The example has `tank-rig.jpg`; copy `fill-test.pbr` in from the guide's `guides/see-results/`. The note shows as slides, scrolled so that slide 2 is in the middle. Pointer on the foot.
> **Crop:** the note, with its path above it and the foot.
> **Alt:** Three slides one below the other, the middle one with a list at the left and a photo of a tank at the right.
> **Caption:** Each part between two lines of dashes is a slide. The foot has **Present** and **Slide settings…**.

You can't type on a slide. Double-click a block to go to its words in the note, or press **Slides** again to see the whole note. While the slides show, **Edit source**, **Find** and the text size of the note are off.

Plots, 3D models and cells stay live on a slide: you zoom into a plot and measure in it, turn a model and run a cell. A double click inside one of them is its own; to go to its words, double-click its edge. A slide shows no properties.

## How a slide is laid out

Malachite arranges each slide by what stands on it, until you move something yourself.

| On the slide | Where it stands |
| --- | --- |
| Headings alone | In the middle, as a title slide |
| Headings and text | The headings at the top, the text below them |
| Text and one picture, plot or other file | Side by side, under the headings |
| Several pictures, plots or files | Side by side, under the text |

A plot, a picture, a 3D model and a cell are drawn as large as their place allows.

## Move and resize blocks

Drag a block to another place on its slide. Text and pictures are taken anywhere on them. A plot, a 3D model, a cell or another block that answers the pointer is taken by its edge, where the pointer turns into a cross of arrows and the block gets an outline. With a finger, hold on the block and then drag. To make a plot, a file or a cell larger or smaller, drag the corner that shows under the pointer.

> [!note] Picture: malachite-show-slides-arrange
> **Shows:** the slide *The rig* while the photo is dragged by the pointer, with the cells of the slide's grid showing.
> **State:** as `malachite-show-slides-view`, slide 2 in the middle; the photo held and moved two cells down and left, not let go.
> **Crop:** the one slide.
> **Alt:** A slide with a grid of cells, and a photo half way to its new place.
> **Caption:** The cells show while you drag. The block snaps to them when you let go.

The arrow keys move the block that has the keyboard, which {kbd}`Tab` reaches. {kbd}`Ctrl Z` takes back one move or size after the other while the slides show, and {kbd}`Ctrl Shift Z` does it again. To give up what you arranged on a slide, right-click the slide and choose **Arrange by itself**.

Malachite finds an arranged slide again by its words, so the slide keeps its arrangement when you move it in the note, and after a corrected word. When you add a block to it or take one away, the slide arranges itself again. A sealed note and an example can't be arranged.

## Present the slides

Point at the foot and press **Present**, or choose {menu}`View > Present`. One slide at a time fills the screen, on black. From the slides, the talk starts at the slide in the middle; from the note, at the first one.

| Key | What it does |
| --- | --- |
| {kbd}`Right`, {kbd}`Space`, {kbd}`PageDown` | The next slide |
| {kbd}`Left`, {kbd}`PageUp` | The slide before |
| {kbd}`Esc` | Ends the talk. The slides stand where it ended |

A presenter's remote moves through the slides as {kbd}`PageDown` and {kbd}`PageUp` do. Plots, 3D models and cells stay live, so you can zoom into a result or run a cell while people watch. In a field of a slide the arrows and {kbd}`Space` type and move in the field; {kbd}`PageDown` and {kbd}`PageUp` still change the slide.

> [!note] Picture: malachite-show-slides-present
> **Shows:** the third slide, *One run*, as the presentation shows it: the slide on black, its plot, and the small bar with **Previous slide**, *3 of 3*, **Next slide** and **Esc**.
> **State:** as `malachite-show-slides-view`; **Present** pressed, moved to slide 3, the pointer just moved so that the bar shows.
> **Crop:** the whole screen.
> **Alt:** A slide with a plot of a rising level on a black screen, and a small bar with arrows under it.
> **Caption:** The pointer and the bar go after two seconds without a movement, and come back when you move.

The talk is on the screen that the window is on, so move the window to the projector first. Lines that are meant for you, such as *No room*, don't show in it.

## Check that everything fits

A slide is one page, and Malachite doesn't shrink its words to make them fit, so a long list or many plots may not. The slide then says what it lacks, such as *No room: 1 block not shown*. A number on the **Slides** button counts what there is to look at, also while you write in the note. Point at the button for the list, and click a line of it to go to the place.

| The list says | What to do |
| --- | --- |
| *Slide 2: text doesn't fit* | Write less, cut the slide in two with another `---`, or choose a smaller **Body size** |
| *Slide 2: a cell doesn't fit* | The code or its result is too long or too wide. Shorten it, or give the cell a slide of its own |
| *Slide 2: drain.csv doesn't fit* | Give the file a slide with less on it |
| *Slide 3: tank-rig.jpg isn't there* | The hub has no file of this name. [[guides/write/add-pictures-and-files\|Add it]], or change the line in the note |
| *Slide 4 is empty* | Two lines stand with nothing between them. Delete one |

## Change how the slides look

With the slides showing, point at the foot and press **Slide settings…**. What you choose holds for all slides of this note, and shows at once on the slide at the top of the window.

> [!note] Picture: malachite-show-slides-settings
> **Shows:** the **Slide settings** window on **Text**: the groups **Page**, **Text** and **Footer** at the left, the slide *The rig* as a sample, and **Body size** with **Small**, **Medium**, **Large** and **Custom**.
> **State:** as `malachite-show-slides-view`; **Slide settings…** open over slide 2, **Text** chosen, **Medium** selected.
> **Crop:** the window.
> **Alt:** A window with a sample slide and four sizes of text to choose from.
> **Caption:** The slide above the choices shows each change as you make it.

| Setting | What you choose |
| --- | --- |
| **Page > Aspect ratio** | **4:3**, **16:10** or **16:9**, which a new note has |
| **Page > Background** | **Paper**, **Mint** or **Dark**. The slides keep it whatever the theme of the window is |
| **Text > Body size** | **Small**, **Medium**, which a new note has, **Large**, or **Custom**, a size from 14 to 64 px on a slide that is 720 px high |
| **Footer > Text** | A line at the foot of the slides, such as *Control lab, December 2026* |
| **Footer > Slide number** | The number of the slide, at the right of the foot |

**Body size** is the size of every word that is no heading and no code: paragraphs, lists, tables, equations, callouts, algorithms and the line under a picture. A slide of headings alone has no footer. In a sealed note and in an example you can look at the settings but not change them.

The settings and what you arranged aren't words of the note. Malachite keeps them in the hub, in `.paperboat/malachite/slides/`, in a file named after the note's `id`, so they stay when you rename or move the note, and whoever has the hub has them. A note without an `id` gets one with your first change.

## Export the slides

Hand the slides out, or send them to somebody who has no Malachite. Point at the foot and press **Export…**, or press {kbd}`Ctrl K` and choose **Export slides as PDF…**. The window **Export the slides** has **PDF** and **HTML** at the left, and the **Name** and the **Folder** at the right. The file gets the name of the note and goes beside it, unless you type something else. Press **Export**.

| Kind | What you get |
| --- | --- |
| **PDF** | One page for each slide, in the slide's shape. Plots, 3D models and the output of cells are pictures in it |
| **HTML** | One file that opens in any browser without a connection. Plots zoom and 3D models turn in it, and no code runs |

In both, a slide looks as it does in the window, with its blocks where you put them. When the folder has a file of this name, the key says **Replace**, and the old file goes to the trash. In a browser tab, a PDF comes from the browser's print window: choose to save it as a PDF there. A guest of a shared hub downloads the file.

**Export…** is grey while something on the slides doesn't fit or is missing. Point at it for the list, the same as on **Slides**.

## See also

- **Topics:** [[guides/write/edit-a-note|Edit a note]], [[guides/see-results/show-a-results-file|Show a results file]], [[guides/share/export-a-note|Export a note]]
- **Reference:** [[reference/note-syntax#separators|Separators]], [[reference/formats|File formats]]
