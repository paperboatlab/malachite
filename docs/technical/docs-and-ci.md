# Build an app's guide

Every Paperboat app keeps its guide in its repository, in the folder `docs`. That folder is a hub: people write it in Malachite or any other editor. Malachite makes the website from it, and the pages that {kbd}`F1` opens in the app. This page is about what such a guide has beyond an ordinary hub: lists that come from the code of the app, help for its dialogs and messages, and a check that runs with every change. How to write and correct a page is the same for all apps, and is in [Write docs](pb:paperboat/develop/writing-docs).

The example is the guide of a made-up app, Bench:

```text
docs/
  index.md
  keys.md
  gauge.md
  export/
    keys.json
    help-ids.json
```

## Draw lists from the code

An app knows its own keys, commands, settings and messages. It writes them into `docs/export`, and a block in a page draws them. So nobody types a list a second time, and the guide says what the app does. This is Bench's `keys.json`:

```json
{
  "schema": "paperboat-keys/1",
  "app": "bench",
  "keys": [
    { "keys": "Ctrl Enter", "label": "Start the run", "menu": "Run", "where": "window" },
    { "keys": "Space", "label": "Mark this moment", "where": "canvas" },
    { "keys": "Ctrl K", "label": "Search", "from": "kit" }
  ]
}
```

The page `keys.md` has this block:

````markdown
```reference keys
```
````

And this is what the reader draws:

```reference keys examples/bench-keys.json
```

The third key is the same in all apps, which `"from": "kit"` says. The guide of Paperboat explains those, so the block only points there. There are four kinds of block:

| Block | What it draws | The file it reads |
| --- | --- | --- |
| `reference keys` | A table: the keys, the command, and where they work | `export/keys.json` |
| `reference commands` | A table: the command with what it does, its keys, and when it can be used | `export/commands.json` |
| `reference settings` | A table: the setting, its place, its default, what it takes, and when it applies | `export/settings.json` |
| `reference messages` | A section for each message, one level below the heading above the block: its kind, what it means and what to do | `export/messages.json` |

A file in another place stands behind the kind, as in `reference keys export/launcher/keys.json`. When the file isn't there or has another form, the block says so in its place, and the check fails.

An app with a window of [paperboat-ui](https://github.com/paperboatlab/paperboat-ui) needn't write these files by hand. The library makes them from the commands and messages that the window uses, and its page [export.md](https://github.com/paperboatlab/paperboat-ui/blob/main/docs/export.md) describes every field. In the repository of an app these are the two commands:

```sh
npm run docs:export
npm run docs:export -- --check
```

The first writes `docs/export`. The second only compares, and fails when a file no longer matches the code.

## Lead F1 to the right page

{kbd}`F1` and **Learn more** open the page about the dialog or the message in front of you. For that, each of them has a help id, made of the app, the kind and a name, such as `bench.panel.gauge`. The app lists its ids in `export/help-ids.json`, and each page names at its top the ids that it explains, with the heading to go to:

```yaml
---
help: ["bench.panel.gauge#read-the-gauge"]
---
```

The export makes a small page for each id, here `help/bench.panel.gauge.html`, which leads on to that heading. The list of all ids with their pages is in `reader/help.json`. The app knows only the id, so you can rename and move pages without a change to the app.

- A section that `reference messages` draws counts as the page of its message. It needs no line at the top.
- The messages that all apps share have ids beginning with `kit.msg.`. The export makes a page for each from `export/messages.json`, so they need none in your guide.
- A guide can have more than one list, for example `export/launcher/help-ids.json`. All of them count.

## Bring the guide along with the app

{kbd}`F1` shows the guide in a window of the app. It needs no connection, and it is always the guide for the version that runs, because the app brings the pages along. Export them when you build the app:

```sh
paperboat hub site docs dist/docs --check
```

The server of the app then gives out this folder as `docs/`, beside its page. The window is part of paperboat-ui and finds the pages there; [export.md](https://github.com/paperboatlab/paperboat-ui/blob/main/docs/export.md) describes the files that it reads. When the guide has a mistake, the command ends with exit code 1, and the build can stop. `npm run build` of Malachite works in this way.

Links to other guides are plain text in these pages, because the command has no address for them.

## Check the guide

Bench's guide has two mistakes, and the check finds both:

```text
$ paperboat hub site docs out --check
error: gauge.md: runs: a link to no file of the hub
error: export/help-ids.json: help bench.dialog.new-run: no page documents it
exported Bench docs: 3 pages to /home/mei/bench/out
the check: 2 errors, 0 warnings
```

The page *Gauge* links to a page `runs` that nobody has written, and no page says that it explains the dialog **New run**. One new page `runs.md` puts both right:

```markdown
---
help: ["bench.dialog.new-run#start-a-run"]
---

# Runs

## Start a run
```

It needs a line in the contents list of `index.md` as well, or the check warns that no list names it. [[reference/site-export#what-check-reports|Site export]] has everything that the check finds. With `--json` a script gets each problem as an object with `level`, `kind`, `note` and `message`, and with `line` where there is one.

## Check it on GitHub

The repository of Malachite has an action that does this for every pull request. It works for any hub in a repository, not only for the guide of an app:

```yaml
jobs:
  docs:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: paperboatlab/malachite/.github/actions/hub-site@v<version>
        with:
          malachite: v<version>
          hub: docs
```

For `<version>` write the number of a [release of Malachite](https://github.com/paperboatlab/malachite/releases), the same in both lines. The guide is then always read by the same Malachite, until you change the number.

GitHub shows each problem on the file that has it, and an error stops the job. The finished pages are kept with the run, where you can download them, or a later step can put them on a web server.

| Input | Default | What it is |
| --- | --- | --- |
| `malachite` | None, it has to be there | The release, or the folder of a Malachite that an earlier step has built |
| `hub` | `docs` | The folder of the hub |
| `out` | A temporary folder | Where the pages go. The folder has to be empty, or from an earlier export |
| `check` | `true` | Whether to look for mistakes. With `false` the pages are made and nothing is checked |
| `artifact` | `hub-site` | The name under which GitHub keeps the pages. With an empty name it keeps nothing |
| `version`, `unreleased`, `guides`, `site`, `search` | None | The options with these names, for [[reference/site-export#several-guides-on-one-website\|several guides on one website]] |

A later step finds the pages in the output `folder`, and the number of the kept copy in `artifact-id`.

## The guide of Paperboat itself

What all apps share is explained in one guide, that of Paperboat. The line `platform = true` in its `.paperboat/reader.toml` says that it is the one. Links that begin with `pb:paperboat` then stay in it, and `reference messages` draws the shared messages too. No window has a setting for this: the line is written by hand.

Every other guide is known by the first word of its hub's name. A hub named *Bench docs* is the guide `bench`, so `pb:bench/gauge` is a link to its own page.

## See also

- **Topics:** [[guides/share/export-a-site|Export a hub as a website]], [[guides/share/publish-on-a-website|Publish on a website]]
- **Reference:** [[reference/site-export|Site export]], [[reference/reader-settings|Reader settings]], [[reference/note-syntax|Note syntax]]
- **For developers:** [Write docs](pb:paperboat/develop/writing-docs), [Write an app](pb:paperboat/develop/writing-an-app)
