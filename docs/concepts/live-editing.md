# Live editing

In a [[guides/share/share-a-hub|shared hub]], several people write in the same note at the same time. Each sees the words, the cursor and the selection of the others while they happen.

## One computer keeps the note

The hub stays on the computer that shares it, and so does the note. The browser of each person sends what is typed there. Malachite on that computer puts all changes into one order and sends them to everybody, so all windows end up with the same text.

![[diagrams/live-editing-1.diagram.svg]]

*Changes go to the computer that shares the hub, and from there to the others and into the file.*

Suppose the note says:

> The level settles at 5 cm.

Mei types `.2` behind the 5. At the same moment Tomas types ` after 38 s` behind *cm*. A moment later both read:

> The level settles at 5.2 cm after 38 s.

Neither had to wait or to save. {kbd}`Ctrl Z` takes back your own words only, so Tomas can undo *after 38 s*, and the *.2* stays.

## The note stays a file

What people type is in the Markdown file about a second later. Other programs can go on using the file. If a script adds a line to it, the line appears in the note, in all windows, beside what is being typed.

There is one limit. A program that changes more than 100,000 characters of a note at once wins over the words typed at that moment. Those are then in **Versions** only.

## What happens to words that lose their place

A block that somebody moves takes along what another is typing in it: when Mei moves a paragraph while Tomas types in it, the new words move with it.

Two people can also get in each other's way: one deletes a paragraph while the other is writing in it. The deletion counts. Malachite says *Some of your words are not in the note* and keeps a copy of them in **Versions**.

When a connection breaks, you go on typing. The words wait in your browser, and they are sent when the connection is back. They then take their place in the text as it is by then.

## When sharing begins or ends

`paperboat share` can start and stop while you have a note open. Your window goes along: it saves what you have typed, and from then on the note belongs to everybody who writes in it. When the sharing ends, you go on alone. No word is lost either way. Only {kbd}`Ctrl Z` begins anew with the sharing, and leaves alone what you typed before.

## Alone in your hub

Live editing belongs to shared hubs. In a hub that you don't share, Malachite compares lines instead. If another program changed a line that you changed too, [[guides/write/edit-a-note#when-the-file-changes-elsewhere|a dialog asks]] which one stays.

Notes above 8 MB aren't edited together either. They are saved like any other file, and the others see a change once it is saved.

## See also

- **Topics:** [[guides/share/work-in-a-shared-hub|Work in a shared hub]], [[guides/share/share-a-hub|Share a hub]]
- **Concepts:** [[concepts/history-and-sealing|History and sealing]]
