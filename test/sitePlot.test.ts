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
  // enough after the plots that the page can scroll from either of them
  "runs.md": `# Runs\n\n![[data/motor.pbr]]\n\n![[data/run.csv]]\n\n${"Words after the plots.\n\n".repeat(30)}`,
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

test("a finger up from a plot scrolls the page and leaves the plot; across and two fingers move the plot alone", {
  skip: skip || (!chrome && "no Chrome (set CHROME)"),
  timeout: 90_000,
}, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 600 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await page.goto(`${at}guide/runs.html`);
  const live = page.locator(".mr-root .plot-live");
  await live.nth(1).locator("canvas").first().waitFor();
  /** A finger or two, each from a place to another, in small steps. */
  const touch = async (...ways: [x: number, y: number, dx: number, dy: number][]) => {
    const points = (k: number) => ways.map(([x, y, dx, dy], id) => ({ x: x + dx * k, y: y + dy * k, id }));
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(0) });
    for (let i = 1; i <= 30; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(i / 30) });
      await page.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(500);
  };
  const scrolled = () => page.locator(".pb-reader-body").evaluate((b) => b.scrollTop);
  for (const plot of [live.first(), live.nth(1)]) {
    const area = plot.locator(".u-over").first();
    /** The plot's middle, brought to the middle of the page first. */
    const middle = async () => {
      await area.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await page.waitForTimeout(200);
      const r = (await area.boundingBox())!;
      return [r.x + r.width / 2, r.y + r.height / 2] as const;
    };
    const drawn = () =>
      plot
        .locator("canvas")
        .first()
        .evaluate((c) => (c as HTMLCanvasElement).toDataURL());
    await middle();
    const before = await drawn();
    for (let swipe = 1; swipe <= 3; swipe++) {
      const [x, y] = await middle(),
        from = await scrolled();
      await touch([x, y, 0, -120]);
      assert.ok((await scrolled()) > from + 40, `the page scrolled, swipe ${swipe}`);
    }
    await middle();
    assert.equal(await drawn(), before, "the axes' ranges as before three swipes up");

    let [x, y] = await middle();
    let held = await scrolled();
    await touch([x, y, 80, 10]);
    assert.equal(await scrolled(), held, "a finger across doesn't scroll");
    const across = await drawn();
    assert.notEqual(across, before, "and moves the plot");

    [x, y] = await middle();
    held = await scrolled();
    await touch([x - 25, y, -50, 0], [x + 25, y, 50, 0]);
    assert.equal(await scrolled(), held, "two fingers don't scroll");
    assert.equal(await page.evaluate(() => visualViewport!.scale), 1, "nor zoom the page");
    assert.notEqual(await drawn(), across, "they zoom the plot");
  }
  await context.close();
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
