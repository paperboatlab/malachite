# Views

A view is a saved way to see notes by their properties. It is a file in `.paperboat/views/`. There is no query language: a view filters on values, and {kbd}`Ctrl K` searches.

## Keys of a view file

| Key | Values | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text | | The view's name |
| `show` | `board`, `list`, `timeline` | `board` | How it is drawn |
| `group` | a property, or `tags` | `status` | The columns or lanes |
| `columns` | names separated by commas | | The order of the columns |
| `date` | a property | `created` | Where a timeline bar starts |
| `until` | a property | | Where it ends; empty makes a milestone |
| `[filter]` | `key = "value"` | | Every entry must match, ignoring case |

```toml
name = "Open pump work"
show = "board"
group = "status"

[filter]
tags = "pump"
```

The properties `id`, `hash`, `sealed_by` and `title` can't be filtered or grouped on. The built-in view **All notes** is a board by status.

The status columns come in this order: `open`, `planned`, `in progress`, `review`, `blocked`, `done`, `closed`, `sealed`, then the others sorted, and `none` last.

## What each view shows

| View | Shows |
| --- | --- |
| Board | A card per note in a column per value |
| List | title, kind, status, tags, author, created, file; newest first |
| Timeline | Notes with a date in `date`, in lanes by `group`, with today's line |

A view saved from the page is written whole, so comments in it are lost. A broken file is reported and **All notes** shows.

## See also

- [[guides/see-results/use-views|Use views]]
- [[reference/formats|Formats]]
