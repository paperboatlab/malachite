// A results file (`.pbr`) in a page the server draws (the reader, a site export, a note as HTML): what stands beside its
// name, for each thing that can become of a run and of the file it was made of; and what can't be drawn, said and not
// drawn. Needs the build (npm run build). The plot itself, and the kept page, are in reader.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import type { ResultsFiles } from "../shared/reader/render.server.ts";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { Index } from "../server/noteIndex.ts";
import { RENDER_JS, readerPage, renderModule } from "../server/reader.ts";
import { Sessions } from "../server/sessions.ts";
import { makeHub, tempDir } from "./browser.ts";
import { resultsFile } from "./pbr.ts";

const skip = fs.existsSync(RENDER_JS) ? false : "no dist/render.js (npm run build)";
const tmp = tempDir("malachite-still-");
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const FLOW = "a flow";
const source = { path: "flows/arm.psf", text: FLOW };
let hubs = 0;
/** A page of a hub with these files: its HTML, with what the renderer is told besides. */
async function page(files: Record<string, string | Buffer>, links: Parameters<typeof readerPage>[2] = {}) {
  const dir = makeHub(path.join(tmp, `hub${++hubs}`), { id: `h_still${hubs}`, name: "Still" });
  for (const [p, t] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), t);
  }
  return shown(dir, links);
}
async function shown(dir: string, links: Parameters<typeof readerPage>[2] = {}) {
  const hub = new Hub(dir),
    index = new Index(hub);
  index.build();
  const none = new Control(path.join(dir, "none.sock"), false);
  const sessions = new Sessions(
    hub,
    none,
    () => {},
    (l, f) => index.resolve(l, f),
  );
  return (await readerPage({ hub, index, sessions }, "a.md", links)).html;
}
/** The words beside the file's name. */
const states = (html: string) =>
  [...html.matchAll(/<span class="(?:rstate [a-z]+|tag)"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1]);
const NOTE = "![[runs/x.pbr]]\n";

test("beside its name: how the run ended, whether its data is still the run's, and its source now", {
  skip,
}, async () => {
  const of = async (o: Parameters<typeof resultsFile>[0], flow: string | null = FLOW) =>
    states(
      await page({
        "a.md": NOTE,
        "runs/x.pbr": await resultsFile({ source, ...o }),
        ...(flow !== null && { "flows/arm.psf": flow }),
      }),
    );
  assert.deepEqual(await of({}), ["results"]);
  assert.deepEqual(await of({ guaranteed: true }), ["results", "guaranteed"]);
  assert.deepEqual(await of({ status: "stopped", guaranteed: true }), ["results", "stopped"]);
  assert.deepEqual(await of({ status: "failed" }), ["results", "failed"]);
  // a file whose data was edited is not what the run gave, until the edit is undone
  assert.deepEqual(await of({ guaranteed: true, edited: "Set 3 values" }), ["results", "Edited"]);
  assert.deepEqual(await of({ guaranteed: true, edited: "Set 3 values", undone: true }), ["results", "guaranteed"]);
  assert.deepEqual(await of({ guaranteed: true }, "another flow"), ["results", "guaranteed", "stale · source changed"]);
  assert.deepEqual(await of({}, null), ["results", "source not here"]);
});

test("a source the reader leaves out is not named", { skip }, async () => {
  const files = { "a.md": NOTE, "runs/x.pbr": await resultsFile({ source }), "flows/arm.psf": "changed" };
  assert.match(await page(files), /flows\/arm\.psf · Simplicial/);
  const html = await page(files, { hidden: (p) => p.startsWith("flows/") });
  assert.doesNotMatch(html, /arm\.psf|stale/);
  assert.match(html, /<span class="pbrfacts">Simplicial/);
});

test("a file written again is drawn again", { skip }, async () => {
  const file = path.join(tmp, "again.pbr");
  const at = { "a.md": NOTE, "runs/x.pbr": await resultsFile({ status: "failed" }) };
  assert.deepEqual(states(await page(at)), ["results", "failed"]);
  fs.writeFileSync(file, await resultsFile({ status: "stopped" }));
  fs.renameSync(file, path.join(tmp, `hub${hubs}`, "runs/x.pbr"));
  assert.deepEqual(states(await shown(path.join(tmp, `hub${hubs}`))), ["results", "stopped"]);
});

test("a file that is no results file says so, and the rest of the page stands", { skip }, async () => {
  const html = await page({ "a.md": `${NOTE}\nStill here.\n`, "runs/x.pbr": "PK" });
  assert.match(html, /Can't draw <b>runs\/x\.pbr<\/b>: it isn&#39;t a results file, or it is damaged\./);
  assert.doesNotMatch(html, /<svg class="rd-plot"/);
  assert.match(html, /Still here\./);
});

test("each plot of a page has its own names, and a link to nothing is told as often as ever", { skip }, async () => {
  const told: string[] = [],
    alone: string[] = [];
  await page({ "a.md": "[[nowhere]]\n" }, { miss: (m) => alone.push(m.target) });
  const html = await page(
    {
      "a.md": "![[runs/x.pbr]]\n\n![[runs/x.pbr#Command]]\n\n![[runs/x-y.pbr]]\n\n![](runs/x.pbr)\n\n[[nowhere]]\n",
      "runs/x.pbr": await resultsFile(),
      "runs/x-y.pbr": await resultsFile(),
    },
    { miss: (m) => told.push(m.target) },
  );
  assert.equal(html.match(/<svg class="rd-plot"/g)?.length, 4);
  const ids = [...html.matchAll(/<clipPath id="([^"]*)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, 6, "the first one twice is one picture, drawn wide and narrow");
  const used = [...html.matchAll(/clip-path="url\(#([^)]*)\)"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(used)].sort(), [...new Set(ids)].sort());
  assert.deepEqual([...new Set(told)], ["nowhere"]);
  assert.deepEqual(told, alone, "as often as in a note with no results file");
});

test("a `$` in a file's name stands in its plot's label as it is written", { skip }, async () => {
  const html = await page({ "a.md": "![[runs/a $1 $' b.pbr]]\n", "runs/a $1 $' b.pbr": await resultsFile() });
  assert.match(html, /<svg class="rd-plot" role="img" aria-label="Plot of runs\/a \$1 \$(?:'|&#39;) b\.pbr" /);
});

test("data over the limit is not read to its end, the same file is read once, and it is closed", { skip }, async () => {
  const r = await renderModule(),
    file = await resultsFile();
  let open = 0,
    read = 0;
  const files: ResultsFiles = {
    open: () => {
      open++;
      return {
        size: file.length,
        version: "1",
        read: async (a, b) => {
          read++;
          return new Uint8Array(file.subarray(a, b));
        },
        close: () => void open--,
      };
    },
    hash: () => null,
  };
  const draw = (most?: number) => r.renderResults({ resolve: (l) => l }, "a.md", NOTE, files, most);
  assert.match(await draw(), /<svg class="rd-plot"/);
  const long = await draw(1000);
  assert.match(long, /Can't draw <b>runs\/x\.pbr<\/b>: its data is too long for a still picture\./);
  assert.match(long, /Simplicial 0\.17\.0/, "what it is, still");
  // as it was, it is not read again
  const reads = read;
  assert.equal(await draw(1000), long);
  assert.equal(read, reads);
  assert.equal(open, 0);
});

test("a CSV's numbers along an axis never read the same, a Unix time or a narrow range of a large value", {
  skip,
}, async () => {
  const rows = [0, 1, 2, 3].map((i) => `${1766700000 + i * 200},${1000000 + i}`);
  const html = await page({ "a.md": "![[log.csv]]\n", "log.csv": `t,count\n${rows.join("\n")}\n` });
  for (const svg of html.match(/<svg class="rd-plot(-small)?"[\s\S]*?<\/svg>/g)!) {
    for (const anchor of ["middle", "end"]) {
      // the last middle text is the axis' name, not a number
      const found = [...svg.matchAll(new RegExp(`<text[^>]* text-anchor="${anchor}"[^>]*>([^<]*)<`, "g"))].map(
        (m) => m[1],
      );
      const numbers = found.filter((t) => /^-?[\d.]+(e[+-]?\d+)?$/.test(t!));
      assert.ok(numbers.length > 1, `${anchor}: ${found}`);
      assert.equal(new Set(numbers).size, numbers.length, `${anchor}: ${numbers}`);
    }
  }
});
