# Draw a diagram

Draw boxes, decisions and arrows inside a note: the steps of a test, the parts of a rig, the way through a program. The drawing keeps its place in the text, and you can change it at any time.

![[diagrams/draw-a-diagram-1.diagram.svg]]

## Draw the steps of a test

1. Type `/diagram` on an empty line and press {kbd}`Enter`. A canvas opens in the note.
2. Choose **Box** and click on the canvas. Type `Fill to 40 cm` and press {kbd}`Ctrl Enter`.
3. Place a second box beside it and call it `Open the valve`.
4. Choose **Arrow** and drag from the first box to the second.
5. Choose **Decision** for a step that asks something, such as `Empty?`.
6. Press **Done**.

An arrow holds on to its two shapes: move one of them, and the arrow follows. An arrow that leads back to an earlier step goes round the shapes in between. Two shapes can have an arrow there and one back: the two lines run side by side, each with its words on the outer side. Double-click an arrow to write a word on it.

An empty canvas offers **Three steps**, which puts three joined boxes on it to start from.

![A canvas with a chain of boxes and a decision, one box selected, and bars with tools above it.](../../shots/malachite-draw-a-diagram-canvas-light.webp)

*The tools (1), the buttons that line shapes up (2), and **Done** (3) above the canvas.*

## The tools

| Tool | Key | What it does |
| --- | --- | --- |
| **Select** | {kbd}`V` | Select a shape or move it. {kbd}`Shift` with a click adds a shape; a drag over empty canvas takes all it covers. |
| **Box** | {kbd}`R` | Place a box |
| **Decision** | {kbd}`D` | Place a diamond |
| **Arrow** | {kbd}`A` | Drag from one shape to another |
| **Label** | {kbd}`T` | Place words without a frame |

A shape grows with its words, and {kbd}`Enter` starts another line in it.

## Line the shapes up

Shapes snap to a grid and to each other's edges and centres while you move them. To put several in order, select them and use the buttons beside the tools:

- **Left**, **Centres**, **Right**, **Tops**, **Middles** and **Bottoms** align two or more shapes.
- **Across** and **Down** space three or more evenly.

## Change a drawing

Double-click the drawing in the note, or point at it and press **Edit**. **Cancel** leaves it as it was.

To give the drawing a caption, write it in italics on the next line of the note, as you do [[guides/write/add-pictures-and-files#give-a-picture-a-caption|for a picture]].

## Save a drawing

**Done** writes the drawing, or **Save** where you opened its file by itself. Malachite never writes it by itself. Until you press one of them you can look at other files: the drawing waits, and its tab is marked. When you close the tab, the hub or the window, Malachite asks *Save changes to drain-test-1.diagram.svg?*.

The file may change under your hands, in another window or in a [[guides/share/work-in-a-shared-hub|shared hub]]:

| While you draw, somebody | What happens |
| --- | --- |
| Renames the file | The drawing stays open, and **Done** writes it under the new name |
| Moves it to the trash | The drawing stays open. **Done** says that the file isn't found, and writes nothing. [[guides/organise/manage-files#get-back-a-deleted-file\|Restore it]] and press **Done** again, or choose {menu}`File > Save as…` |
| Changes it and saves | **Done** asks which of the two stays |

That question is *drain-test-1.diagram.svg changed on disk*. **Load from disk** takes their drawing. **Keep mine** saves yours over it, and theirs stays in the versions of the file. **Not now** saves neither, and Malachite asks again when you save. When you haven't drawn anything, their drawing shows without a question.

## Turn a Mermaid chart into a drawing

A `mermaid` code block shows its source. If it holds a flow chart, press **Convert to a drawing** on it: Malachite draws the same boxes and arrows, and you go on by hand.

## Where the drawing is kept

A drawing is a picture file, `diagrams/<note>-1.diagram.svg` in the folder of the note, and the note embeds it. Any program that shows SVG pictures can show it. Open the file from **Files** to edit it by itself; there the button is **Save**.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The drawing can only be looked at | The note is [[guides/organise/seal-a-note\|sealed]], it belongs to an example, or the drawing has more than 5000 shapes. |
| An arrow runs through a shape or along another arrow, or its words are half hidden | The drawing was last saved by an older Malachite. Press **Edit** and then **Done**: every arrow is drawn anew, round the shapes and beside the other arrows. Words that still have too little room get it when you drag the two shapes further apart. |
| Malachite can't read the drawing | Another program changed the file. **Start over (keeps a backup)** begins an empty one and keeps the old file beside it. |

## See also

- **Topics:** [[guides/write/add-pictures-and-files|Add pictures and files]], [[guides/write/edit-a-note|Edit a note]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]], [[reference/embeds|Embeds]]
