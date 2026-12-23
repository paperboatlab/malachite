# Hub settings

`.paperboat/hub.toml` holds what travels with a hub. Change it in {menu}`Settings > Hub` or with `paperboat hub config`; don't edit it by hand.

| Key | Values | Default | Meaning |
| --- | --- | --- | --- |
| `id` | | made | Finds the hub after a rename or a move |
| `name` | text | the folder's name | What apps show |
| `schema` | number | 3 | The format |
| `author` | text | | Written on notes, runs and versions made here |
| `created` | date | | When it was made |
| `keep` | `90d`, `1y`, `always` | `always` | How long the trash keeps files |
| `ignore` | Git-style patterns | `.paperboat/out/ out/ *.tmp` | Never versioned, listed or searched |
| `[packages]` | entries | | See [[reference/formats\|Formats]] |

In {menu}`Settings > Hub`: **Name** and **Author**; **Folder** with **Move…**; **Keep versions** (90 days, 1 year, Always) and **Leave out**; **Remove from the list**; **Packages** and **Reader**. An example's rows are read-only, with **Copy it…**.

A new hub does not version `out/` folders. To keep them, take `out/` off the list. A hub made before this keeps the list it has.

Patterns are as in Git: `dir/`, anchored when they hold `/`, `*`, `?`, `**` and `!`.

```toml
keep = "1y"
ignore = ".paperboat/out/ out/ *.tmp stations/*/build/"
```

## See also

- [[reference/reader-settings|Reader settings]]
- [[concepts/history-and-sealing|History and sealing]]
