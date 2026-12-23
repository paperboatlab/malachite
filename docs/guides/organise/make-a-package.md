# Make a package

Use this to give notes, scripts or models to other hubs and people. Notes become templates.

> [!note] Picture: malachite-make-a-package-dialog
> **Shows:** the dialog **Make a package**, filled in.
> **State:** a copy of the example Tank Lab; the folder `projects/tank-level/notes` chosen and **Make a package from these…** pressed; the name `labnotes`, the notes *Pump check* and *Level sensor: weekly zero check* ticked, *In this hub* chosen.
> **Crop:** the dialog.
> **Alt:** A dialog with a name, a list of files with two of them ticked, what they become, a licence and a place.
> **Caption:** Two notes become the templates of a package.

1. Choose {menu}`Note > Make a package…`, or right-click files and choose **Make a package from these…**.
2. Tick the files. Notes become templates, `.pss` files Simplicial subsystems and `.jl` files a Julia package. A file nothing takes is greyed; `packages/` and `.paperboat/` are not listed.
3. Type a name in lower case with digits and `-`, up to 64 characters. The version starts at 0.1.0.
4. Read **It becomes**: what each file turns into.
5. Choose **Where**: in the hub (`packages/<name>`) or a folder.
6. Press **Make package**.

A notification says where it is. With **Install it for me now** on, it is installed for you. **Save as .pbpkg…** packs it into one file.

Your files are copied, never moved.

## Variations

- **In the hub:** the package is added to `hub.toml`, so everyone who opens the hub is offered it.
- **Licence:** CC-BY-4.0 for notes and models and MIT for code, both for a mix. Apache-2.0, GPL-3.0-only and CC0-1.0 are offered too. A package is always free to the person who installs it.
- **A folder** is remembered for the next package. **Install it for me now** is on by default.
- **A refusal** shows the reason from `paperboat package` and writes nothing. If the install fails, the package stays.
- **Show in Packages** on the notification opens it.
- **Templates:** after installing, {menu}`Note > New note from a template…` lists the notes.

## If it doesn't work

- **The name is taken:** the dialog warns. Choose another, or keep it and pick which to keep on install.

## See also

- [[guides/write/create-a-note|Create a note]]
- [[guides/organise/manage-hub-packages|Manage a hub's packages]]
