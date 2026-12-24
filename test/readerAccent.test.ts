// A hub's own accent and links (malachite#657): reader.toml's `accent` and `[[links]]` in the three places a hub is read:
// Read mode (/reader/), a site export (with reader.js, and as written, without script) and <malachite-reader> on another
// page. The reader's parts and what is drawn beside its frame (Search) take the accent; the links are keys at the end of
// the bar; a hub that sets neither is drawn as before. PB_SHOTS=<dir> saves screenshots, light and dark. Needs the build
// and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import { type Browser, chromium, type Locator, type Page } from "playwright-core";
import { siteOf } from "../server/site.ts";
import { chrome, makeHub, skip, startApp, tempDir } from "./browser.ts";

const PURPLE = { light: "rgb(103, 84, 146)", dark: "rgb(205, 187, 246)" };
const GREEN = { light: "rgb(57, 103, 89)", dark: "rgb(153, 208, 186)" };
const TOML = `title = "Furuta Lab"
accent = "purple"

[[links]]
title = "Lab site"
icon = "mark-paperboat"
url = "https://example.org/lab"

[[links]] # the second
title = "Write to us"
icon = "comment"
url = 'mailto:lab@example.org'

[[links]]
title = "No such icon"
icon = "nothing"
url = "https://example.org"
`;
const NOTES = {
  "index.md": "# Furuta Lab\n\nRead [the arm](arm.md) first.\n\n```toctree\n[[arm]]\n[[pendulum]]\n```\n",
  "arm.md": "# The arm\n\n## Motor\n\nIt turns the pendulum. See [the maker](https://example.org/motor).\n",
  "pendulum.md": "# The pendulum\n\nIt hangs from the arm.\n",
};
const fixture = (root: string, toml?: string) => {
  for (const [f, t] of Object.entries(NOTES)) fs.writeFileSync(path.join(root, f), t);
  fs.mkdirSync(path.join(root, ".paperboat"), { recursive: true });
  if (toml) fs.writeFileSync(path.join(root, ".paperboat", "reader.toml"), toml);
  return root;
};

const colour = (l: Locator) => l.evaluate((e) => getComputedStyle(e).color);
const shots = async (page: Page, name: string, scheme: string) => {
  if (!process.env.PB_SHOTS) return;
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); // no focus ring on Search
  await page.screenshot({ path: path.join(process.env.PB_SHOTS, `${name}-${scheme}.png`) });
};

/** The reader on `page`: its page numbers, links and Search in `accent`, and the two good links in the bar. */
async function looks(page: Page, where: string, scheme: "light" | "dark", accent = PURPLE) {
  const at = `${where}, ${scheme}`;
  await page.locator(".pb-reader-pn b").first().waitFor({ timeout: 15_000 });
  assert.equal(await colour(page.locator(".pb-reader-pn b").first()), accent[scheme], `${at}: next`);
  assert.equal(await colour(page.locator(".pb-reader-num").first()), accent[scheme], `${at}: a page's number`);
  const links = page.locator(".pb-reader-link");
  const said = await links.evaluateAll((ls) =>
    ls.map((l) => ["aria-label", "title", "href", "target", "rel"].map((k) => l.getAttribute(k))),
  );
  if (accent === GREEN) return assert.deepEqual(said, [], `${at}: no links`);
  assert.deepEqual(
    said,
    [
      ["Lab site", "Lab site", "https://example.org/lab", "_blank", "noreferrer"],
      ["Write to us", "Write to us", "mailto:lab@example.org", null, null],
    ],
    at,
  );
  // Search is drawn beside the reader's frame
  await page.locator(".pb-reader-search").click();
  const row = page.locator('.search-row[aria-selected="true"] .pb-icon').first();
  await row.waitFor();
  assert.equal(await colour(row), accent[scheme], `${at}: Search`);
  await page.keyboard.press("Escape");
  await row.waitFor({ state: "detached" });
}

test("Read mode: the hub's accent and links, and Malachite's green without them", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-accent-"),
    hub = fixture(makeHub(path.join(tmp, "hub"), { id: "h_accent", name: "Furuta Lab" }), TOML);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    for (const scheme of ["light", "dark"] as const) {
      const page = await (
        await browser.newContext({ viewport: { width: 1200, height: 720 }, colorScheme: scheme })
      ).newPage();
      await page.goto(`${url}reader/`);
      await looks(page, "Read mode", scheme);
      await shots(page, "accent-read", scheme);
    }
    fs.rmSync(path.join(hub, ".paperboat", "reader.toml"));
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 720 } })).newPage();
    await page.goto(`${url}reader/`);
    await looks(page, "Read mode, no reader.toml", "light", GREEN);
  } finally {
    await close();
  }
});

let tmp = "",
  server: http.Server,
  url = "",
  browser: Browser;
before(async () => {
  if (skip) return;
  tmp = tempDir("malachite-accent-site-");
  for (const [name, toml] of [
    ["own", TOML],
    ["plain", 'title = "Furuta Lab"\n'],
  ] as const) {
    const hub = fixture(makeHub(path.join(tmp, `hub-${name}`), { id: `h_accent_${name}`, name: "Furuta Lab" }), toml);
    await siteOf(hub, path.join(tmp, "www", name), undefined);
  }
  fs.writeFileSync(
    path.join(tmp, "www", "host.html"),
    `<!doctype html><html><head><meta charset="utf-8"><title>Host</title><script type="module" src="/own/reader.js"></script></head>
<body style="margin:0;color:red"><p id="host">Their page</p><malachite-reader src="/own/" style="height:90vh"></malachite-reader></body></html>`,
  );
  const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
  server = http.createServer((req, res) => {
    const file = path.join(
      tmp,
      "www",
      path.normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)),
    );
    if (!file.startsWith(path.join(tmp, "www")) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile())
      return void res.writeHead(404).end();
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  browser = await chromium.launch({ executablePath: chrome });
});
after(async () => {
  if (skip) return;
  await browser?.close();
  server?.closeAllConnections();
  await new Promise((r) => server?.close(r));
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("a site export and <malachite-reader>: the same accent and links; another page keeps its own colours", {
  skip,
  timeout: 120_000,
}, async () => {
  for (const scheme of ["light", "dark"] as const) {
    const page = await (
      await browser.newContext({ viewport: { width: 1200, height: 720 }, colorScheme: scheme })
    ).newPage();
    await page.goto(`${url}own/index.html`);
    await looks(page, "the export", scheme);
    await shots(page, "accent-site", scheme);
    await page.setViewportSize({ width: 390, height: 720 });
    assert.equal(await page.locator(".pb-reader-link:visible").count(), 2, "a phone has the links too");
    // once the bar and the contents have folded: nothing wider than the window
    await page.locator(".pb-reader-contents.hidden").waitFor();
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    await shots(page, "accent-site-390", scheme);
    await page.setViewportSize({ width: 1200, height: 720 });
    await page.goto(`${url}host.html`);
    await looks(page, "the element", scheme);
    assert.equal(await colour(page.locator("#host")), "rgb(255, 0, 0)");
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute("data-accent")), false);
    await shots(page, "accent-element", scheme);
    await page.goto(`${url}plain/index.html`);
    await looks(page, "an export without them", scheme, GREEN);
    await shots(page, "accent-none", scheme);
    await page.context().close();
  }
});

test("an exported page read without script: its accent, and the links as keys with their icons", {
  skip,
  timeout: 60_000,
}, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 600 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${url}own/arm.html`);
  assert.equal(await colour(page.locator(".reader-doc a").first()), PURPLE.light);
  const links = page.locator(".site-bar .site-links a");
  assert.deepEqual(
    await links.evaluateAll((ls) => ls.map((l) => [l.getAttribute("aria-label"), l.getAttribute("href")])),
    [
      ["Lab site", "https://example.org/lab"],
      ["Write to us", "mailto:lab@example.org"],
    ],
  );
  for (const l of await links.all()) {
    const drawn = await l.locator("svg.pb-icon").boundingBox();
    assert.ok(drawn && drawn.width === 16 && drawn.height === 16, "its icon");
    assert.equal(await l.innerText(), "");
  }
  await shots(page, "accent-noscript", "light");
  await ctx.close();
  // a hub that sets neither: nothing of them in its files
  const site = path.join(tmp, "www", "plain");
  for (const f of ["index.html", "arm.html", "reader/contents.json"])
    assert.doesNotMatch(fs.readFileSync(path.join(site, f), "utf8"), /data-accent|site-links|"accent"|"links"/, f);
});
