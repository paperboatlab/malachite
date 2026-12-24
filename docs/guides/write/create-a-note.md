# Create a note

A note is one Markdown file in your [hub](pb:paperboat/concepts/hubs). Start it blank, or from a template that brings the headings and properties you use every time.

## Start a blank note

1. In **Files**, click a note in the folder where the new one should go.
2. Press {kbd}`Ctrl N`, or press **New note** in the bar.
3. Type a name, for example `Valve check`, and press {kbd}`Enter`.

The note opens with the cursor at the end of its title. Press {kbd}`Enter` once more and write.

The name becomes the title, and the file is named after it: *Valve check* is kept in `valve-check.md`. If the folder already has that file, the new one gets a number, `valve-check-2.md`.

Malachite also fills in the first [[guides/write/add-properties|properties]]. In the file they stand between two lines of dashes, above the title:

```markdown
---
kind: note
status: open
id: n_my0mtxqs0fc4d8b6
created: "2026-12-23T21:15:57Z"
author: Mei
---

# Valve check
```

The `id` never changes, so the results of the note's cells still belong to it after you rename it.

## Make another kind of file

The dialog that asks for the name also has a list with the type, which starts as **Note**. Choose another one to make a **Diagram**, a **Table (.csv)** or a **Python (.py)** script. With Julix or Articula installed, the list has Julia scripts and Modelica models too.

## Start from a template

A template is a note that a package brings along. Use one for notes that always have the same parts, such as an experiment with a setup, a result and a conclusion.

1. Open the arrow beside **New note** and choose **From a template…**.
2. Choose a template. Its first lines show below the list.
3. Press **Next…**, type a name, and press **Make the note**.

> [!note] Picture: malachite-create-a-note-templates
> **Shows:** the dialog **New note from a template** with a template chosen.
> **State:** a copy of the example Tank Lab with a package `labnotes` in it that holds two templates, *Experiment* and *Weekly check*, made from two notes with **Make a package from these…** and installed; *Experiment* chosen, so that its first lines show.
> **Crop:** the dialog.
> **Alt:** A list with two note templates, the first one chosen, and its first lines below.
> **Caption:** The templates of the package `labnotes`.

The new note has the properties and the text of the template. The title is the name you typed, and the `id`, the time and the author are its own.

Templates belong to you, not to a hub, so the list is the same wherever you work. To turn notes of your own into templates, [[guides/organise/make-a-package|make a package]] from them.

## Start from a link

You can also write the link first and make the note from it. Type `[[Valve check` in another note and press {kbd}`Enter` on **Create “Valve check”**. The file then has the name as you typed it, `Valve check.md`. [[guides/write/link-notes#create-a-note-from-a-link|Link notes]] has the details.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| **From a template…** is grey and says *no templates* | No package with templates is installed. [[guides/organise/make-a-package\|Make one]] from a note of yours. |
| **New note** isn't in the bar | You are in an example, which nobody can change. [[guides/organise/open-an-example\|Make a copy]] first. |

## See also

- **Topics:** [[guides/write/edit-a-note|Edit a note]], [[guides/write/add-properties|Add properties]], [[guides/organise/manage-files|Manage files]]
- **Reference:** [[reference/formats|File formats]]
