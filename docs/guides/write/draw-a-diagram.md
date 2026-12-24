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

An arrow holds on to its two shapes: move one of them, and the arrow follows. Double-click an arrow to write a word on it.

An empty canvas offers **Three steps**, which puts three joined boxes on it to start from.

> [!note] Picture: malachite-draw-a-diagram-canvas
> **Shows:** a diagram on its canvas, one box selected.
> **State:** a copy of the example Tank Lab; *Tank characterisation v2* open; its diagram clicked and **Edit** pressed; the box *Step and record* selected.
> **Labels:** 1 the tools, 2 the buttons that align, 3 **Done**.
> **Crop:** the canvas with its two bars.
> **Alt:** A canvas with a chain of boxes and a decision, one box selected, and bars with tools above it.
> **Caption:** The canvas of a diagram.

## The tools

| Tool | Key | What it does |
| --- | --- | --- |
| **Select** | {kbd}`V` | Select a shape or move it. {kbd}`Shift` with a click adds a shape; a drag over empty canvas takes all it covers. |
| **Box** | {kbd}`R` | Place a box |
| **Decision** | {kbd}`D` | Place a diamond |
| **Arrow** | {kbd}`A` | Drag from one shape to another |
| **Label** | {kbd}`T` | Place words without a frame |

The letters work after a click on the canvas. A shape grows with its words, and {kbd}`Enter` starts another line in it.

## Line the shapes up

Shapes snap to a grid and to each other's edges and centres while you move them. To put several in order, select them and use the second bar:

- **Left**, **Centres**, **Right**, **Tops**, **Middles** and **Bottoms** align two or more shapes.
- **Across** and **Down** space three or more evenly.

## Change a drawing

Double-click the drawing in the note, or point at it and press **Edit**. **Cancel** leaves it as it was.

## Turn a Mermaid chart into a drawing

A `mermaid` code block shows its source. If it holds a flow chart, press **Convert to a drawing** on it: Malachite draws the same boxes and arrows, and you go on by hand.

## Where the drawing is kept

A drawing is a picture file, `diagrams/<note>-1.diagram.svg` in the folder of the note, and the note embeds it. Any program that shows SVG pictures can show it. Open the file from **Files** to edit it by itself; there the button is **Save**.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A letter such as {kbd}`R` is typed into the note | The cursor is still in the text. Click the canvas first, or choose the tool with the mouse. |
| The drawing can only be looked at | The note is [[guides/organise/seal-a-note\|sealed]], it belongs to an example, or the drawing has more than 5000 shapes. |
| Malachite can't read the drawing | Another program changed the file. **Start over (keeps a backup)** begins an empty one and keeps the old file beside it. |

## See also

- **Topics:** [[guides/write/add-pictures-and-files|Add pictures and files]], [[guides/write/edit-a-note|Edit a note]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]], [[reference/embeds|Embeds]]
