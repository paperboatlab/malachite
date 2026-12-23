# File formats

A hub is plain files. This is what Malachite writes.

## The hub folder

| Path | What it is |
| --- | --- |
| `.paperboat/hub.toml` | The hub's settings; see [[reference/hub-settings\|Hub settings]] |
| `.paperboat/reader.toml` | How the reader shows it |
| `.paperboat/views/*.toml` | Views; see [[reference/views\|Views]] |
| `.paperboat/icons.toml` | Folder icons |
| `.paperboat/history/<machine>.bundle` | Versions |
| `.paperboat/log/<machine>/YYYY-MM.jsonl` | The activity log |
| `.paperboat/trash/` | The trash |
| `.paperboat/out/<note id>/` | Cell outputs |

Older hubs with `hub.toml` at the root are moved into `.paperboat/` when opened. A hub with `.malachite/` from before 0.14.0 is not recognised; rename that folder to `.paperboat`.

Views in a `views/` folder, where they were before 0.8.0, are moved into `.paperboat/views/` when the hub opens.

A folder icon is one emoji. Renaming or moving the folder keeps it, and deleting the folder for good drops its line. The file goes when its last icon goes.

Dot files, `.git`, `node_modules` and `*.tmp` are hidden. Files hides, until **All files**: `.paperboat/`, `Project.toml`, `Manifest.toml` and their Julia names, `station.toml`, `descriptor.toml`, view files, `example.toml`, `build/`, `out/`, `__pycache__/`, `*.pyc`, lock files.

## A note

A `.md` file. New notes start with:

```markdown
---
kind: note
status: open
id: n_…
created: 2026-12-20T09:00:00Z
author: Ana
---

# Pump check
```

The file name comes from the title, lower case, with `-` for other characters; a number is added if the name is taken. The title is the `title` property, else the first `#` heading, else the file name.

Properties are a subset of YAML: `key: value`, lists as `[a, b]` or `- a` lines, quoted strings. Tags come from `tags` and from `#tag` in the text.

A sealed note has `status: sealed`, `sealed`, `sealed_by` and `hash: sha256:…` of its body. Malachite refuses to change those or `id`.

## Folder icons

```toml
"Literature" = "📚"
"projects/heat-exchanger" = "🧪"
```

## Packages a hub asks for

```toml
[packages]
optimization = "^0.2.0"
mytools = { path = "packages/mytools" }
```

## Files a link can create

| Name | Starts with |
| --- | --- |
| `.md` | Front matter and `# title` |
| `.diagram.svg` | An empty drawing |
| `.jl` | A module stub |
| `.py` | A docstring |
| `.psf` | An empty flow |
| `.mo` | An empty model |
| `.csv` | The header `time,value` |

## The activity log

One JSON object a line, with `time`, `actor`, `action`, `target` and `details`, and `guest` for someone in a shared hub. A damaged line is shown and not repaired.

## Paperboat's home

`$PAPERBOAT_HOME` is `$XDG_DATA_HOME/paperboat` or `~/.local/share/paperboat`, and `%LOCALAPPDATA%\paperboat` on Windows. It holds `hubs.toml` (your list of hubs), `recent.json` (the last 40 things opened), `settings.json` (shared by every app), templates, example outputs, share codes and each hub's Git history. Settings from an older `malachite.toml` are moved into `settings.json` once.

## See also

- [[concepts/hubs-and-files|Hubs and files]]
- [Formats in the Paperboat guide](pb:paperboat/reference/formats)
