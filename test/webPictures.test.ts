// Pictures from the web (malachite#599): ![[https://…png]] drawn as a hub picture wherever a note is, loaded by the
// reader's own browser with no referrer; one that can't load, a card with its address; any other address, a link. The
// pictures are served by this test on 127.0.0.1. Needs the build (npm run build) and a Chrome (set CHROME).
// PB_SHOTS=<dir> keeps screenshots.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { test } from "node:test";
import { chromium, type Locator, type Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { NOTE_CSS, noteHtml } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { RENDER_JS } from "../server/reader.ts";
import { Sessions } from "../server/sessions.ts";
import { readCode, spoken } from "../server/shareCode.ts";
import { chrome, CTRL, END, makeHub, PAPERBOAT_WINDOW, skip, startApp, tempDir, waitForFile } from "./browser.ts";
import { png } from "./png.ts";

const PICTURE = png(320, 180, [40, 120, 100]);
const unbuilt = fs.existsSync(RENDER_JS) && fs.existsSync(NOTE_CSS) ? false : "no dist/ (npm run build)";

/** Pictures on this computer: `/ok.png` is one, any other path is not there. What was asked, and its referrer. */
async function pictures() {
  const asked: { url: string; referer?: string }[] = [];
  const server = http.createServer((q, s) => {
    asked.push({ url: q.url!, referer: q.headers.referer });
    if (q.url!.startsWith("/ok.png") || q.url!.startsWith("/badge"))
      s.writeHead(200, { "content-type": "image/png" }).end(PICTURE);
    else s.writeHead(404).end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  return {
    base,
    asked,
    close() {
      server.closeAllConnections();
      return new Promise((r) => server.close(r));
    },
  };
}
const noReferrer = (asked: { url: string; referer?: string }[]) => {
  assert.ok(asked.length, "the pictures were asked for");
  assert.deepEqual(
    asked.filter((a) => a.referer !== undefined),
    [],
    "no referrer with any picture",
  );
};

function write(dir: string, files: Record<string, string | Buffer>) {
  for (const [f, t] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), t);
  }
}
/** The note the browsers open: a picture alone, one with a label, one in a line, one that isn't there, an address that
 *  is no picture, a hub picture to compare with, and an embedded note with two of its own. */
const files = (base: string) => ({
  "n.md": `# Pictures

![[${base}/ok.png]]

![[${base}/ok.png?labelled|Arm error]]

In a line ![[${base}/ok.png?inline|inline]] here.

![[${base}/gone.png|Gone]]

![[https://example.org/report.pdf]]

![Markdown alone](${base}/badge?md)

Inline ![in text](${base}/ok.png?mdline) here.

![](${base}/gone.png?md)

![[hub.png]]

![[other]]
`,
  "other.md": `# Other\n\n![[${base}/ok.png?embedded|Within]]\n\n![[${base}/gone.png?embedded]]\n`,
  "hub.png": PICTURE,
});

const loaded = (img: Locator) =>
  img.evaluate(async (e) => {
    await (e as HTMLImageElement).decode();
    return [(e as HTMLImageElement).naturalWidth, e.getBoundingClientRect().width];
  });

/** What a page with the note open shows of its pictures. */
async function shown(page: Page, base: string) {
  const doc = page.locator(".pm-doc");
  const img = (end: string) => doc.locator(`img[src="${base}/ok.png${end}"]`);
  const hub = doc.locator('img[alt="hub.png"]');
  const width = (await loaded(hub))[1];
  for (const end of ["", "?labelled", "?inline", "?embedded"]) {
    assert.deepEqual(await loaded(img(end)), [320, width], `ok.png${end}: loaded, as wide as the hub's`);
  }
  assert.equal(await img("").getAttribute("alt"), `${base}/ok.png`);
  assert.equal(await img("?labelled").getAttribute("alt"), "Arm error");
  const figure = (end: string) => doc.locator("figure", { has: page.locator(`img[src="${base}/ok.png${end}"]`) });
  assert.equal(await figure("?labelled").locator("figcaption").innerText(), "Arm error");
  assert.equal(await figure("").locator("figcaption").count(), 0);
  // Markdown's, alone (its caption a field under it) and in a line; an address need not name a picture there
  const badge = doc.locator(`img[src="${base}/badge?md"]`);
  assert.deepEqual(await loaded(badge), [320, width]);
  assert.equal(await badge.getAttribute("alt"), "Markdown alone");
  assert.equal((await loaded(img("?mdline")))[0], 320);
  assert.equal(await doc.getByRole("textbox", { name: "Caption" }).first().inputValue(), "Markdown alone");
  // one that isn't there: a card, its address a link, never a word about the hub
  for (const end of ["/gone.png", "/gone.png?embedded", "/gone.png?md"]) {
    const card = doc.locator(".embed-card.web-failed", { has: page.locator(`a[href="${base}${end}"]`) });
    await card.waitFor();
    assert.match(await card.innerText(), /The picture could not be loaded/);
    assert.doesNotMatch(await card.innerText(), /hub/);
  }
  assert.equal(await doc.locator(`img[src^="${base}/gone.png"]`).count(), 0);
  assert.equal(await doc.locator(".embed-card.miss").count(), 0);
  assert.equal(await doc.locator('a.wl[href="https://example.org/report.pdf"]').count(), 1, "no picture: a link");
}
const dirty = (page: Page) =>
  page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));

test("the editor on the desktop and in a shared hub: web pictures, a card for one that fails, nothing written", {
  skip: skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it"),
  timeout: 150_000,
}, async () => {
  const server = await pictures();
  const tmp = tempDir("malachite-webpics-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_webpics", name: "pictures" });
  write(hub, files(server.base));
  const app = await startApp(hub, {
    tmp,
    share: { at: [{ ip: "127.0.0.2", name: "hub.test" }], cells: false },
    args: ["--host-resolver-rules=MAP hub.test 127.0.0.2"],
  });
  const note = () => fs.readFileSync(path.join(hub, "n.md"), "utf8");
  try {
    for (const scheme of ["light", "dark"] as const) {
      const page = await (
        await app.browser.newContext({ viewport: { width: 1200, height: 900 }, colorScheme: scheme })
      ).newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.addInitScript(PAPERBOAT_WINDOW);
      await page.goto(`${app.url}?open=n.md&mode=blocks`);
      await shown(page, server.base);
      if (process.env.PB_SHOTS)
        await page.screenshot({ path: path.join(process.env.PB_SHOTS, `web-pictures-${scheme}.png`), fullPage: true });
      assert.equal(await dirty(page), false, "not marked as edited");
      assert.deepEqual(errors, []);
      await page.context().close();
    }
    const page = await (await app.browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const shared = app.share!.urls()[0];
    await page.goto(shared);
    await page.getByLabel("Your name").fill("Ada");
    await page.getByLabel("Code").fill(spoken(readCode(hub)!));
    await page.getByRole("button", { name: "Open the hub" }).click();
    await page.locator("header.bar").waitFor();
    await page.goto(`${shared}?open=n.md`);
    await shown(page, server.base);
    assert.equal(await dirty(page), false);
    assert.deepEqual(errors, []);
    noReferrer(server.asked);
    assert.equal(note(), files(server.base)["n.md"], "loading pictures writes nothing");
  } finally {
    await app.close();
    await server.close();
  }
});

test("the exported site and a note exported as HTML: web pictures with no referrer, a card with no script too", {
  skip: skip || unbuilt,
  timeout: 150_000,
}, async () => {
  const server = await pictures();
  const tmp = tempDir("malachite-webpics-site-");
  const root = makeHub(path.join(tmp, "hub"), { id: "h_webpicssite", name: "Pictures" }),
    home = path.join(tmp, "home"),
    out = path.join(tmp, "site");
  const base = server.base;
  const index = `# Home

![[${base}/ok.png?wiki|Arm error]]

![markdown](${base}/ok.png?md) and [![badge](${base}/ok.png?badge)](https://example.org/badge)

![[${base}/gone.png]]

![a gone one](${base}/gone.png?md)
`;
  write(root, { "index.md": index });
  fs.mkdirSync(home);
  const bin = path.join(import.meta.dirname, "..", "bin", "malachite");
  const site = http.createServer((q, s) => {
    const p = path.join(out, new URL(q.url!, "http://x").pathname.replace(/\/$/, "/index.html"));
    if (!p.startsWith(out) || !fs.existsSync(p)) return void s.writeHead(404).end();
    const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
    s.writeHead(200, { "content-type": type[path.extname(p) as ".html"] ?? "application/octet-stream" });
    s.end(fs.readFileSync(p));
  });
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const r = spawnSync(bin, ["hub", "site", root, out, "--check", "--json"], {
      env: { ...process.env, HOME: home, PAPERBOAT_HOME: home, XDG_DATA_HOME: path.join(home, "data") },
      encoding: "utf8",
    });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.deepEqual(JSON.parse(r.stdout).problems, []);
    await new Promise<void>((done) => site.listen(0, "127.0.0.1", done));
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`http://127.0.0.1:${(site.address() as { port: number }).port}/index.html`);
    const doc = page.locator(".reader-doc");
    for (const end of ["?wiki", "?md", "?badge"])
      assert.equal((await loaded(doc.locator(`img[src="${base}/ok.png${end}"]`)))[0], 320, end);
    // loaded, a picture stands alone (the lightbox takes it); the badge stays in its own link
    await page.waitForFunction(() => !document.querySelector(".reader-doc a.web-embed"));
    assert.equal(await doc.locator('a[href="https://example.org/badge"] > img[alt="badge"]').count(), 1);
    const cards = doc.locator(".embed-card.web-failed");
    await cards.nth(1).waitFor();
    assert.deepEqual(await cards.locator("a").evaluateAll((a) => a.map((e) => e.getAttribute("href"))), [
      `${base}/gone.png`,
      `${base}/gone.png?md`,
    ]);
    assert.match(await cards.nth(1).innerText(), /a gone one[\s\S]*The picture could not be loaded/);
    assert.deepEqual(errors, []);

    const hub = new Hub(root),
      idx = new Index(hub);
    idx.build();
    const { html } = await noteHtml(
      {
        hub,
        index: idx,
        sessions: new Sessions(
          hub,
          new Control(path.join(tmp, "none.sock"), false),
          () => {},
          (l, f) => idx.resolve(l, f),
        ),
      },
      "index.md",
    );
    assert.doesNotMatch(html, /<script|<i?frame|<object/);
    const file = path.join(tmp, "index.html");
    fs.writeFileSync(file, html);
    const plain = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
    await plain.goto(`file://${file}`);
    assert.equal((await loaded(plain.locator(`img[src="${base}/ok.png?wiki"]`)))[0], 320);
    const gone = plain.locator(`a[href="${base}/gone.png"] img`);
    assert.match(await gone.evaluate((e) => getComputedStyle(e, "::after").content), /could not be loaded/);
    if (process.env.PB_SHOTS)
      await plain.screenshot({ path: path.join(process.env.PB_SHOTS, "web-pictures-html.png"), fullPage: true });
    noReferrer(server.asked);
  } finally {
    await browser.close();
    site.closeAllConnections();
    await new Promise((done) => site.close(done));
    await server.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Ctrl K › Insert web embed: asks for the address; alone on a line the picture, in a sentence in it", {
  skip,
  timeout: 90_000,
}, async () => {
  const server = await pictures();
  const tmp = tempDir("malachite-webpics-add-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_webpicsadd", name: "pictures" }),
    file = path.join(hub, "n.md");
  write(hub, { "n.md": "# Web\n\nText\n\nLast\n" });
  const app = await startApp(hub, { tmp });
  try {
    const page = await (await app.browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const dialog = page.getByRole("dialog", { name: "Insert web embed" }),
      field = dialog.getByRole("textbox", { name: "Address" });
    const command = async () => {
      await page.keyboard.press("ControlOrMeta+k");
      await page.locator("#pb-search-list").waitFor();
      await page.keyboard.type("Insert web embed");
      await page.locator("#pb-search-list").getByText("Insert web embed…").waitFor();
      await page.keyboard.press("Enter");
      await dialog.waitFor();
    };
    const embed = async (address: string) => {
      await field.fill(address);
      await field.press("Enter");
      await dialog.waitFor({ state: "detached" });
      await page.locator(`.pm-doc figure img[src="${address}"]`).waitFor();
    };
    await page.goto(`${app.url}?open=n.md&mode=blocks`);
    const doc = page.locator(".pm-doc");
    await doc.locator("p", { hasText: "Last" }).click();
    await page.keyboard.press(END);
    await page.keyboard.press("Enter");
    await command();
    await field.fill("https://example.org/page");
    await dialog.getByText("Not a picture's address: it shows as a link").waitFor();
    await embed(`${server.base}/ok.png`);
    await doc.locator("p", { hasText: "Text" }).click();
    await page.keyboard.press(END);
    await page.keyboard.type(" ");
    await command();
    await embed(`${server.base}/ok.png?in`);
    await page.keyboard.press(`${CTRL === "⌘" ? "Meta" : "Control"}+s`);
    await waitForFile(file, `# Web\n\nText ![[${server.base}/ok.png?in]]\n\nLast\n\n![[${server.base}/ok.png]]\n`);
    noReferrer(server.asked);
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
    await server.close();
  }
});
