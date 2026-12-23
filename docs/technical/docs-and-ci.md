# Docs and CI

An app's docs are a hub in its repository's `docs/`. `docs/export/` holds what the code exports for them: keys, commands, settings, messages and help ids.

## Export and check

```sh
npm run docs:export
npm run docs:export -- --check
malachite hub site docs/ _site/ --check
```

The first writes `docs/export/`; the second fails when it differs from the code; the third exports the hub and fails on broken links and help ids. See [[reference/site-export|Site export]].

## The action

`paperboatlab/malachite/.github/actions/hub-site` runs the check in CI and uploads the site:

```yaml
- uses: paperboatlab/malachite/.github/actions/hub-site@v1.0.0
  with:
    malachite: v1.0.0
    version: 1.0.0
```

| Input | Default | Meaning |
| --- | --- | --- |
| `malachite` | required | A release tag, or a built checkout's folder |
| `hub` | `docs` | The docs hub |
| `out` | a temporary folder | Where the export goes |
| `check` | `true` | Run the check |
| `version`, `unreleased`, `guides`, `site`, `search` | | Passed to the export |
| `artifact` | `hub-site` | The uploaded artifact's name; empty uploads nothing |

The action's outputs are `folder`, where the export is, and `artifact-id`. Pin the action and `malachite` at the same release.

With `--check --json`, each problem has `level`, `kind`, `note`, `line` when known, and `message`.

## See also

- [[reference/site-export|Site export]]
