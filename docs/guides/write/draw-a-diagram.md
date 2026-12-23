# Draw a diagram

Use this for a quick block or flow drawing inside a note.

> [!note] Picture: malachite-draw-a-diagram-canvas
> **Shows:** a diagram on its canvas, one box selected.
> **State:** a copy of the example Tank Lab; *Tank characterisation v2* open; its diagram clicked and **Edit** pressed; the box *Step and record* selected.
> **Labels:** 1 the tools, 2 the align keys, 3 **Save**.
> **Crop:** the canvas with its two bars.
> **Alt:** A canvas with a chain of boxes and a decision, one box selected, and bars with tools above it.
> **Caption:** The canvas of a diagram.

1. Type `/` and choose **Diagram**.
2. Press {kbd}`R` for a box, or {kbd}`D` for a decision, and place it.
3. Double-click a shape and type its words.
4. Press {kbd}`A` and drag from a shape's dot to another shape.
5. Press {kbd}`Esc`, or click away.

The drawing is a file, `diagrams/<note>-<number>.diagram.svg`, that any picture viewer shows.

## Variations

- **Align:** select several shapes, then align them. With three or more, **Spread evenly** works too.
- **From Mermaid:** a Mermaid block that is a flow chart can be converted to a drawing.
- **As a file:** open the `.diagram.svg` from Files to draw on it.
- **Edit:** double-click the drawing, or press **Edit**.
- **Arrows** start at a shape's dot and snap to another. Shapes snap to an 8 px grid and to each other's edges and centres.
- **Select several:** drag on empty canvas, or {kbd}`Shift` click.
- **Words** in a shape take several lines; the shape grows. {kbd}`Ctrl Enter`, {kbd}`Esc` or a click away ends.

## If it doesn't work

- **The drawing is view only:** it has more than 5000 shapes, or the note is sealed or an example.

## See also

- [[reference/shortcuts|Shortcuts]]: the canvas keys.
