# Reader settings

`.paperboat/reader.toml` says how Malachite reader shows a hub: in its window, in an exported site and in an embed. Every key is optional. Change it in {menu}`Settings > Hub > Reader` or with `paperboat hub config <hub> reader.<key> <value>`.

| Key | Values | Default | Meaning |
| --- | --- | --- | --- |
| `title` | text | *Malachite reader* | The bar's name, set with the icon |
| `icon` | a square PNG, JPEG, GIF, WebP or SVG of the hub | Malachite's mark | The bar's picture |
| `start` | a note's path | `index.md` | The root of the contents |
| `other_pages` | `listed`, `hidden` | `listed` | Notes in no toctree |
| `margin` | `zen`, `normal`, `fill` | `normal` | Page width: 580 px, 760 px or the pane |
| `on_this_page` | `shown`, `hidden` | `shown` | The page's headings at the right; a reader's own choice wins |
| `hidden` | a list of folders, files and globs | `[]` | Left out of the reader and the site |

```toml
title = "Pump study"
icon = "assets/pump.png"
hidden = ["assets", "diagrams/*.svg"]
```

A wrong value reads as its default and the pane says why. An icon that is missing or not square shows Malachite's mark. A `start` that isn't a note opens the first note by path. A key set to its default leaves the file.

A hub that is the platform guide sets `platform = true`, written by hand.

## See also

- [[guides/share/read-a-hub|Read a hub as a book]]
- [[reference/site-export|Site export]]
