// A plot's place in an exported page has the live plot's height from the start (client/exported.css), so the text under
// it stays where it is when the plot comes to life, going down the page and coming back up, on a phone and in a wide
// window; it comes to life before it is in view; with no script and on paper the place is the still picture's alone.
// In an exported site and in a note exported as one file. Needs the build and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { type Browser, chromium, type Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { noteHtml } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { Sessions } from "../server/sessions.ts";
import { siteOf } from "../server/site.ts";
import { chrome, makeHub, skip, tempDir } from "./browser.ts";
import { resultsFile } from "./pbr.ts";

// more words than a screen and its run-up hold, so that no plot is near at the start
const words = (n: number, what: string) => Array.from({ length: n }, (_, i) => `${what} ${i + 1}: words.`).join("\n\n");
const NOTE = `# Runs

${words(40, "Before")}

![[data/motor.pbr]]

After the run.

${words(20, "Between")}

![[data/two.csv]]

After two columns.

${words(20, "Further")}

![[data/one.csv]]

After one column.

${words(40, "Below")}
`;
const csv = (names: string) =>
  `t,${names}\n${Array.from({ length: 50 }, (_, i) => `${i},${names.split(",").map((_, k) => Math.sin(i / 7 + k))}`).join("\n")}\n`;

const tmp = tempDir("malachite-plotplace-");
let browser: Browser,
  server: http.Server,
  site = "",
  single = "";
before(async () => {
  if (skip) return;
  const dir = makeHub(path.join(tmp, "hub"), { id: "h_plotplace", name: "Rig hub" });
  const files = {
    "index.md": NOTE,
    "data/motor.pbr": await resultsFile({
      title: "Swing-up with the energy method, the gains retuned after the new encoder was mounted on the arm",
      signals: [
        { id: "a", name: "Pendulum angle from the upright position", unit: "rad" },
        { id: "b", name: "Arm angle from its rest position", unit: "rad" },
        { id: "c", name: "Motor voltage command before the limit", unit: "V" },
      ],
    }),
    "data/two.csv": csv("Tank level in metres above the drain,Pump command in per cent of full speed"),
    "data/one.csv": csv("level"),
  };
  for (const [f, t] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), t);
  }
  await siteOf(dir, path.join(tmp, "www"));
  const hub = new Hub(dir),
    index = new Index(hub);
  index.build();
  const sessions = new Sessions(
    hub,
    new Control(path.join(dir, "none.sock"), false),
    () => {},
    (l, f) => index.resolve(l, f),
  );
  const note = path.join(tmp, "note.html");
  fs.writeFileSync(note, (await noteHtml({ hub, index, sessions }, "index.md")).html);
  single = pathToFileURL(note).href;
  const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
  server = http.createServer((req, res) => {
    const f = path.join(tmp, "www", decodeURIComponent(new URL(req.url!, "http://x").pathname));
    if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" });
    res.end(fs.readFileSync(f));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  site = `http://127.0.0.1:${(server.address() as { port: number }).port}/index.html`;
  browser = await chromium.launch({ executablePath: chrome });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise((r) => server.close(r));
  fs.rmSync(tmp, { recursive: true, force: true });
});

const PHONE = { width: 390, height: 700 },
  WIDE = { width: 1280, height: 800 };

/** Where each paragraph after a plot stands in the page, however far it is scrolled. */
const places = (page: Page) =>
  page.locator(".doc p", { hasText: /^After / }).evaluateAll((all) => {
    const doc = all[0].closest(".doc")!.getBoundingClientRect();
    return all.map((p) => Math.round((p.getBoundingClientRect().top - doc.top) * 10) / 10);
  });
/** Scrolls what the page is scrolled in: the reader's body, else the window. */
const scrollTo = (page: Page, y: number) =>
  page.evaluate((y) => (document.querySelector(".pb-reader-body") ?? document.scrollingElement!).scrollTo(0, y), y);
const drawn = (page: Page) => page.locator(".plot-live canvas:visible").count();
/** The page from one end to the other, a screen's half at a time, waiting where a plot comes to life. */
async function walk(page: Page, down: boolean) {
  const end = await page.evaluate(() => {
    const s = document.querySelector(".pb-reader-body") ?? document.scrollingElement!;
    return s.scrollHeight - s.clientHeight;
  });
  for (let y = 0; y < end + 300; y += 300) {
    await scrollTo(page, down ? y : end - y);
    await page.waitForTimeout(120);
  }
  await page.waitForFunction(() => document.querySelectorAll(".plot-live canvas").length >= 3);
  await page.waitForTimeout(300);
}

for (const [what, address] of [
  ["an exported site", () => site],
  ["an exported note", () => single],
] as const)
  test(`${what}: the text under a plot stays where it is when the plot comes to life`, {
    skip,
    timeout: 90_000,
  }, async () => {
    for (const viewport of [PHONE, WIDE])
      for (const down of [true, false]) {
        const at = `${viewport.width} px, going ${down ? "down" : "up"}`;
        const page = await browser.newPage({ viewport });
        const wrong: string[] = [];
        page.on("pageerror", (e) => wrong.push(e.message));
        await page.goto(address());
        await page.locator(".csvplot[data-plot]").first().waitFor({ state: "attached" });
        if (what === "an exported site") await page.locator(".pb-reader-body .doc").waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await drawn(page), 0, `${at}: no plot is near yet`);
        const still = await places(page);
        assert.equal(still.length, 3);
        if (!down) {
          // to the end at once, as a link to the end does: the plots passed over are still pictures
          await scrollTo(page, 1e6);
          await page.waitForTimeout(300);
        }
        await walk(page, down);
        assert.deepEqual(await places(page), still, `${at}: nothing moved`);
        assert.deepEqual(wrong, []);
        await page.close();
      }
  });

test("a plot comes to life before it is in view, in the reader's body too", { skip, timeout: 60_000 }, async () => {
  for (const address of [site, single]) {
    const page = await browser.newPage({ viewport: PHONE });
    await page.goto(address);
    const first = page.locator(".csvplot[data-plot]").first();
    if (address === site) await page.locator(".pb-reader-body .doc").waitFor();
    // its top 200 px under the window's lower edge
    const under = (await first.evaluate((e) => e.getBoundingClientRect().top)) - PHONE.height - 200;
    await scrollTo(page, under);
    await first.locator(".plot-live canvas").first().waitFor({ state: "attached", timeout: 10_000 });
    assert.ok((await first.evaluate((e) => e.getBoundingClientRect().top)) > PHONE.height, "still out of view");
    await page.close();
  }
});

test("with no script and on paper a plot's place is its still picture's alone", {
  skip,
  timeout: 60_000,
}, async () => {
  /** Each plot's place and its still picture: how high. */
  const heights = (page: Page) =>
    page
      .locator(".csvplot[data-plot]")
      .evaluateAll((all) =>
        all.map((slot) => [
          slot.querySelector(".plot-place")!.getBoundingClientRect().height,
          slot.querySelector(".plot-still")!.getBoundingClientRect().height,
        ]),
      );
  const alone = async (page: Page, when: string) => {
    for (const [place, still] of await heights(page))
      assert.ok(still > 0 && place === still, `${when}: ${place} ${still}`);
  };
  for (const viewport of [PHONE, WIDE]) {
    const off = await browser.newContext({ viewport, javaScriptEnabled: false });
    const page = await off.newPage();
    for (const address of [site, single]) {
      await page.goto(address);
      await alone(page, `${viewport.width} px with no script`);
    }
    await off.close();
  }
  for (const address of [site, single]) {
    const page = await browser.newPage({ viewport: WIDE });
    await page.goto(address);
    if (address === site) await page.locator(".pb-reader-body .doc").waitFor();
    await walk(page, true);
    await page.emulateMedia({ media: "print" });
    await alone(page, "on paper");
    assert.equal(await page.locator(".plot-live:visible").count(), 0);
    assert.equal((await page.locator(".plot-still svg:visible").count()) > 0, true);
    await page.close();
  }
});

// a tapped point has a line of its own under a narrow plot: the drawing gives it the room, not the page
test("what a live plot adds to itself moves no text", { skip, timeout: 60_000 }, async () => {
  for (const address of [site, single]) {
    const page = await browser.newPage({ viewport: PHONE });
    await page.goto(address);
    if (address === site) await page.locator(".pb-reader-body .doc").waitFor();
    await walk(page, true);
    const was = await places(page);
    const two = page.locator(".csvplot[data-plot]").nth(1);
    await two.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await two.locator(".u-over").click();
    await two.locator(".pb-plot2d-readout.pinned").waitFor();
    await page.waitForTimeout(300);
    assert.deepEqual(await places(page), was, "a pinned point: nothing moved");
    await page.close();
  }
});
