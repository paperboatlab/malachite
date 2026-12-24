// node scripts/example-index.ts <hub>: the hub's index as JSON, by Malachite's own code: each note's links (null:
// one that resolves to nothing), backlinks, tags, number of code cells and callout kinds (an alias read as its kind,
// an unknown one as a note), and the unresolved links listed. For the example's check (`paperboat example check`)
// until Malachite has a headless one.
import fs from "node:fs";
import { Hub } from "../server/hub.ts";
import { Index } from "../server/noteIndex.ts";
import { calloutKind } from "../shared/reader/callouts.ts";

const root = process.argv[2];
const ix = new Index(new Hub(root));
ix.build();
const notes = [...ix.items.keys()].filter((p) => p.endsWith(".md")).sort();
const each = (f: (n: string) => unknown) => Object.fromEntries(notes.map((n) => [n, f(n)]));
// ponytail: a callout is a `> [!kind]` line, also inside a code fence; none of the hubs has one there
const callouts = (n: string) =>
  [...fs.readFileSync(`${root}/${n}`, "utf8").matchAll(/^>\s*\[!([\w-]+)\]/gm)].map((m) => calloutKind(m[1]).kind);
console.log(
  JSON.stringify({
    notes: notes.length,
    links: each((n) => ix.links(n).map((l) => l.path)),
    backlinks: each((n) => ix.backlinks(n)),
    tags: each((n) => ix.items.get(n)?.tags),
    cells: each((n) => ix.items.get(n)?.cells),
    callouts: each(callouts),
    unresolved: notes.flatMap((n) =>
      ix
        .links(n)
        .filter((l) => l.path === null)
        .map((l) => `${n}: ${l.link}`),
    ),
  }),
);
