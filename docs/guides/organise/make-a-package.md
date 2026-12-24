# Make a package

Some notes always begin the same way. An experiment has a setup, a result and a conclusion, and a weekly check has the same three boxes. Make a package from such notes, and Malachite offers them as templates in every hub. You can also give the package to somebody else as one file.

## Write the notes

Put the notes that should become templates in a folder of their own, for example `templates`. Write only what every new note should begin with. This is `experiment.md`:

```markdown
---
kind: experiment
status: planned
tags: [tank-level]
---
# Experiment

What do you want to find out?

## Setup

- [ ] The tank is empty and the sensor reads 0
- [ ] The pump runs

## Result

## Conclusion
```

A second note, `weekly-check.md`, has the jobs for every Monday.

## Make the package

1. In **Files**, right-click the folder and choose **Make a package from these…**. For a single note, right-click the note.
2. Type a **Name**, for example `labnotes`. It has small letters, digits and hyphens.
3. Untick the files that don't belong in the package. **It becomes** says what the others turn into.
4. Under **Where**, keep **In this hub**. The package then travels with the hub, and everybody who opens the hub is offered it.
5. Press **Make package**.

> [!note] Picture: malachite-make-a-package-dialog
> **Shows:** the dialog **Make a package**, filled in.
> **State:** a copy of the example Tank Lab with a new folder `templates` that holds two notes, `experiment.md` with the text above and `weekly-check.md`; the folder right-clicked and **Make a package from these…** chosen; the name `labnotes` typed; *In this hub* chosen.
> **Labels:** 1 the name, 2 the files, 3 what they become, 4 where the package goes.
> **Crop:** the dialog.
> **Alt:** A dialog with the name labnotes, two notes with a tick, what they become, a licence and a place.
> **Caption:** Two notes become the templates of a package.

Malachite copies the notes to `packages/labnotes/` in the hub and installs the package for you. A notification says *labnotes 0.1.0 is ready*. Your own notes stay where they are. You can put them in the trash now, because the package has its own copies.

## Use a template

Open the arrow beside **New note** and choose **From a template…**. *Experiment* and *Weekly check* are in the list, in this hub and in all others. [[guides/write/create-a-note#start-from-a-template|Create a note]] shows the steps.

A note *Valve test* made from *Experiment* begins like this:

```markdown
---
kind: experiment
status: planned
tags: [tank-level]
id: n_my0oz5j25033baa5
created: "2026-12-23T22:16:00Z"
author: lab
---

# Valve test

What do you want to find out?
```

## Change a template later

Change the copy in the package, then raise the package's version:

1. Open `packages/labnotes/template/experiment.md` and edit it.
2. Open `packages/labnotes/paperboat-package.toml` and change `version` from `0.1.0` to `0.1.1`.
3. Close the hub and open it again.

Malachite notices the higher version and installs it: *labnotes updated to 0.1.1 from hub tank-lab*. Others are offered it the next time they open the hub.

## Send it to somebody

The notification after you made the package has the button **Save as .pbpkg…**, which packs everything into one file. In a terminal you can do it at any time:

```text
$ paperboat package pack packages/labnotes --to ~/Downloads
packed labnotes 0.1.1 → /home/mei/Downloads/labnotes-0.1.1.pbpkg
```

The other person [installs the file](pb:paperboat/guides/packages/from-git-or-disk) in the Launcher.

## Other files

A package can hold more than notes. A `.jl` file becomes a Julia package, and with Simplicial or Articula installed, `.pss` and `.mo` files become parts for those apps. [Make a package](pb:paperboat/guides/packages/make) in the Paperboat guide says how each is used. {menu}`Note > Make a package…` lists all files of the hub that can go in one.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Lab Notes isn't a package name: a-z, 0-9 and -* | Use small letters, digits and hyphens, at most 64. |
| *labnotes is already in this folder* | The hub has a package of that name. Change its files as described above, or choose another name. |
| *A package named labnotes is installed* | You have one of that name from another hub or an index. Only one of the two can be installed, so choose another name. |
| The notes appear twice in the search | The originals and the copies in the package are both notes of the hub. Put the originals in the trash. |

## See also

- **Topics:** [[guides/write/create-a-note|Create a note]], [[guides/organise/manage-hub-packages|Manage a hub's packages]]
- **Concepts:** [Packages](pb:paperboat/concepts/packages)
- **Reference:** [[reference/hub-settings|Hub settings]], [[reference/interface#make-a-package|The dialog Make a package]]
