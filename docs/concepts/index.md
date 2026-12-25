# Concepts

What the words mean, and why Malachite works the way it does.

You can use Malachite without reading these pages. They help when something behaves in a way you didn't expect: why a cell still knows a deleted variable, why a link opens another note than you thought, or what is left when you delete a file.

| Word | What it means |
| --- | --- |
| **Hub** | A folder with the files of one piece of work. Malachite always works in one |
| **Note** | A Markdown file in the hub, with text, formulas, pictures and code |
| **Embed** | Another file shown inside a note: a plot, a flow, a script, a second note |
| **Cell** | Code in a note that runs there. Its output stands below it |
| **Session** | The running Julia or Python that executes the cells and remembers their variables |
| **Contents** | Lists of links that give the notes a reading order |
| **Version** | All files of the hub as they were at one moment |
| **Seal** | A mark on a note that is final. Malachite changes nothing in it any more |
| **Reader** | The window, or the website, that shows a hub as a book |

## Topics

```toctree hidden
[[concepts/hubs-and-files]]
[[concepts/links-and-contents]]
[[concepts/cells-and-sessions]]
[[concepts/history-and-sealing]]
[[concepts/live-editing]]
[[concepts/the-reader]]
```

- [[concepts/hubs-and-files|Hubs and files]]: what is in the folder, and what you lose if you delete a part of it
- [[concepts/links-and-contents|Links and contents]]: how a link finds its file, and where the order of the notes comes from
- [[concepts/cells-and-sessions|Cells and sessions]]: where code runs, what it remembers, and what it can reach
- [[concepts/history-and-sealing|History and sealing]]: what is kept of every file, and what a seal says about a note
- [[concepts/live-editing|Live editing]]: what happens when two people write in the same line
- [[concepts/the-reader|The reader]]: what the book shows of a hub, and what it leaves out

## Related information

- [Concepts in the Paperboat guide](pb:paperboat/concepts/index): hubs, packages, runtimes and sessions in all apps
