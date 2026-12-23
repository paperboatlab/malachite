# Write equations

Write formulas in LaTeX, in a sentence or on a line of their own. The note draws them as you type.

## Put a formula in a sentence

Type `$`. A small field opens at the cursor. Write the formula in it; the drawn one shows below while you type.

```latex
v = \sqrt{2 g h}
```

Press {kbd}`Enter`, and the formula stands in your sentence: the water leaves with the speed $v = \sqrt{2 g h}$.

If you wanted a dollar sign, press {kbd}`Esc` while the field is empty.

## Give an equation its own line

Type `/eq` on an empty line and press {kbd}`Enter`. The block has the LaTeX above and the drawn equation below it. This is the level in the tank of the [[tutorials/lab-report|lab report]]:

```latex
A \frac{dh}{dt} = -a \sqrt{2 g h}
\qquad\Rightarrow\qquad
\sqrt{h(t)} = \sqrt{h_0} - \frac{a}{A}\sqrt{\frac{g}{2}}\; t
```

$$
A \frac{dh}{dt} = -a \sqrt{2 g h}
\qquad\Rightarrow\qquad
\sqrt{h(t)} = \sqrt{h_0} - \frac{a}{A}\sqrt{\frac{g}{2}}\; t
$$

{kbd}`Esc`, an arrow key at the edge, or a click outside the block closes it.

## Change a formula

Click it. Its LaTeX opens again, in the field or in the block.

> [!note] Picture: malachite-write-equations-edit
> **Shows:** a formula being edited, with the drawn formula below its text.
> **State:** a copy of the example Tank Lab; *Step response at 5 cm* open; the formula under *Model* clicked, so that its text shows.
> **Crop:** the formula and the paragraph above it.
> **Alt:** The text of a formula in LaTeX, and the formula as the note draws it.
> **Caption:** Click a formula to edit its text.

## Forms you often need

| You write | You get |
| --- | --- |
| `\frac{K}{T s + 1}` | $\frac{K}{T s + 1}$ |
| `\dot{x} = A x + B u` | $\dot{x} = A x + B u$ |
| `\int_0^t e(\tau)\,d\tau` | $\int_0^t e(\tau)\,d\tau$ |
| `\lVert x \rVert_2` | $\lVert x \rVert_2$ |
| `x_{k+1}, \hat{x}, \bar{x}` | $x_{k+1}, \hat{x}, \bar{x}$ |
| `\begin{bmatrix} 1 & T \\ 0 & 1 \end{bmatrix}` | $\begin{bmatrix} 1 & T \\ 0 & 1 \end{bmatrix}$ |
| `20\,\mathrm{cm^2}` | $20\,\mathrm{cm^2}$ |

Formulas are drawn by KaTeX. Its [list of functions](https://katex.org/docs/supported.html) has every symbol.

## In the file

A formula in a sentence stands between single dollar signs, one on its own line between double ones:

```markdown
The water leaves with the speed $v = \sqrt{2 g h}$.

$$
A \frac{dh}{dt} = -a \sqrt{2 g h}
$$
```

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The formula shows as red text | A brace is missing, or KaTeX doesn't know one of the commands. Point at the red text to read which. |
| Words between two prices became a formula | The note was written elsewhere, with plain dollar signs. Put a backslash before each one: `\$5`. |

## See also

- **Topics:** [[guides/write/edit-a-note|Edit a note]], [[guides/write/make-a-table|Make a table]]
- **Reference:** [[reference/note-syntax|Note syntax]]
