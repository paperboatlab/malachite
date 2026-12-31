// The size of a slide's body text (Slide settings): which words follow it and which keep theirs, what doesn't fit with it,
// its file and its window. The window's tests need the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { readCode, spoken } from "../server/shareCode.ts";
import { parseSettings } from "../server/slides.ts";
import { SLIDE_SETTINGS, type TextSize, textPx } from "../shared/slides.ts";
import { makeHub, openNotch, skip, startApp, tempDir, waitForFile } from "./browser.ts";
import { fakeDaemon, fakeRuntime } from "./fakes.ts";

const SLIDES = ".paperboat/malachite/slides";

test("a slides file names a size of the body text, and anything else reads as medium", () => {
  assert.equal(SLIDE_SETTINGS.text, "medium");
  assert.deepEqual([textPx("small"), textPx("medium"), textPx("large"), textPx(36)], [24, 28, 32.5, 36]);
  for (const [line, text] of [
    ['text = "small"', "small"],
    ['text = "large"  # as before', "large"],
    ["text = 36", 36],
    ["text = 14", 14],
    ["text = 64", 64],
    ["text = 13", "medium"],
    ["text = 65", "medium"],
    ["text = 36.5", "medium"],
    ['text = "36"', "medium"],
    ['text = "huge"', "medium"],
    ["text = large", "medium"],
  ] as const)
    assert.equal(parseSettings(`${line}\n`).text, text, line);
});

test("the server keeps the size of the body text, and nothing for medium", async () => {
  const tmp = tempDir("malachite-slide-text-file-"),
    hub = path.join(tmp, "hub"),
    was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  makeHub(hub, { id: "h_slidetextf", name: "Text" });
  fs.writeFileSync(path.join(hub, "Talk.md"), "# Talk\n\n---\n\nwords\n");
  const { server } = serve(hub, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const put = async (text: unknown) =>
    (
      await fetch(`${base}/api/slides?path=Talk.md`, {
        method: "PUT",
        headers: { "content-type": "application/json", origin: base },
        body: JSON.stringify({ text }),
      })
    ).status;
  try {
    assert.equal(await put("large"), 200);
    const id = /^id: (\S+)$/m.exec(fs.readFileSync(path.join(hub, "Talk.md"), "utf8"))?.[1];
    const file = path.join(hub, SLIDES, `${id}.toml`);
    assert.match(fs.readFileSync(file, "utf8"), /^#[^\n]*\ntext = "large"\n$/);
    assert.equal(await put(36), 200);
    assert.match(fs.readFileSync(file, "utf8"), /^#[^\n]*\ntext = 36\n$/);
    for (const bad of [13, 65, 36.5, "36", "huge", null]) assert.equal(await put(bad), 400, String(bad));
    assert.match(fs.readFileSync(file, "utf8"), /text = 36\n$/);
    assert.equal(await put("medium"), 200);
    assert.ok(!fs.existsSync(file), "medium is what a note without the file gets");
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    if (was === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = was;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

const PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#3e7a64"/></svg>';
/** Each kind of body text, and what keeps its size beside it: a slide each, so that each has room at any size. */
const KINDS = `${[
  "# The talk",
  "## Words\n\nA paragraph with $e = mc^2$ in it.",
  "- a bulleted item",
  "1. a numbered item",
  "- [ ] a task to do",
  "$$\nE = mc^2\n$$",
  "| Run | Time |\n| --- | --- |\n| one | two seconds |",
  "> a quoted line\n>\n> ### A heading in a quote",
  "> [!note] A callout's title\n> and its words",
  "### A smaller heading\n\n```text\ncode stays\n```",
  "![The line under the picture](pic.svg)",
  "```python\nfit_one\n```",
  "```algorithm\nAlgorithm: Bisection\nInput: a function f\n\nwhile b - a > tol\n  c <- (a + b) / 2  // the middle\nreturn c\n```",
].join("\n\n---\n\n")}\n`;

/** What follows the size, each found once on the slides; and what keeps its own. */
const FOLLOW: Record<string, string> = {
  paragraph: ".slide-block.text p:has(.katex)",
  "an equation in a line": ".slide-block.text p .katex",
  "a bulleted item": '.slide-block.text ul li:has-text("a bulleted item") p',
  "a numbered item": ".slide-block.text ol li p",
  "a task": '.slide-block.text li:has-text("a task to do") p',
  "a task's box": '.slide-block.text input[type="checkbox"]',
  "an equation of its own": ".slide-block.text .katex-display .katex",
  "a table": ".slide-block.text td",
  "a quote": '.slide-block.text blockquote p:has-text("a quoted line")',
  "a callout's title": '.slide-block.text :text-is("A callout\'s title")',
  "a callout's icon": ".slide-block.text .callout-icon",
  "a callout's words": '.slide-block.text p:has-text("and its words")',
  "an algorithm's title": ".slide-block.text .algo-title",
  "an algorithm's numbers": ".slide-block.text .algo-n",
  "an algorithm's remark": ".slide-block.text .algo-remark",
  "the line under a picture": ".slide-block.card figure.media figcaption",
};
const KEEP: Record<string, string> = {
  "the title": ".slide-block.heading h1",
  "a slide's heading": '.slide-block.heading h2:has-text("Words")',
  "a smaller heading": '.slide-block.heading h3:has-text("A smaller heading")',
  "a heading in a quote": ".slide-block.text blockquote h3",
  "a code block": ".slide-block.text .pm-code:not(.pm-algo) code",
  "a code cell": ".slide-block.cell .pm-code-src code",
  "the footer": ".slide-foot p",
};

/** The px on the slide's page: its letters', or for a box and an icon its width. */
const px = (page: Page, selector: string) =>
  page
    .locator(".slides")
    .locator(selector)
    .first()
    .evaluate((el) => parseFloat(getComputedStyle(el)[el.matches("input, .callout-icon") ? "width" : "fontSize"]));
const all = async (page: Page, of: Record<string, string>) =>
  Object.fromEntries(
    await Promise.all(Object.entries(of).map(async ([what, selector]) => [what, await px(page, selector)] as const)),
  );

const key = (page: Page) => page.locator(".crumb").getByRole("button", { name: /^Slides/ });
const slide = (page: Page, n: number) => page.locator(".slides > .slide").nth(n);
/** Keeps a setting as the window does, from the page itself. */
const keep = (page: Page, body: object) =>
  page.evaluate(async (body) => {
    const r = await fetch("/api/slides?path=Talk.md", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(await r.text());
  }, body);
/** Waits until the slides' body text is this size. */
async function sized(page: Page, text: TextSize) {
  await page.waitForFunction((want) => {
    const el = document.querySelector(".slides .slide-block.text p");
    return el && Math.abs(parseFloat(getComputedStyle(el).fontSize) - want) < 0.05;
  }, textPx(text));
}

test("every word of the body follows the size, and headings and code keep theirs", {
  skip,
  timeout: 180_000,
}, async () => {
  const tmp = tempDir("malachite-slide-text-"),
    hub = path.join(tmp, "hub"),
    ipc = path.join(tmp, "ipc");
  makeHub(hub, { id: "h_slidetext", name: "Text" });
  fs.writeFileSync(path.join(hub, "pic.svg"), PICTURE);
  fs.writeFileSync(path.join(hub, "Talk.md"), KINDS);
  fs.mkdirSync(ipc);
  const runtime = fakeRuntime(path.join(ipc, "runtime.sock"), []),
    daemon = fakeDaemon(path.join(tmp, "control.sock"), ipc, { calls: [] });
  const { browser, url, close } = await startApp(hub, { tmp, sock: path.join(tmp, "control.sock") });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    const inTheNote = await page
      .locator(".note .edit.blocks .pm-doc p")
      .first()
      .evaluate((el) => getComputedStyle(el).fontSize);
    await key(page).and(page.locator(":enabled")).click();
    await keep(page, { footer: "Control lab" });
    await page.locator(".slide-foot").first().waitFor();

    // the large size is what a slide had before the setting: twice and a half a note's
    await keep(page, { text: "large" });
    await sized(page, "large");
    for (const [what, selector] of Object.entries({ ...FOLLOW, ...KEEP }))
      await page
        .locator(".slides")
        .locator(selector)
        .first()
        .waitFor({ state: "attached" })
        .catch(() => assert.fail(`no ${what}`));
    const large = await all(page, FOLLOW),
      kept = await all(page, KEEP);
    // the page's zoom leaves a hair in the last places
    assert.ok(Math.abs(large.paragraph - 32.5) < 0.1, `${large.paragraph}`);
    assert.ok(Math.abs(large["a task's box"] - 32.5) < 0.1, `${large["a task's box"]}`);

    for (const text of ["small", "medium", 14, 64] as const) {
      await keep(page, { text });
      await sized(page, text);
      const by = textPx(text) / textPx("large");
      for (const [what, now] of Object.entries(await all(page, FOLLOW)))
        assert.ok(Math.abs(now - large[what] * by) < 0.1, `${what} at ${text}: ${now}, not ${large[what] * by}`);
      for (const [what, now] of Object.entries(await all(page, KEEP)))
        assert.ok(Math.abs(now - kept[what]) < 0.1, `${what} keeps its size at ${text}: ${now}, not ${kept[what]}`);
    }

    // the note itself is as it was
    await openNotch(page);
    await page.getByRole("group", { name: "Note controls" }).getByRole("button", { name: "Back" }).click();
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    assert.equal(
      await page
        .locator(".note .edit.blocks .pm-doc p")
        .first()
        .evaluate((el) => getComputedStyle(el).fontSize),
      inTheNote,
    );
    assert.deepEqual(errors, []);
  } finally {
    await close();
    daemon.close();
    runtime.close();
  }
});

// fits its slide with small text, and not with large
const LONG = "The grip holds while the current stays low. ".repeat(20);

test("what fits, its count, the room of a card and an arranged slide follow the size", {
  skip,
  timeout: 150_000,
}, async () => {
  const tmp = tempDir("malachite-slide-text-fit-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slidetextfit", name: "Fit" });
  fs.writeFileSync(path.join(hub, "pic.svg"), PICTURE);
  fs.writeFileSync(
    path.join(hub, "Talk.md"),
    `# Talk\n\n---\n\n## Two\n\n${LONG}\n\n---\n\n## Three\n\nshort words\n\nand more of them\n\n![a picture](pic.svg)\n\n![another](pic.svg)\n`,
  );
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    const count = key(page).locator(".badge");

    // counted while the note shows, too
    await keep(page, { text: "large" });
    await count.filter({ hasText: "1" }).waitFor();
    await keep(page, { text: "small" });
    await count.waitFor({ state: "detached" });

    await key(page).click();
    await sized(page, "small");
    assert.equal(await page.locator(".slide-short").count(), 0);
    // where the pictures under the words start
    const picture = () =>
      slide(page, 2)
        .locator(".board-cell")
        .filter({ has: page.locator("img") })
        .first();
    const row = () => picture().evaluate((el) => Number(/^\s*(\d+)/.exec(el.style.gridRow)![1]));
    await picture().waitFor();
    const small = await row();
    await keep(page, { text: 48 });
    await sized(page, 48);
    await page.waitForFunction(() => document.querySelector(".slide-short"));
    for (let i = 0; (await row()) <= small; i++) {
      assert.ok(i < 200, "the words took no more room");
      await page.waitForTimeout(50);
    }
    await count.filter({ hasText: /\d/ }).waitFor();

    // arranged by hand: the places stay, the words grow inside them
    await keep(page, { text: "medium" });
    await sized(page, "medium");
    const words = () => slide(page, 2).locator(".board-cell", { hasText: "short words" });
    await words().hover();
    const grip = (await words().locator(".board-cell-grip").boundingBox())!;
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down();
    await page.mouse.move(grip.x - 20, grip.y + 8, { steps: 3 });
    const to = (await slide(page, 2)
      .locator(".board-slot")
      .nth(12 + 7)
      .boundingBox())!;
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 });
    await page.mouse.up();
    const at = () => words().evaluate((el) => `${el.style.gridColumn} | ${el.style.gridRow}`);
    for (let i = 0; (await at()) !== "1 / span 8 | 2 / span 1"; i++) {
      assert.ok(i < 200, `it stands at ${await at()}`);
      await page.waitForTimeout(50);
    }
    const stood = await at();
    await keep(page, { text: 48 });
    await sized(page, 48);
    await page.waitForTimeout(600);
    assert.equal(await at(), stood);
    await words().locator(".slide-block.short").waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("Slide settings, Text: four cards, and a number of one's own", { skip, timeout: 150_000 }, async () => {
  const tmp = tempDir("malachite-slide-text-window-"),
    hub = path.join(tmp, "hub"),
    NAME = "lab.test";
  makeHub(hub, { id: "h_slidetextw", name: "lab" });
  fs.writeFileSync(path.join(hub, "Talk.md"), "# Talk\n\nbeta line\n\n---\n\n## Two\n\ngamma\n");
  const app = await startApp(hub, {
    tmp,
    share: { at: [{ ip: "127.0.0.2", name: NAME }], cells: false },
    args: [`--host-resolver-rules=MAP ${NAME} 127.0.0.2`],
  });
  try {
    const host = await (await app.browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
    const errors: string[] = [];
    host.on("pageerror", (e) => errors.push(e.message));
    await host.goto(`${app.url}?open=Talk.md`);
    await key(host).click();
    await sized(host, "medium");

    const panel = host.getByRole("dialog", { name: "Slide settings" });
    const open = async (page: Page) => {
      await openNotch(page);
      await page.getByRole("group", { name: "Note controls" }).getByRole("button", { name: "Slide settings…" }).click();
      await page
        .getByRole("navigation", { name: "Slide settings groups" })
        .getByRole("button", { name: "Text" })
        .click();
    };
    await open(host);
    const card = (name: string) => panel.getByRole("radio", { name });
    const field = panel.getByRole("spinbutton", { name: "Body size in px" });
    const sample = () =>
      panel.locator(".slide-sample .slide-block.text p").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    const aa = (name: string) =>
      card(name)
        .locator(".slide-aa > span")
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    assert.deepEqual(await panel.getByRole("radio").allInnerTexts(), [
      "Aa\nSmall",
      "Aa\nMedium",
      "Aa\nLarge",
      "Aa\nCustom",
    ]);
    assert.equal(await card("Medium").getAttribute("aria-checked"), "true");
    assert.deepEqual(
      [await aa("Small"), await aa("Medium"), await aa("Large"), await aa("Custom")],
      [24, 28, 32.5, 28],
    );
    assert.equal(await field.count(), 0);

    const id = () => /^id: (\S+)$/m.exec(fs.readFileSync(path.join(hub, "Talk.md"), "utf8"))?.[1];
    const file = () => path.join(hub, SLIDES, `${id()}.toml`);
    await card("Large").click();
    await sized(host, "large");
    assert.equal(await sample(), 32.5);
    await waitForFile(file(), (t) => t.includes('text = "large"'));

    // a size of one's own starts at the one chosen before, and takes the arrows, the arrow keys and typing
    await card("Custom").click();
    assert.equal(await field.inputValue(), "32");
    await field.press("ArrowUp");
    await field.press("ArrowUp");
    assert.equal(await field.inputValue(), "34");
    await panel.getByRole("button", { name: "Down" }).click();
    assert.equal(await field.inputValue(), "33");
    await field.fill("40");
    await field.press("Enter");
    await sized(host, 40);
    assert.equal(await sample(), 40);
    assert.equal(await aa("Custom"), 40);
    await waitForFile(file(), (t) => t.includes("text = 40\n"));
    await field.fill("400");
    await field.press("Enter");
    assert.equal(await field.inputValue(), "40");

    await card("Medium").click();
    await field.waitFor({ state: "detached" });
    await sized(host, "medium");
    for (let i = 0; fs.existsSync(file()); i++) {
      assert.ok(i < 200, "medium keeps no file");
      await host.waitForTimeout(50);
    }
    await host.keyboard.press("Escape");

    // a guest sets it for everybody
    const url = app.share!.urls()[0],
      guest = await (await app.browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
    guest.on("pageerror", (e) => errors.push(e.message));
    await guest.goto(url);
    await guest.getByLabel("Your name").fill("Grace");
    await guest.getByLabel("Code").fill(spoken(readCode(hub)!));
    await guest.getByRole("button", { name: "Open the hub" }).click();
    await guest.locator("header.bar").waitFor();
    await guest.goto(`${url}?open=Talk.md`);
    await guest.locator(".pm-doc").getByText("beta line").waitFor();
    await key(guest).click();
    await sized(guest, "medium");
    await open(guest);
    await guest.getByRole("dialog", { name: "Slide settings" }).getByRole("radio", { name: "Small" }).click();
    await sized(host, "small");
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
  }
});
