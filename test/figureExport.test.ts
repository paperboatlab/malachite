// The JulixPlot figures of a note exported as one HTML file (server/noteHtml.ts, client/noteFigure.ts) and of an
// exported site (server/site.ts, client/reader/figures.ts): live there as in the app, from what the export holds, up to
// 8 MB a figure and 25 MB a page. Needs the build (dist/) and, for the pages, a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import { type Browser, chromium } from "playwright-core";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { FIGURE_JS, NOTE_CSS, noteHtml } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { RENDER_JS, renderModule } from "../server/reader.ts";
import { Sessions } from "../server/sessions.ts";
import { exportSite, SITE_DIST } from "../server/site.ts";
import { chrome, makeHub, tempDir } from "./browser.ts";
import { figure, GL, noteOf } from "./figureNote.ts";

const built = [RENDER_JS, NOTE_CSS, FIGURE_JS, path.join(SITE_DIST, "figure.js")].every((f) => fs.existsSync(f));
const skip = built ? false : "no dist/ (npm run build)";
const inBrowser = skip || (!chrome && "no Chrome (set CHROME)");

function open(dir: string) {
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
    tmp = tempDir("mlc-figexport-");
    const dir = makeHub(path.join(tmp, "hub"), { id: "h_figx", name: "Figures hub" });
    noteOf(dir, ["lines", "surface"]);
    fs.writeFileSync(path.join(dir, "index.md"), "# Guide\n\n```toctree\n[[words]]\n[[fig]]\n```\n");
    fs.writeFileSync(path.join(dir, "words.md"), "# Words\n\nNo figure here.\n");
    await exportSite(open(dir), path.join(tmp, "www/guide"));
    fs.writeFileSync(
      path.join(tmp, "www/host.html"),
      `<!doctype html><script type="module" src="/guide/reader.js"></script>
       <malachite-reader src="/guide/" page="fig" style="height:900px"></malachite-reader>`,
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
    if (chrome) browser = await chromium.launch({ executablePath: chrome, args: GL });
  });
  after(async () => {
    await browser?.close();
    await new Promise((r) => site?.close(r));
  });
}

test("a figure is live up to 8 MB, and shares a page's 25 MB with its plots", { skip }, async () => {
  const r = await renderModule(),
    page = r.livePlots(),
    of = (mb: number, c = "a") => c.repeat(mb * 1_000_000);
  assert.deepEqual(page.figure(of(8)), { name: "0" });
  assert.deepEqual(page.figure(of(8)), { name: "0" }, "one shown again is not counted again");
  assert.deepEqual(page.figure(of(12)), {
    why: "A still picture: a figure is live up to 8 MB of data, and this one has 12 MB.",
  });
  assert.equal(page.live("runs/a.csv", new Uint8Array(8_000_000)), undefined);
  assert.deepEqual(page.figure(of(8, "b")), { name: "1" });
  assert.deepEqual(page.figure(of(2, "c")), {
    why: "A still picture: this one has 2 MB of data, and the page's live plots and figures, 24 MB so far, stop at 25 MB.",
  });
  assert.match(page.live("runs/b.csv", new Uint8Array(2_000_000))!, /the page's live plots and figures, 24 MB so far/);
  assert.equal(page.figures.size, 2);
});

test("an exported note holds each figure and the script that draws it; without one, the picture", {
  skip,
}, async () => {
  const o = open(path.join(tmp, "hub"));
  const { html } = await noteHtml(o, "fig.md");
  assert.match(html, /<div class="figure-slot" data-figure="0"><img alt="lines" src="data:image\/svg\+xml/);
  const held = [...html.matchAll(/<script type="application\/json" data-figure-data="(\d)">([^<]*)<\/script>/g)];
  assert.deepEqual(
    held.map(([, n, file]) => [n, JSON.parse(file)]),
    [
      ["0", JSON.parse(figure("lines"))],
      ["1", JSON.parse(figure("surface"))],
    ],
  );
  assert.ok(!/<script/i.test((await noteHtml(o, "words.md")).html), "none for a note with no figure");
  const none = path.join(o.hub.root, "none.js");
  const still = (await noteHtml(o, "fig.md", undefined, undefined, none, none)).html;
  assert.ok(!/<script|data-figure/i.test(still));
});

test("in a browser an exported note's figures are live, from the file alone", {
  skip: inBrowser,
  timeout: 120_000,
}, async () => {
  const file = path.join(tmp, "fig.html");
  fs.writeFileSync(file, (await noteHtml(open(path.join(tmp, "hub")), "fig.md")).html);
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  const asked: string[] = [],
    errors: string[] = [];
  page.on("request", (r) => void (/^(data|blob):/.test(r.url()) || asked.push(r.url())));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`file://${file}`);
  const slots = page.locator(".figure-slot");
  await slots.first().locator(".figure-live .u-over").waitFor({ timeout: 30_000 });
  const box = (await slots.first().boundingBox())!;
  assert.deepEqual([box.width, box.height], [400, 300], "the picture's place and size");
  assert.equal(await slots.first().locator(":scope > img").isVisible(), false);
  await slots.nth(1).scrollIntoViewIfNeeded();
  await slots.nth(1).locator(".figure-live .fig-ax3-stage canvas").waitFor({ timeout: 30_000 });
  await page.emulateMedia({ media: "print" });
  assert.equal(await slots.first().locator(":scope > img").isVisible(), true, "paper gets the picture");
  assert.equal(await slots.first().locator(".figure-live").isVisible(), false);
  assert.deepEqual(asked, [`file://${file}`], "nothing asked for but the file");
  assert.deepEqual(errors, []);
  await page.close();
});

test("an exported site holds each figure's file and the script, and only then", { skip }, async () => {
  const files = fs.readdirSync(path.join(tmp, "www/guide/reader/figures"));
  assert.equal(files.length, 2);
  assert.ok(files.every((f) => /^[0-9a-f]{20}\.json$/.test(f)));
  assert.ok(fs.existsSync(path.join(tmp, "www/guide/figure.js")));
  const text = fs.readFileSync(path.join(tmp, "www/guide/fig.html"), "utf8");
  assert.match(text, /<div class="figure-slot" data-figure="[0-9a-f]{20}"><img /);
  const plain = makeHub(path.join(tmp, "plain"), { id: "h_plain", name: "Plain hub" });
  fs.writeFileSync(path.join(plain, "index.md"), "# Plain\n\nWords alone.\n");
  await exportSite(open(plain), path.join(tmp, "plain-site"));
  assert.ok(!fs.existsSync(path.join(tmp, "plain-site/figure.js")));
  assert.ok(!fs.existsSync(path.join(tmp, "plain-site/reader/figures")));
});

test("on the export's own page the figures are live, after moving between pages too", {
  skip: inBrowser,
  timeout: 120_000,
}, async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const wrong: string[] = [],
    loaded: string[] = [];
  page.on("pageerror", (e) => wrong.push(e.message));
  page.on("request", (r) => loaded.push(new URL(r.url()).pathname));
  await page.goto(`${at}guide/words.html`);
  await page.locator(".mr-root h1").getByText("Words").waitFor();
  assert.ok(!loaded.includes("/guide/figure.js"), "no script for figures on a page with none");
  await page
    .getByRole("navigation", { name: "Contents" })
    .getByRole("button", { name: "Figures", exact: true })
    .click();
  const live = page.locator(".mr-root .figure-live");
  await live.first().locator(".u-over").waitFor({ timeout: 30_000 });
  assert.ok(loaded.includes("/guide/figure.js"));
  await live.first().getByRole("button", { name: "Measure" }).click();
  await page.goBack();
  await page.locator(".mr-root h1").getByText("Words").waitFor();
  await page.goForward();
  await live.first().locator(".u-over").waitFor({ timeout: 30_000 });
  assert.deepEqual(wrong, []);
  await page.close();
});

test("inside <malachite-reader> on another page a figure stays its picture", {
  skip: inBrowser,
  timeout: 60_000,
}, async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await page.goto(`${at}host.html`);
  const slot = page.locator("malachite-reader .figure-slot").first();
  await slot.locator(":scope > img").waitFor();
  await page.waitForTimeout(1500);
  assert.equal(await page.locator("malachite-reader .figure-live").count(), 0);
  assert.equal(await slot.locator(":scope > img").isVisible(), true);
  await page.close();
});
