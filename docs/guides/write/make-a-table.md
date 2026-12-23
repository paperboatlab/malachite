# Make a table

A table sets out values in rows and columns. You fill it in the note, sort it, and paste rows into it from a spreadsheet.

## Start a table

Type `/table` on an empty line and press {kbd}`Enter`, or choose {menu}`Note > Insert table`. The new table has three columns, a header and two empty rows. Its first header is selected, so type to replace it.

| Key | Where it takes you |
| --- | --- |
| {kbd}`Tab` | The next cell |
| {kbd}`Shift Tab` | The cell before |
| {kbd}`Enter` | The cell below. In the last row it adds a row. |

A cell holds text, formulas and links, each on one line.

## Change it with the bar

A bar stands above the table while the cursor is in it.

> [!note] Picture: malachite-make-a-table-bar
> **Shows:** a table with the bar that changes it.
> **State:** a copy of the example Tank Lab; *Tank characterisation v2* open; the cursor in the cell `5` of the column *Setpoint [cm]*.
> **Crop:** the bar and the table.
> **Alt:** A table of three tests with a bar above it: add a row or a column, align, sort and header.
> **Caption:** The bar shows while the cursor is in the table.

| Control | What it does |
| --- | --- |
| **Row**, **Column** | Add one after the cell you are in |
| **Left**, **Center**, **Right** | Align the column. Press the same one again to clear it. |
| **Sort A–Z** | Sort the rows by this column. Numbers sort by size. Press it again for the other direction. |
| **Header** | Turn the header row on or off |
| **⋯** | Insert a row above or below, or a column left or right; delete a row, a column or the table; copy it for a spreadsheet |

Drag the edge of a column to make it wider. **Width: fit the text** in the **⋯** menu gives the width back to the table.

## Paste from a spreadsheet

Copy the cells in the spreadsheet, click the cell of the table where they should start, and paste. The cells fill from there, and the table grows where it is too small. *Pasted 4 × 3* tells you how many rows and columns came in.

For the other direction, choose **Copy as tab-separated** in the **⋯** menu and paste in the spreadsheet.

## What the file holds

The table is ordinary Markdown, with the columns lined up so that it also reads well as text:

```markdown
| Test | Setpoint [cm] | Overshoot |
| ---- | ------------: | --------: |
| 1    |             5 |     8.4 % |
| 2    |            10 |    11.2 % |
```

| Test | Setpoint [cm] | Overshoot |
| ---- | ------------: | --------: |
| 1    |             5 |     8.4 % |
| 2    |            10 |    11.2 % |

Type a vertical bar inside a cell as `\|`. That also goes for the bar in a link: `[[pump-check\|the check]]`.

## Tips

- For more than about twenty rows, keep the data in a CSV file and [[guides/write/add-pictures-and-files|show it in the note]]. A script can then read the same file.
- A table without a header has a header row of empty cells in the file.

## See also

- **Topics:** [[guides/write/add-pictures-and-files|Add pictures and files]], [[guides/write/write-equations|Write equations]]
- **Reference:** [[reference/note-syntax#tables|Tables in the note syntax]]
