# Write an algorithm

Write the steps of a method as a paper prints them: numbered lines, a line down the side of every loop, formulas in italics. People can follow it whatever language they program in. It is there to be read, so nothing in it runs.

```algorithm
Algorithm: Find the valve opening
Input: the wanted flow q, a tolerance tol
Output: the opening x, from 0 to 1

a <- 0
b <- 1
while b - a > tol
  x <- (a + b) / 2
  set the valve to x and measure the flow f
  if f < q  // too little
    a <- x
  else
    b <- x
return x
```

## Type the steps

You write an algorithm in a card that has a field for each part of a step. The keyboard is enough for all of it. These steps make the algorithm above. Press {kbd}`Enter` after every line that you type:

1. Type `/algorithm` on an empty line. The card opens in the note.
2. Type the title, `Find the valve opening`. In **Input** type `the wanted flow q, a tolerance tol`, and in **Output** `the opening x, from 0 to 1`.
3. Type `a <- 0`, the first step, and `b <- 1`, the second. The arrow `<-` moves the cursor to the field for the value.
4. Type `while b - a > tol`. What you type next stands inside the loop.
5. Type `x <- (a + b) / 2`, and then `set the valve to x and measure the flow f`. A step can be a sentence.
6. Type `if f < q // too little`. The words after `//` become a remark at the end of the line.
7. Type `a <- x`, and press {kbd}`Enter` once more. In an empty step, this key leads out of the choice.
8. Type `else`, and then `b <- x`. Press {kbd}`Enter` twice more: out of the choice, and out of the loop.
9. Type `return x`, and press {kbd}`Esc` this time. The card closes, and the note shows the algorithm.

A step that you began by mistake goes away with {kbd}`Backspace`, as long as it is empty.

## The kinds of steps

What you type makes the kind of the step:

| Type | The step |
| --- | --- |
| `x <- 0` | Gives a value to a name |
| `for i from 1 to n` | Repeats once for every number |
| `for each v in V` | Repeats once for every item |
| `while h < 40` | Repeats as long as this is true |
| `repeat until h >= 40` | Repeats at least once, until this is true |
| `if h > 40`, `else if h > 35`, `else` | Takes one of several ways |
| `return h` | Ends with this result |
| Any other words | Says in a sentence what to do |

## Change an algorithm

Click the line that you want to change, and the card opens there. **Done**, {kbd}`Esc` or a click beside the card closes it.

![A card with fields for the title, the input, the output and every step of an algorithm, and a row of kinds of steps below them.](../../shots/malachite-write-an-algorithm-card-light.webp)

*The dots that move a step (1), its kind (2), a remark (3), the kinds of steps to add (4), and **Done** (5).*

| In the card | What it does |
| --- | --- |
| The dots before a number | Drag them to move the step. All steps inside it go along, and an `if` takes its `else` with it. While you hold it, {kbd}`Esc` cancels the move. |
| The first word of a step, such as **while**, or the arrow **←** | Makes it another kind of step. What you wrote in it stays. |
| **▷** at the end of a line | Adds a remark. In the title, **Input** and **Output**, type `//` for one |
| **×** beside it | Removes the step and everything inside it |
| **+ step** | Adds a step at the end of the loop, or of the algorithm |
| **set**, **do**, **for each** and the others below the steps | Add a step of that kind after the one you were in. You can also drag them to a place. |

The keyboard can move a step too. {kbd}`Shift Tab` takes you back from the first field to the dots. The arrow keys then move the step:

| Key | Where the step goes |
| --- | --- |
| {kbd}`Up`, {kbd}`Down` | Past the step above or below it |
| {kbd}`Left` | Out of the loop or choice it is in |
| {kbd}`Right` | Into the loop or choice above it |

## Write formulas

You type a formula with the signs on your keyboard. No LaTeX is needed:

| Type | You see |
| --- | --- |
| `x_1`, `x_(i+1)` | $x_1$, $x_{i+1}$ |
| `x^2` | $x^2$ |
| `a * b` | $a \cdot b$ |
| `<=`, `>=`, `!=` | $\le$, $\ge$, $\ne$ |
| `alpha`, `Delta` and the other Greek letters | $\alpha$, $\Delta$ |
| `inf` | $\infty$ |

A name that stands in a formula is in italics in the sentences as well, like *x* and *f* in the fifth step above. To keep a word upright, put it in quotes, as in `"open"`. The quotes don't show.

A link works here as in any text: `[[pump-check]]` in a step leads to that note.

## Link to an algorithm

An algorithm with a title can be linked to and shown in a note, as a heading can. Write the title after `#`:

```markdown
[[#Find the valve opening]]
[[bisection#Find the valve opening]]
![[bisection#Find the valve opening]]
```

| You write | The note shows |
| --- | --- |
| `[[#Find the valve opening]]`, in the note of the algorithm | *Algorithm 1*, its number. It stays right when you add an algorithm above it |
| `[[bisection#Find the valve opening]]`, in another note | A link that reads *bisection › Find the valve opening* |
| `![[bisection#Find the valve opening]]` | The algorithm itself. It counts from 1 there, whatever its number is in *bisection* |

Type `[[bisection#`, and the list offers the titles of its algorithms with its headings. A heading with the same words comes before an algorithm. An algorithm without a title has no name to point to.

## Write with others

In a [[guides/share/work-in-a-shared-hub|shared hub]], several people can write in one algorithm at the same time, even in one field. Everybody sees the others' cursors, and nothing that anybody types is lost. When Mei moves a step while Tomas types in it, the words go along with the step. {kbd}`Ctrl Z` takes back only what you did yourself.

![The card of an algorithm, with the cursor and the pointer of a second person, Tomas, in blue.](../../shots/malachite-write-an-algorithm-people-light.webp)

*The window of Mei. The blue cursor in step 6 and the pointer with the name are those of Tomas.*

## What readers see

The [[concepts/the-reader|reader]], an [[guides/share/export-a-site|exported website]] and a [[guides/share/export-a-note|note exported as HTML]] show the algorithm as the note does. The number counts the algorithms of the note, so the second one is *Algorithm 2*. For a screen reader it is a heading and a list of steps.

In the file, the algorithm is a code block with a line for each step. Other programs show these lines as they are. To type them yourself, begin with ```` ```algorithm ```` and {kbd}`Enter` on an empty line, or move the cursor into an algorithm with the arrow keys. [[reference/note-syntax#algorithms|Note syntax]] has their form.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A step shows **…** | A part of it is still empty. Click the line and fill it in. |
| A click opens no card | The note is [[guides/organise/seal-a-note\|sealed]], or it belongs to an example. |

## See also

- **Topics:** [[guides/write/write-equations|Write equations]], [[guides/write/draw-a-diagram|Draw a diagram]], [[guides/run/run-cells|Run cells]]
- **Reference:** [[reference/note-syntax|Note syntax]], [[reference/shortcuts|Keyboard shortcuts]]
