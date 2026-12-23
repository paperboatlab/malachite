# Make and open hubs

Use this to start a hub, switch between hubs, or change where one is.

> [!note] Picture: malachite-manage-hubs-start
> **Shows:** the Start page with a few hubs opened before.
> **State:** no hub open; the hubs *Furuta Lab*, *tank-study* and *my-hub* opened before, and one single note.
> **Crop:** the middle of the page: the keys and the list beside them.
> **Alt:** The Start page with New hub, Open folder, Open file and New note, and a list of recent hubs.
> **Caption:** Without a hub, Malachite opens on this page.

## Make or open a hub

1. Press **New hub…** on the Start page, or choose {menu}`File > Open a hub…` and then **New hub…**.
2. Type a name and confirm.

The hub is made in `~/Documents/paperboat`. To change that folder, set {menu}`Settings > Malachite > New hubs`.

To work in another hub, press the hub's icon in the bar for the Hubs window, or choose {menu}`File > Open recent` or {menu}`File > Open a hub…`. To use a folder as a hub, choose {menu}`File > Open folder…`. Malachite asks whether to make it a hub. Your files stay where they are.

## Change a hub's name or folder

1. Open {menu}`Settings > Hub`.
2. Press **Rename** by the name, or **Move…** by the folder.

Renaming changes the name apps show; the folder keeps its name.

## Remove a hub from the list

1. Open {menu}`Settings > Hub`.
2. Press **Remove from the list** and confirm.

The folder and its files stay. Packages that only this hub brought, installed from its folder, are offered for removal, ticked; what stays says why. Trust in the hub is dropped. An example installs nothing.

## Variations

- **From a terminal:** `paperboat hub list`, `new`, `add`, `rename`, `move` and `remove`. See [[reference/command-line|Command line]].
- **Switching hubs** saves and ends the sessions of the hub you leave, without a restart. Each app keeps its own hub; the Launcher picks none for it. **Close hub** goes to the Start page.
- **A plain folder on the command line** gets hub settings the first time Malachite opens it.
- **A hub in a synced folder:** see [[guides/share/sync-with-a-cloud-folder|Sync with a cloud folder]].

## If it doesn't work

- **The folder can't be opened as a hub:** `.paperboat` must be a real folder, not a link.

## See also

- [[concepts/hubs-and-files|Hubs and files]]
- [Hubs in the Paperboat guide](pb:paperboat/concepts/hubs)
