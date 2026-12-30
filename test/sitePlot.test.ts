// The live plots of an exported site (server/site.ts, client/reader/plots.ts): each plot's data a file beside the pages,
// drawn by plot.js where the reader has the page; inside <malachite-reader> on another page it stays its still picture.
// Needs the build (dist/render.js, dist/site/).
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import { type Browser, chromium } from "playwright-core";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { Index } from "../server/noteIndex.ts";
import { RENDER_JS } from "../server/reader.ts";
import { Sessions } from "../server/sessions.ts";
import { exportSite, SITE_DIST } from "../server/site.ts";
import { chrome, makeHub, tempDir } from "./browser.ts";
import { resultsFile } from "./pbr.ts";

const built = [RENDER_JS, path.join(SITE_DIST, "reader.js"), path.join(SITE_DIST, "plot.js")].every((f) =>
  fs.existsSync(f),
);
const skip = built ? false : "no dist/ (npm run build)";

const FILES: Record<string, string | Buffer> = {
  "index.md": "# Rig guide\n\nRead this first.\n\n```toctree\n[[runs]]\n[[words]]\n```\n",
  "runs.md": "# Runs\n\n![[data/motor.pbr]]\n\n![[data/run.csv]]\n",
  "words.md": "# Words\n\nNo plot here.\n",
  "data/motor.pbr": await resultsFile({ extras: true }),
  "data/run.csv": "t,theta,omega\n0,0,1\n0.1,0.5,0.8\n0.2,0.8,0.5\n0.3,1,0.1\n",
};

function open(dir: string, files: Record<string, string | Buffer>) {
  makeHub(dir, { id: "h_siteplot", name: "Rig hub" });
  for (const [p, t] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), t);
  }
  const hub = new Hub(dir, { readOnly: true }),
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

let tmp = "",
  at = "",
  site: http.Server,
  browser: Browser;
if (!skip) {
  before(async () => {
    tmp = tempDir("malachite-siteplot-");
    await exportSite(open(path.join(tmp, "hub"), FILES), path.join(tmp, "www/guide"));
    fs.writeFileSync(
      path.join(tmp, "www/host.html"),
      `<!doctype html><script type="module" src="/guide/reader.js"></script>
       <malachite-reader src="/guide/" page="runs" style="height:900px"></malachite-reader>`,
    );
    const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
    site = http.createServer((req, res) => {
      const f = path.join(tmp, "www", decodeURIComponent(new URL(req.url!, "http://x").pathname));
      if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return res.writeHead(404).end();
      res.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" });
      res.end(fs.readFileSync(f));
    });
    await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
    at = `http://127.0.0.1:${(site.address() as { port: number }).port}/`;
    if (chrome) browser = await chromium.launch({ executablePath: chrome });
  });
  after(async () => {
    await browser?.close();
    await new Promise((r) => site?.close(r));
  });
}

test("the export holds each plot's data beside the pages, a run's cut down, and the script for them", {
  skip,
}, async () => {
  const has = (f: string) => fs.existsSync(path.join(tmp, "www/guide", f));
  assert.ok(has("plot.js") && has("reader/plots/data/motor.pbr") && has("reader/plots/data/run.csv"));
  // the hub's own files are not shown, so they don't go: only what the plots are drawn from
  assert.ok(!has("data/motor.pbr") && !has("data/run.csv"));
  const cut = fs.readFileSync(path.join(tmp, "www/guide/reader/plots/data/motor.pbr"));
  assert.ok(!cut.includes("log.csv") && !cut.includes("parameters.csv"), "no log, no parameters");
  assert.ok(cut.includes("events.csv"));
  const page = fs.readFileSync(path.join(tmp, "www/guide/runs.html"), "utf8");
  assert.match(page, /<div class="csvplot" data-plot="data\/motor\.pbr">/);
  assert.match(page, /<svg[^>]*aria-label="Plot of data\/motor\.pbr"/, "the still picture, for a page with no script");
  // a site with no plot takes no script for one
  await exportSite(
    open(path.join(tmp, "plain"), { "index.md": "# Plain\n\nWords alone.\n" }),
    path.join(tmp, "plain-site"),
  );
  assert.ok(!fs.existsSync(path.join(tmp, "plain-site/plot.js")));
  assert.ok(!fs.existsSync(path.join(tmp, "plain-site/reader/plots")));
});

test("on the export's own page the plots are live, also after moving between pages", {
  skip: skip || (!chrome && "no Chrome (set CHROME)"),
  timeout: 60_000,
}, async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1200 } });
  const wrong: string[] = [],
    loaded: string[] = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  page.on("request", (r) => loaded.push(new URL(r.url()).pathname));
  await page.goto(`${at}guide/words.html`);
  await page.locator(".mr-root h1").getByText("Words").waitFor();
  assert.ok(!loaded.includes("/guide/plot.js"), "no script for plots on a page with none");
  await page.getByRole("navigation", { name: "Contents" }).getByRole("button", { name: "Runs" }).click();
  const live = page.locator(".mr-root .plot-live");
  await live.nth(1).locator("canvas").first().waitFor();
  assert.equal(await live.count(), 2);
  assert.equal(await page.locator(".csvplot > .rd-wide > svg").first().isVisible(), false);
  await live.first().getByRole("button", { name: "Motor speed", exact: true }).waitFor();
  await live.first().getByRole("button", { name: "Measure" }).click();
  assert.ok(loaded.includes("/guide/reader/plots/data/motor.pbr"));
  // away and back: drawn again, and nothing went wrong
  await page.goBack();
  await page.locator(".mr-root h1").getByText("Words").waitFor();
  await page.goForward();
  await live.nth(1).locator("canvas").first().waitFor();
  assert.deepEqual(wrong, []);
  await page.close();
});

test("inside <malachite-reader> on another page a plot stays its still picture", {
  skip: skip || (!chrome && "no Chrome (set CHROME)"),
  timeout: 60_000,
}, async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1200 } });
  await page.goto(`${at}host.html`);
  const reader = page.locator("malachite-reader");
  await reader.locator("svg.rd-plot").first().waitFor();
  await page.waitForTimeout(1500);
  assert.equal(await reader.locator(".plot-live").count(), 0);
  assert.equal(await reader.locator("svg.rd-plot").first().isVisible(), true);
  await page.close();
});
