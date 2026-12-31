# The reader

Malachite's window is made for work: files, tabs, panels, and a note that takes your typing. The reader is made for reading. It shows a hub as a book, with the contents at the side, one page in the middle, and a search over all of it.

## One reader in three places

The same program shows a hub in Malachite, on a website and inside another web page. A hub therefore looks the same wherever somebody reads it:

![[diagrams/the-reader-1.diagram.svg]]

*The window reads the hub itself. A website is a copy, and a web page can show a part of it.*

| Place | What it shows | Good for |
| --- | --- | --- |
| [[guides/share/read-a-hub\|The reader's window]] | The hub as it is now. It follows when you save a note | Reading, and checking a book while you write it |
| [[guides/share/export-a-site\|An exported website]] | The hub as it was when you exported it | Readers who have no Malachite |
| [[guides/share/publish-on-a-website\|An element in a web page]] | A page or a chapter of an exported website | A guide inside the website of your project |

The documentation of the Paperboat apps is made in this way. Each guide is a hub, and this page is one of its notes. The pages that {kbd}`F1` opens in Malachite are an exported website too, on your own computer.

## Reading runs nothing

The reader never changes a hub and never runs code. A cell shows its code and the result of its last run, which is saved in the hub. Plots of data, flows and formulas are drawn from their files. On an exported website your readers can also zoom into a plot and measure in it; in the reader's window, and in a book shown inside another page, it is a still picture. Whoever reads your book needs neither Python nor Julia, and sees the numbers that you saw.

So the reader is as current as your last run. If you change a cell and don't run it, it stands there without a result. [[guides/run/run-cells#run-the-whole-note|Run the whole note]] before you give it to others.

## Who decides what

The hub decides on its title, its icon and its colour, on the order of the pages and the one it opens on, on the width of the text, and on the notes that aren't shown. It can also put up to three links into the bar, for example to a website or an address for questions.

The person who reads decides between light and dark, and which panels are open.

The settings of the hub are in {menu}`Settings > Hub > Reader`. There is no style sheet to write. The type, the tables and the callouts are the same in every hub, and somebody who has read one finds their way in the next.

## See also

- **Topics:** [[guides/share/read-a-hub|Read a hub as a book]], [[guides/organise/set-contents-order|Set the contents order]]
- **Concepts:** [[concepts/links-and-contents|Links and contents]]
- **Reference:** [[reference/reader-settings|Reader settings]], [[reference/site-export|Site export]]
