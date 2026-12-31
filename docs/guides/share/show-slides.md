# Show a note as slides

Look at a note one slide after the other, with its pictures and plots, present it on the whole screen or export it, for a meeting at the bench or a talk about a result. You write no second file: a line of three dashes says where the next slide begins.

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

![Three slides one below the other, the middle one with a list at the left and a photo of a tank at the right.](../../shots/malachite-show-slides-view-light.webp)

*Each part between two lines of dashes is a slide. The foot has **Present**, **Export…** and **Slide settings…**.*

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

Drag a block to another place on its slide, and what stands there moves out of the way. Text and pictures are taken anywhere on them. A plot, a 3D model, a cell or another block that answers the pointer is taken by its edge, where the pointer turns into a cross of arrows and the block gets an outline. With a finger, hold on the block and then drag. To make a block larger or smaller, drag the corner that shows under the pointer.

![A slide with a grid of cells, some of them lit where a photo will go.](../../shots/malachite-show-slides-arrange-light.webp)

*The lit cells show where the block goes when you let go.*

The arrow keys move the block that has the keyboard, which {kbd}`Tab` reaches. {kbd}`Ctrl Z` takes back one move or size after the other while the slides show, and {kbd}`Ctrl Shift Z` does it again. To give up what you arranged on a slide, right-click the slide and choose **Arrange by itself**.

Malachite knows an arranged slide by its words, and else by its number in the note. So the arrangement stays when the slide moves to another number, and after a corrected word. After both, the slide arranges itself again, as it does when you add a block to it or take one away. A sealed note and an example can't be arranged.

## Present the slides

Point at the foot and press **Present**, or choose {menu}`View > Present`. One slide at a time fills the screen, on black. From the slides, the talk starts at the slide in the middle; from the note, at the first one.

| Key | What it does |
| --- | --- |
| {kbd}`Right`, {kbd}`Space`, {kbd}`PageDown` | The next slide |
| {kbd}`Left`, {kbd}`PageUp` | The slide before |
| {kbd}`Esc` | Ends the talk. The slides stand where it ended |

A presenter's remote moves through the slides as {kbd}`PageDown` and {kbd}`PageUp` do. Plots, 3D models and cells stay live, so you can zoom into a result or run a cell while people watch. In a field of a slide the arrows and {kbd}`Space` type and move in the field; {kbd}`PageDown` and {kbd}`PageUp` still change the slide.

![A slide with a plot of a rising level on a black screen, and a small bar with arrows under it.](../../shots/malachite-show-slides-present-light.webp)

*The pointer and the bar go after two seconds without a movement, and come back when you move.*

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

![A window with a sample slide and four sizes of text to choose from.](../../shots/malachite-show-slides-settings-light.webp)

*The slide above the choices shows each change as you make it.*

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

Hand the slides out, or send them to somebody who has no Malachite. Point at the foot and press **Export…**, or press {kbd}`Ctrl K` and choose **Export slides as PDF…**. The window **Export the slides** has **PDF** and **HTML** at the left, and the **Name** and the **Folder** at the right. The file gets the name of the note and goes into the note's folder, unless you type something else. An empty **Folder** is the top of the hub. Press **Export**.

| Kind | What you get |
| --- | --- |
| **PDF** | One page for each slide, in the slide's shape. Plots, 3D models and the output of cells are pictures in it, and a video is an empty box |
| **HTML** | One file that opens in any browser without a connection, with the slides one below the other. Plots zoom and 3D models turn in it, and no code runs |

In both, a slide looks as it does in the window: its blocks where you put them, its background, footer and number, and its code in the colours of your editor. A cell is its code and the output of its last run, so [[guides/run/run-cells|run it]] first. The HTML file takes along the pictures, the 3D models and the data of the plots, up to the [[guides/share/export-a-note#what-is-in-the-file|limits of an exported note]], so whoever gets it can read that data.

When the folder has a file of this name, the button says **Replace**, and the old file goes to the trash. In a browser tab, a PDF comes from the browser's print window, so Malachite asks for no name or folder: choose to save it as a PDF there. A guest of a shared hub gives no folder and gets the file as a download.

**Export…** is grey while something on the slides doesn't fit or is missing. Point at it for the list *Before it can be exported*, and click a line to go there. [Check that everything fits](#check-that-everything-fits) says what to do.

## See also

- **Topics:** [[guides/write/edit-a-note|Edit a note]], [[guides/see-results/show-a-results-file|Show a results file]], [[guides/share/export-a-note|Export a note]]
- **Reference:** [[reference/note-syntax#separators|Separators]], [[reference/formats|File formats]]
