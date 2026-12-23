# Command line

## malachite

```sh
malachite [<hub folder>] [--port N]
```

Serves Malachite on `127.0.0.1`, in the hub the folder is in, or on the Start page. `paperboat app open malachite [<folder>]` does the same and opens a window.

| Option | Default | Meaning |
| --- | --- | --- |
| `--port N` | `30474`, or `MALACHITE_PORT` | The port |
| `--share <address>[:port]` | off | Others open this hub in their browsers |
| `--share-cells` | off | Others may run cells on your computer |
| `--new-share-code` | off | A new developer code; everybody signed in is signed out |

See [[guides/share/share-a-hub|Share a hub on your network]].

## paperboat hub

| Command | Does |
| --- | --- |
| `paperboat hub list` | The hubs this computer knows |
| `paperboat hub show <hub> [--recent-limit n]` | What a hub holds, its history and trust |
| `paperboat hub new <name> [--in <folder>]` | Make a hub |
| `paperboat hub add <folder>` | Add a hub folder to the list |
| `paperboat hub rename <hub> <name>` | Rename it; the folder keeps its name |
| `paperboat hub config <hub> [key] [value]` | Read or set `author`, `keep`, `ignore` or `reader.*` |
| `paperboat hub move <hub> <folder>` | Move it |
| `paperboat hub history <hub> [path]` | The versions |
| `paperboat hub restore <hub> <version> [path]` | Restore a version |
| `paperboat hub trust <hub>`, `untrust <hub>` | Let its own packages install without asking |
| `paperboat hub remove <hub>` | Take it off the list; files stay |
| `paperboat hub site <hub> <folder>` | Export as a site; see [[reference/site-export\|Site export]] |

`--json` gives the result as JSON. `malachite hub …` runs the same commands.

## malachite template

| Command | Does |
| --- | --- |
| `malachite template install <name> --path <folder>` | Keep the folder's `.md` files as templates for every hub |
| `malachite template uninstall <name>` | Remove them |
| `malachite template list [--json]` | The installed templates |

Installing a name again replaces its templates, so nothing of the old version stays. Packages run these. Templates are kept in `$PAPERBOAT_HOME/templates/<name>/`.

## paperboat example

`paperboat example list` lists the examples and `paperboat example open <id>` opens one. See the [Paperboat guide](pb:paperboat/reference/command-line).

## See also

- [[reference/commands|Commands]]
- [[reference/hub-settings|Hub settings]]
