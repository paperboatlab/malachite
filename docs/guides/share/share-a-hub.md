# Share a hub

Let the people around you write in one of your hubs. They open an address in their browser and work in the same notes as you, with nothing to install.

There are three ways:

| You want to share | Use |
| --- | --- |
| The notes, with people on your network | `malachite --share`, on this page |
| The hub with all its apps, for a while, with a developer code | `paperboat share <hub folder> --run-code`: [Share a hub](pb:paperboat/guides/hubs/share) in the Paperboat guide |
| A hub that stays shared, for people you invite with a link | `paperboat share`: [Share a hub from a server](pb:paperboat/guides/hubs/share-from-a-server#who-can-reach-the-hub) in the Paperboat guide |

With the first two, they sign in with a code, and the hub stays on your computer and is shared for as long as the command runs. You write in your own Malachite window as always. Your guests see your words and your cursor, and you see theirs.

With `--run-code`, everybody who signs in may run any code on your computer. With links, you say for each person **Edit** or **Edit and run code**: see [Invite people and say what they may do](pb:paperboat/guides/hubs/invite). The command asks who may reach such a hub: people you invite from anywhere, people in your Tailscale network, or people on this network only, which needs no account and isn't encrypted.

The address that Paperboat shares opens [the hub's page](pb:paperboat/guides/hubs/join#the-hubs-page), with a card for each app. **Open** on the card of Malachite opens the notes.

> [!warning] Only on a network you trust
> The connection of `malachite --share` is plain `http`. The code and the notes travel unencrypted, and somebody who listens on the network can read them. Use a private network such as Tailscale, and never open the port to the internet.

## Share it

1. If Malachite is running, stop it with `paperboat app stop malachite`. The next command starts it again for this hub.
2. In a terminal, start `malachite` with the folder of the hub and with the address that your computer has on the network, here `192.168.1.20`:

   ```sh
   ~/.local/share/paperboat/apps/malachite/bin/malachite ~/tank-lab --share 192.168.1.20
   ```

3. The terminal shows the address for the others and a code:

   ```text
   Malachite: tank-lab (/home/mei/tank-lab) on http://127.0.0.1:30474/
   Shared with others (developer option): http://192.168.1.20:30474/
     this hub only; its cells don't run from there
     developer code: <five groups of five letters and digits>
   ```

4. Give both to the people you invite. Open `http://127.0.0.1:30474/` yourself. You see the cursors of your guests in the notes, and they see yours.

The command goes on running. {kbd}`Ctrl C` in the terminal ends the sharing.

![A page that asks for a code and a name, with the button Open the hub.](../../shots/malachite-share-a-hub-sign-in-light.webp)

*Your guests see this page when they open the address.*

A guest types the code and a name, and presses **Open the hub**. The browser remembers the sign-in for seven days, or until you end the sharing. [[guides/share/work-in-a-shared-hub|Work in a shared hub]] shows what happens next.

## What guests can do

| Guests can | Guests can't |
| --- | --- |
| Read, write and seal notes | Open your other hubs or folders |
| Make, upload, rename and move files, and use the trash | Change the settings of the hub |
| Use the search, the graph and the views | Install packages, use templates or start other apps |
| Restore an older version of one note | Restore the whole hub to an older version |
| Export a note, and use the reader | Run cells, unless you allow it |

Guests can empty the trash, too. Texts that they delete stay in the [[guides/organise/restore-a-version|versions]] of the hub.

A cell is a program that runs on your computer, with your rights. If you trust every guest with that, add `--share-cells`:

```sh
~/.local/share/paperboat/apps/malachite/bin/malachite ~/tank-lab --share 192.168.1.20 --share-cells
```

## Make a new code

The code stays the same the next time you share the hub. `--new-share-code` makes another one and signs everybody out. It works alone, while the hub is shared, and together with `--share`:

```text
$ ~/.local/share/paperboat/apps/malachite/bin/malachite ~/tank-lab --new-share-code
new developer code: <five groups of five letters and digits>
```

## Tips

- To type `malachite` alone, add `~/.local/share/paperboat/apps/malachite/bin` to your `PATH`.
- `--share every-network` shares on all addresses of your computer, and `--share 192.168.1.20:8000` on another port.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *address already in use* | Malachite is running. Stop it with `paperboat app stop malachite`, or choose another port with `--port 8000`. |
| *address not available* | Your computer doesn't have this address. `ip address` on Linux and `ipconfig getifaddr en0` on a Mac show the right one. |
| Nobody gets the page | A firewall blocks the port, or the guest is on another network. |
| The code isn't taken | Capitals, dashes and spaces don't matter, so check the letters and digits. The code never has an *i*, *l* or *o*, a 0 or a 1. After a wrong try the page makes you wait, longer each time. |

## See also

- **Topics:** [[guides/share/work-in-a-shared-hub|Work in a shared hub]], [Share a hub with all its apps](pb:paperboat/guides/hubs/share)
- **Concepts:** [[concepts/live-editing|Live editing]]
- **Reference:** [[reference/command-line|Command line]]
