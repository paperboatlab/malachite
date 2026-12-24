# Getting started with Malachite

Malachite is the Paperboat app for notes. A note holds your text, your data and the code that works on it, and it lives in a hub: a folder with everything that belongs to one project.

On this page you make a hub, write down a measurement, compute something from it, and link a second note. It takes about 15 minutes, part of it the first start of Python.

> [!note] Picture: malachite-getting-started-window
> **Shows:** the whole Malachite window with the note this page writes and the hub around it.
> **State:** the hub `tank-study` as this page makes it: the notes *Drain test* and *Valve check* written as on the page, the Python cell run once so that `empty after 88 s` shows below it. *Drain test* is open; **Files** at the left and **Links** at the right are shown.
> **Labels:** 1 the menu bar, 2 the hub's name, 3 **New note**, 4 the rail at the left edge, 5 **Files**, 6 the note, 7 **Links**.
> **Crop:** the whole window.
> **Alt:** The Malachite window: files at the left, a note with a cell and its result in the middle, links at the right.
> **Caption:** The note you write on this page, in the hub you make for it.

## The Malachite window

The numbers are those in the picture.

1. **Menu bar.** Every command, with its key.
2. **Hub.** The hub you work in. The sign before its name opens another one.
3. **New note.** Makes a note. The arrow beside it makes one from a template.
4. **Rail.** The pages of the hub: **Notes**, **Views**, **Graph** and **Log**. **Search**, **Settings** and **Help** are at its foot.
5. **Files.** The notes and files of the hub.
6. **Note.** What you write, with its properties above the text.
7. **Links.** The notes that mention this one, the notes it mentions, and its earlier versions.

## Open Malachite

Open Malachite from the Launcher, Paperboat's own window. If it isn't there yet, [install Paperboat](pb:paperboat/getting-started) and add Malachite on the Launcher's **Apps** page.

You can also do both in a terminal:

```sh
paperboat app install malachite
paperboat app open malachite
```

Malachite opens on its Start page.

Code in a note runs in a container, a closed-off place of its own. So you need Podman or Docker, which [Install on Linux](pb:paperboat/guides/install/linux) and [Install on a Mac](pb:paperboat/guides/install/macos) explain. On a Mac, press {kbd}`Cmd` where this guide says {kbd}`Ctrl`.

## Make a hub

1. Press **New hub…** on the Start page.
2. Type `tank-study` and press **Create**.

Malachite makes the folder `tank-study` in `Documents/paperboat` and opens it. The hub is empty, so the first thing it offers is **New note**.

If your project already has a folder, press **Open folder…** instead. Malachite asks whether to make it a hub and leaves your files as they are.

## Write a note

1. Press **New note** at the upper right. A small window asks for a name.
2. Type `Drain test` and press {kbd}`Enter`. The note opens with this title, and its file is `drain-test.md`.
3. Press {kbd}`Enter` again to start a line below the title, and type `The tank drains through a 6 mm hole. Level every 10 s.`
4. Press {kbd}`Enter`, type `## Result`, and press {kbd}`Enter`.

As soon as you type the space after `##`, the line turns into a heading. Malachite saves by itself: the head of the note says *saving…* and then *saved*.

## Run a cell

1. On the empty line, type `/`. A menu opens with everything that can go into a note.
2. Type `python` and press {kbd}`Enter`. A block for Python code appears, which is called a *cell*.
3. Type the code below in it, and press {kbd}`Ctrl Enter`.

```python
levels = [40, 31, 23, 17, 12]  # cm, one every 10 s
roots = [h ** 0.5 for h in levels]
rate = (roots[0] - roots[-1]) / 40
print(f"empty after {roots[0] / rate:.0f} s")
```

The first run downloads Python, which takes a minute or two. Then the result appears below the code:

```text
empty after 88 s
```

The square root of the level falls at a steady rate, so two readings are enough to say when the tank is empty. Change `12` to `15` and press {kbd}`Ctrl Enter` again: with a slower drain it takes 103 s. Then put the `12` back and run the cell once more, because that is what was measured.

## Link a second note

1. Click below the cell and type `The valve was open: see [[`. A field opens that finds the notes of the hub.
2. Type `Valve check`. There is no such note yet, so it offers **Create “Valve check”**.
3. Press {kbd}`Enter`. Malachite makes the note and puts the link into your sentence.
4. Click the link to open the note.
5. Click behind its title, press {kbd}`Enter`, and write a line, for example `Fully open, 6 mm, checked with a gauge.`

Look at **Links** at the right: under **Backlinks** it lists *Drain test*, with the line that mentions this note.

## Say what the note is about

1. Click *Drain test* under **Backlinks** to go back.
2. Above the title, open the menu of **status**, choose **Other…**, type `done` and press {kbd}`Enter`.
3. Press **Add property**, choose **tags**, type `tank` and press {kbd}`Enter`.

These are the note's properties. The menus offer the values that your notes have, so **done** is there the next time. A [[guides/see-results/use-views|view]] can show all notes with the tag `tank`, or put them on a board by status.

## Look at the files

Everything you made is in the folder `Documents/paperboat/tank-study`: the two notes as Markdown files, and beside them a hidden folder `.paperboat` with the settings of the hub, the output of the cell and the earlier versions of both notes. Copy the folder and you have copied the hub.

## Next steps

| To | Read |
| --- | --- |
| Turn this note into a report with a plot | [[tutorials/lab-report\|Write a lab report]] |
| Look at a finished lab notebook | [[guides/organise/open-an-example\|Open an example]] |
| Learn what else a note can hold | [[guides/write/index\|Write notes]] |
| Understand cells and sessions | [[concepts/cells-and-sessions\|Cells and sessions]] |

## Contents

### Introduction

```toctree
[[index]]
[[tutorials/index]]
[[concepts/index]]
```

### Topics

```toctree
[[guides/write/index]]
[[guides/run/index]]
[[guides/see-results/index]]
[[guides/organise/index]]
[[guides/share/index]]
[[with-other-apps]]
```

### Reference

```toctree
[[reference/interface]]
[[reference/shortcuts]]
[[reference/commands]]
[[reference/settings]]
[[reference/note-syntax]]
[[reference/embeds]]
[[reference/views]]
[[reference/formats]]
[[reference/hub-settings]]
[[reference/reader-settings]]
[[reference/site-export]]
[[reference/command-line]]
[[reference/messages]]
[[troubleshooting]]
[[release-notes]]
```

### For developers

```toctree
[[technical/index]]
```
