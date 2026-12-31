// The live plots of a note exported as one HTML file (server/noteHtml.ts, client/notePlot.tsx): a CSV's and a results
// file's plot are the app's own there, with their data inside the page, up to 8 MB a plot and 25 MB a page. Needs the
// build (dist/render.js, dist/note.css, dist/note-plot.js).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { NOTE_CSS, noteHtml, PLOT_JS } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { RENDER_JS, renderModule } from "../server/reader.ts";
import { Sessions } from "../server/sessions.ts";
import { chrome, makeHub, tempDir } from "./browser.ts";
import { resultsFile } from "./pbr.ts";

const skip = [RENDER_JS, NOTE_CSS, PLOT_JS].every((f) => fs.existsSync(f)) ? false : "no dist/ (npm run build)";

// the kit's reader is TypeScript, which Node doesn't read from node_modules
const bundled = await build({
  stdin: { contents: 'export * from "@paperboatlab/ui/pbr/node";', resolveDir: path.join(import.meta.dirname, "..") },
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const { memoryBytes, readResults }: typeof import("@paperboatlab/ui/pbr/node") = await import(
  `data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].contents).toString("base64")}`
);

const FLOW = "schema = 1\n";
const CSV = "t,theta,omega\n0,0,1\n0.1,0.5,0.8\n0.2,0.8,0.5\n0.3,1,0.1\n";
const RUN = await resultsFile({ source: { path: "runs/flow.pss", text: FLOW }, extras: true });
const FILES: Record<string, string | Buffer> = {
  "report.md": "# Rig\n\n![[runs/motor.pbr]]\n\n![[runs/motor.pbr#Command]]\n\n![[runs/run.csv]]\n",
  "plain.md": "# Plain\n\nNo plot here.\n",
  "runs/flow.pss": FLOW,
  "runs/run.csv": CSV,
  "runs/motor.pbr": RUN,
};

function hubIn(dir: string) {
  makeHub(dir, { id: "h_noteplot", name: "Rig hub" });
  for (const [p, t] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), t);
  }
  const hub = new Hub(dir),
    index = new Index(hub);
  index.build();
  const sessions = new Sessions(
    hub,
    new Control(path.join(dir, "none.sock"), false),
    () => {},
    (l, f) => index.resolve(l, f),
  );
  return { hub, index, sessions };
}

/** The data blocks of a page, by the file they are of. */
const dataOf = (html: string) =>
  new Map(
    [...html.matchAll(/<script type="application\/octet-stream" data-plot-data="([^"]*)">([^<]*)<\/script>/g)].map(
      ([, p, d]) => [p, Buffer.from(d, "base64")],
    ),
  );

test("an exported note takes each plot's data once: a run's tables and events alone", { skip }, async () => {
  const o = hubIn(path.join(tempDir("malachite-noteplot-"), "hub"));
  const { html } = await noteHtml(o, "report.md");
  assert.deepEqual(
    [...html.matchAll(/<div class="csvplot" data-plot="([^"]*)"(?: data-view="([^"]*)")?>/g)].map((m) => m.slice(1)),
    [
      ["runs/motor.pbr", undefined],
      ["runs/motor.pbr", "Command"],
      ["runs/run.csv", undefined],
    ],
  );
  const data = dataOf(html);
  assert.deepEqual([...data.keys()], ["runs/motor.pbr", "runs/run.csv"]);
  assert.equal(data.get("runs/run.csv")!.toString(), CSV);
  // the file has a copy of its source, a parameter and a log; none of them goes along
  const paths = async (b: Buffer) => (await readResults(memoryBytes(b))).pbr.parts.map((p) => p.path).sort();
  const whole = await paths(RUN),
    cut = await paths(data.get("runs/motor.pbr")!);
  assert.deepEqual(
    whole.filter((p) => !cut.includes(p)),
    ["log.csv", "parameters.csv", "sources/runs/flow.pss"],
  );
  assert.ok(cut.includes("events.csv"));
  assert.ok(!html.includes(Buffer.from("a line of the log").toString("base64")));
  const source = (await readResults(memoryBytes(data.get("runs/motor.pbr")!))).manifest.source as object[];
  assert.ok(!("copied" in source[0]), "no copy of the source is named");
  // the still pictures stay, for paper
  assert.match(html, /<svg[^>]*aria-label="Plot of runs\/motor\.pbr"/);
  assert.match(html, /<script type="module">/);
  // a page with no plot takes no script
  assert.ok(!/<script/i.test((await noteHtml(o, "plain.md")).html));
  // with no build of the script, the pictures are all there is
  const still = (await noteHtml(o, "report.md", undefined, undefined, path.join(o.hub.root, "none.js"))).html;
  assert.ok(!/<script|data-plot/i.test(still));
});

test("a plot is live up to 8 MB of data, a page up to 25 MB", { skip }, async () => {
  const r = await renderModule(),
    { live, taken } = r.livePlots(),
    mb = (n: number) => new Uint8Array(n * 1_000_000);
  assert.equal(live("a", mb(8)), undefined);
  assert.equal(live("big", mb(12)), "A still picture: a plot is live up to 8 MB of data, and this one has 12 MB.");
  assert.match(live("huge", 40_000_000)!, /this one has 40 MB/);
  assert.equal(live("a", mb(8)), undefined, "a file shown again is not counted again");
  assert.equal(live("b", mb(8)), undefined);
  assert.equal(live("c", mb(8)), undefined);
  assert.match(live("d", mb(2))!, /this one has 2 MB of data, and the page's live plots, 24 MB so far, stop at 25 MB/);
  assert.equal(live("e", mb(1)), undefined);
  assert.deepEqual([...taken.keys()], ["a", "b", "c", "e"]);
  // under a plot left a picture, the page says why
  const page = r.renderNote(
    { resolve: (l) => l, file: () => ({ size: CSV.length, text: CSV }), live: () => "Too much to take along." },
    "note.md",
    "![[runs/run.csv]]\n",
  );
  assert.match(page, /<div class="csvplot">[\s\S]*<\/div><div class="ofoot plot-why">Too much to take along\.<\/div>/);
});

test("in a browser the plots are the app's own, from the file alone", {
  skip: skip || (!chrome && "no Chrome (set CHROME)"),
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("malachite-noteplot-");
  const o = hubIn(path.join(tmp, "hub"));
  const file = path.join(tmp, "report.html");
  fs.writeFileSync(file, (await noteHtml(o, "report.md")).html);
  const browser = await chromium.launch({ executablePath: chrome! });
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 1400 } });
    const asked: string[] = [],
      errors: string[] = [];
    page.on("request", (r) => void (r.url().startsWith("data:") || asked.push(r.url())));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`file://${file}`);
    const live = page.locator(".plot-live");
    await live.nth(2).locator("canvas").first().waitFor();
    assert.equal(await live.count(), 3);
    const still = page.locator(".csvplot > .rd-wide > svg").first();
    assert.equal(await still.isVisible(), false);
    // the view a link names is the one shown; another signal of the run is added from the file's own data
    const named = page.locator('[data-view="Command"] .plot-live');
    const signal = (name: string) => named.getByRole("button", { name, exact: true });
    await signal("Command").waitFor();
    assert.equal(await signal("Motor speed").count(), 0);
    await named.getByRole("button", { name: "Add signal" }).click();
    await page.getByRole("checkbox", { name: /Motor speed/ }).check();
    await page.keyboard.press("Escape");
    // and hidden again by its key over the plot
    await signal("Motor speed").click();
    assert.equal(await signal("Motor speed").getAttribute("aria-pressed"), "false");
    await named.getByRole("button", { name: "Measure" }).click();
    await named
      .locator(".u-over")
      .first()
      .click({ position: { x: 300, y: 100 } });
    await named.getByText("Δt").waitFor();
    // the CSV's plot is framed on all four sides, as its still picture is
    const edges = await live.nth(2).evaluate((e) => {
      const canvas = e.querySelector("canvas")!,
        at = canvas.getBoundingClientRect(),
        over = e.querySelector(".u-over")!.getBoundingClientRect(),
        k = canvas.width / at.width;
      const x = (part: number) => (over.left - at.left + part * over.width) * k,
        y = (part: number) => (over.top - at.top + part * over.height) * k;
      /** The strongest pixel of the three across an edge, at a point of it. */
      const ink = (px: number, py: number, dx: number, dy: number) =>
        [-1, 0, 1]
          .map((i) => [...canvas.getContext("2d")!.getImageData(px + i * dx, py + i * dy, 1, 1).data])
          .sort((a, b) => b[3] - a[3] || a[0] - b[0])[0]
          .join();
      return {
        top: ink(x(0.37), y(0), 0, 1),
        right: ink(x(1) - 1, y(0.37), 1, 0),
        bottom: ink(x(0.37), y(1) - 1, 0, 1),
        left: ink(x(0), y(0.37), 1, 0),
      };
    });
    assert.deepEqual(edges, { top: edges.top, right: edges.top, bottom: edges.top, left: edges.top });
    // paper gets the still picture
    await page.emulateMedia({ media: "print" });
    assert.equal(await still.isVisible(), true);
    assert.equal(await live.first().isVisible(), false);
    assert.deepEqual(asked, [`file://${file}`], "nothing asked for but the file");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
