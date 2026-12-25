# History and sealing

The history answers the question *how was it before?* Malachite keeps the earlier versions of all your files, without being asked. A seal answers the question *is it still what I signed?* You put it on one note, when its text is final.

## A version is a moment of the whole hub

Malachite makes a version when you save with {kbd}`Ctrl S`, go to another note or close the hub, and when nothing has changed for two minutes. It holds every file of the hub as it was at that moment. The list **Versions** beside a note shows only those in which this note changed.

Each version names who made it. This is the hub *Step tests*, in which two people wrote:

```text
$ paperboat hub history "Step tests"
VERSION        WHEN               WHO     WHAT
f7ffc83143aa   2026-12-24 22:18   Tomas   Edited settling.md
c3167563e9fa   2026-12-24 22:18   Mei     Edited settling.md
6bc26e402222   2026-12-24 22:17   Mei     Added 2 files: hub.toml, settling.md
```

A restored version is a new version on top, so going back never removes anything, not even the step you went back from.

## The history travels with the hub

The versions are kept in Paperboat's own folder on your computer, outside the hub. For your other computers, Malachite also writes them into the hub, in one file for each computer. When you open the hub on another computer, Malachite takes in the files of all the others:

![[diagrams/history-and-sealing-1.diagram.svg]]

*Each computer writes its own file and reads those of the others.*

Two computers never write the same file, so a sync app such as Dropbox finds nothing to argue about. Malachite writes the file within five minutes of a version, and when the hub closes.

## What is in no version

| Left out | Why |
| --- | --- |
| Files whose name starts with a dot, and what is in `.paperboat/` | They belong to programs. The settings of the hub and its views are kept all the same |
| What the hub's settings name under **Leave out**: `.paperboat/out/`, `out/` and `*.tmp` to begin with | They are made again by a run |
| A folder that is a Git repository of its own | It has a history already |
| Everything in an example | An example never changes. A copy of it has a history |

All other versions are kept for as long as the hub exists. **Keep in Trash** in the hub's settings is about deleted files only. A big file that changes with every run therefore makes the history grow each time: put its folder under **Leave out**.

Malachite stores versions with the program Git. Without Git on the computer there are none, and everything else works.

## A seal is a fingerprint

When you seal a note, Malachite computes a number from its text and writes it above the text, with the date and your name. The number is a SHA-256 sum. The smallest change to the text gives another one:

```text
$ printf 'kp 40, ki 2' | sha256sum
91259c5beb0a9d892a18ef37deb3eaa0e686342b9b7cbd5601ed14de0c5bf165  -
$ printf 'kp 41, ki 2' | sha256sum
144cdff8834bdf0144d6477a63eebd277629affbe8ddc5783aebb2777d2876ae  -
```

From then on Malachite changes nothing in the note: no typing, no properties, no run of its cells, not even a link when the note behind it gets another name. So the results stay with the text they belong to.

A seal is a promise and no lock: another program can still write the file. The number then no longer fits the text. Malachite sees that and says it in the note, and the text that was sealed can come back from the versions. [[guides/organise/seal-a-note#what-a-seal-doesn-t-stop|Seal a note]] shows how, and how to check the number yourself.

## See also

- **Topics:** [[guides/organise/restore-a-version|Restore a version]], [[guides/organise/seal-a-note|Seal a note]], [[guides/share/sync-with-a-cloud-folder|Sync with a cloud folder]]
- **Concepts:** [[concepts/hubs-and-files|Hubs and files]]
- **Reference:** [[reference/hub-settings|Hub settings]]
