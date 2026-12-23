# Create a note

Use this to start a new note, blank or from a template.

> [!note] Picture: malachite-create-a-note-templates
> **Shows:** the dialog **New note from a template** with a template chosen.
> **State:** a copy of the example Tank Lab with a package `labnotes` in it that holds two templates, *Experiment* and *Weekly check*, made from two notes with {menu}`File > Make a package from these…` and installed; *Experiment* chosen, so that its first lines show.
> **Crop:** the dialog.
> **Alt:** A list with two note templates, the first one chosen, and its first lines below.
> **Caption:** The templates of the package `labnotes`.

## A blank note

1. Open the folder or a note where the new one should go.
2. Press {kbd}`Ctrl N`, or press **New note** in the bar.
3. Type the title and press {kbd}`Enter`.

The note opens with the caret at the end of its title. Text typed after {kbd}`Enter` goes below the title. Its properties hold `kind: note`, `status: open`, an id, the time and your name. The file name comes from the title, in lower case with `-` between words.

## A note from a template

1. Open the arrow beside **New note** and choose **From a template…**, or choose {menu}`Note > New note from a template…`.
2. Choose a template. **Find a template** narrows the list by title, file or package.
3. Press **Next…**.
4. Type the name and press **Make the note**.

The new note has the template's properties and body, with its own id, time and author. It never takes the template's title or seal; the template's first heading outside code becomes its title. Templates are installed for you, not for a hub.

## Variations

- **From a link:** a click on a link to a note not written yet creates it. See [[guides/write/link-notes|Link notes]].
- **From Files:** **New file…** asks a name and a type. See [[guides/organise/manage-files|Manage files]].

## If it doesn't work

- **From a template… is greyed** and says *no templates*: none is installed. See [[guides/organise/make-a-package|Make a package]].
- **Nothing happens in an example:** an example is read-only. Copy it first.

## See also

- [[reference/formats|Formats]]: what a new note's file holds.
- [[guides/write/edit-a-note|Edit a note]]
