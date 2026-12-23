# Share a hub

Use this to let others open one hub in their browsers, from your computer. It is a developer option for a home or private network.

> [!note] Picture: malachite-share-a-hub-sign-in
> **Shows:** the page a guest sees first.
> **State:** a copy of the example Tank Lab opened with `--share`; its address opened in a second browser; *Mei* typed as the name, the code left empty.
> **Crop:** the sign-in box.
> **Alt:** A page that asks for a code and a name, with the key Open the hub.
> **Caption:** What your guests see when they open the address.

> [!warning]
> The connection is plain `http`: the code and the notes travel unencrypted. Use a private network such as Tailscale, or an SSH tunnel. Do not expose it to the internet.

1. In a terminal, run `malachite <hub> --share <address>`, with an address of your computer that others reach.
2. Note the developer code that the terminal shows.
3. Give others the address it prints and the code.

They open the address, type the code and their name, and press **Open the hub**. A sign-in lasts 7 days.

## What others can do

They can read and write notes, create, rename and move files, set properties, seal, upload, use views and the trash, restore a note's version, export a note and use the reader.

They can't open other hubs or folders, change hub settings, install packages, start apps, or restore the whole hub. Cells run only on your computer, unless you add `--share-cells`.

> [!warning]
> `--share-cells` lets others run code on your computer.

While the hub's settings file can't be read, its packages stay closed to them.

## Variations

- **New code:** `--new-share-code` signs everybody out.
- **Port:** `--share <address>:<port>`. Without it, Malachite's own port is used.
- **Every network:** `--share every-network`.

## Share through Paperboat

`paperboat share <hub folder>` serves the hub's apps together with one sign-in. See [Share a hub in the Paperboat guide](pb:paperboat/guides/hubs/share).

## If it doesn't work

- **The code is not accepted:** after a wrong try, wait. The wait grows with each try.
- **Nobody can connect:** check the address and your firewall.

## See also

- [[guides/share/work-in-a-shared-hub|Work in a shared hub]]
- [[reference/command-line|Command line]]
