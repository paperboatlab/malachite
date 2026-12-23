# Make, open and move hubs

Use this to start a hub, switch between hubs, or change where one is.

## Make or open a hub

1. Open the hub's menu in the bar, or press **New hub…** on the Start page.
2. Choose **New hub…** and type a name.

The hub is made in `~/Documents/paperboat`. To change that folder, set {menu}`Settings > Malachite > New hubs`.

To work in another hub, choose it from the hub's menu, or choose {menu}`File > Open a hub…`. To use a folder as a hub, choose {menu}`File > Open folder…`. Malachite asks whether to make it a hub. Your files stay where they are.

## Change a hub's name or folder

1. Open {menu}`Settings > Hub`.
2. Press **Rename** by the name, or **Move…** by the folder.

Renaming changes the name apps show; the folder keeps its name.

## Remove a hub from the list

1. Open {menu}`Settings > Hub`.
2. Press **Remove from the list** and confirm.

The folder and its files stay. Packages that only this hub brought are offered for removal too.

## Variations

- **From a terminal:** `paperboat hub list`, `new`, `add`, `rename`, `move` and `remove`. See [[reference/command-line|Command line]].
- **A hub in a synced folder:** see [[guides/share/sync-with-a-cloud-folder|Sync with a cloud folder]].

## If it doesn't work

- **The folder can't be opened as a hub:** `.paperboat` must be a real folder, not a link.

## See also

- [[concepts/hubs-and-files|Hubs and files]]
- [Hubs in the Paperboat guide](pb:paperboat/concepts/hubs)
