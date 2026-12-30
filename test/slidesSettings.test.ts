// Slide settings: what holds for all of a note's slides, kept in the note's slides file (server/slides.ts), and the
// window of them beside the slides. The window's test needs the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { serve } from "../server/main.ts";
import { Control } from "../server/control.ts";
import { readCode, spoken } from "../server/shareCode.ts";
import { parseSettings } from "../server/slides.ts";
import { SLIDE_SETTINGS } from "../shared/slides.ts";
import { makeHub, openNotch, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const SLIDES = ".paperboat/malachite/slides";

test("a slides file says what it names, and the rest stays as usual", () => {
  assert.deepEqual(parseSettings(""), SLIDE_SETTINGS);
  assert.deepEqual(
    parseSettings('# words\nratio = "4:3"  # as the room has it\nfooter="a # of \\"sorts\\""\nnumber = true\n'),
    { ...SLIDE_SETTINGS, ratio: "4:3", footer: 'a # of "sorts"', number: true },
  );
  // a value that isn't one, a line that is none, and what stands under a table: passed over
  assert.deepEqual(
    parseSettings('ratio = "5:4"\nbackground = dark\nnumber = "yes"\n[other]\nbackground = "dark"\n'),
    SLIDE_SETTINGS,
  );
});

test("the server keeps a note's slide settings by the note's id, and never writes into a sealed note", async () => {
  const tmp = tempDir("malachite-slide-settings-"),
    hub = path.join(tmp, "hub"),
    at = (p: string) => path.join(hub, p),
    was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  makeHub(hub, { id: "h_slideset", name: "Slide settings" });
  fs.writeFileSync(at("Talk.md"), "# Talk\n\n---\n\nwords\n");
  fs.writeFileSync(at("Fixed.md"), "---\nsealed: 2026-01-01\n---\n\n# Fixed\n\n---\n\nwords\n");
  fs.writeFileSync(at("Odd.md"), "---\nid: ../../out\n---\n\n# Odd\n\n---\n\nwords\n");
  const { server } = serve(hub, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const get = async (p: string) => (await fetch(`${base}/api/slides?path=${p}`)).json();
  const put = async (p: string, body: object) => {
    const r = await fetch(`${base}/api/slides?path=${p}`, {
      method: "PUT",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify(body),
    });
    return { status: r.status, json: (await r.json()) as { id?: string } };
  };
  try {
    assert.deepEqual(await get("Talk.md"), SLIDE_SETTINGS);
    assert.equal(fs.readFileSync(at("Talk.md"), "utf8"), "# Talk\n\n---\n\nwords\n", "reading writes nothing");

    const set = await put("Talk.md", { ratio: "4:3", footer: "Lab" });
    assert.equal(set.status, 200);
    assert.deepEqual(set.json, { ...SLIDE_SETTINGS, ratio: "4:3", footer: "Lab" });
    const id = /^id: (\S+)$/m.exec(fs.readFileSync(at("Talk.md"), "utf8"))?.[1];
    assert.ok(id, "the note was given an id");
    const file = at(`${SLIDES}/${id}.toml`);
    assert.match(fs.readFileSync(file, "utf8"), /^#[^\n]*\nratio = "4:3"\nfooter = "Lab"\n$/);

    // they follow the note, whatever it is called
    fs.renameSync(at("Talk.md"), at("Lecture.md"));
    assert.deepEqual(await get("Lecture.md"), set.json);

    for (const bad of [{ ratio: "5:4" }, { footer: "two\nlines" }, { number: "yes" }, { footer: "x".repeat(301) }]) {
      const r = await put("Lecture.md", bad);
      assert.equal(r.status, 400, JSON.stringify(bad));
      assert.equal(r.json.id, "malachite.msg.bad-slide-setting");
    }
    assert.deepEqual(await get("Lecture.md"), set.json, "a refusal changes nothing");

    // back to what a note without the file gets: no file
    assert.equal((await put("Lecture.md", { ratio: "16:9", footer: "" })).status, 200);
    assert.ok(!fs.existsSync(file));

    const sealed = fs.readFileSync(at("Fixed.md"), "utf8");
    assert.equal((await put("Fixed.md", { background: "dark" })).status, 409);
    assert.equal(fs.readFileSync(at("Fixed.md"), "utf8"), sealed);
    assert.deepEqual(await get("Fixed.md"), SLIDE_SETTINGS);

    // an id is a person's text: it names no file outside the folder
    assert.equal((await put("Odd.md", { number: true })).status, 200);
    assert.deepEqual(
      fs.readdirSync(at(SLIDES)).map((f) => /^[0-9a-f]{32}\.toml$/.test(f)),
      [true],
    );
    assert.ok(!fs.existsSync(path.join(tmp, "out.toml")));
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    if (was === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = was;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

const key = (page: Page) => page.locator(".crumb").getByRole("button", { name: /^Slides/ });
const dock = (page: Page) => page.getByRole("group", { name: "Note controls" });
const panel = (page: Page) => page.getByRole("dialog", { name: "Slide settings" });
const slide = (page: Page, n: number) => page.locator(".slide").nth(n);
const shape = (page: Page) =>
  slide(page, 1).evaluate((el) => Math.round((el.clientWidth / el.clientHeight) * 100) / 100);
/** Waits until the page of slide 2 fills it: it is scaled to its slide, whatever shape that took. */
const filled = (page: Page) =>
  page.waitForFunction(() => {
    const slide = document.querySelectorAll(".slide")[1],
      on = slide.querySelector(".board-page")!.getBoundingClientRect(),
      s = slide.getBoundingClientRect();
    return Math.abs(on.width - s.width) < 1.5 && Math.abs(on.height - s.height) < 1.5;
  });
/** How light the slide's words are, 0 to 255. */
const ink = (page: Page) =>
  slide(page, 1).evaluate((el) => {
    const c = document.createElement("canvas").getContext("2d")!;
    c.fillStyle = getComputedStyle(el.querySelector(".pm-doc p")!).color;
    c.fillRect(0, 0, 1, 1);
    return c.getImageData(0, 0, 1, 1).data[0];
  });
async function open(page: Page) {
  await openNotch(page);
  await dock(page).getByRole("button", { name: "Slide settings…" }).click();
  await panel(page).waitFor();
}

// fits a slide of 16 by 9, and not one of 4 by 3, which is narrower
const LONG = "The grip holds while the current stays low. ".repeat(17);
const TALK = `# The talk\n\n---\n\n## Two\n\n${LONG}\n\n---\n\n## Three\n\nlast words\n`;

test("Slide settings changes the slides behind it, and the note's slides stay so", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-slide-window-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slidewindow", name: "Slide window" });
  fs.writeFileSync(path.join(hub, "Talk.md"), TALK);
  fs.writeFileSync(path.join(hub, "Fixed.md"), "---\nsealed: 2026-01-01\n---\n\n# Fixed\n\n---\n\nwords\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).and(page.locator(":enabled")).waitFor();
    assert.equal(await key(page).locator(".badge").count(), 0, "all of it fits at 16 by 9");
    await key(page).click();
    await slide(page, 2).locator(".pm-doc p").waitFor();
    assert.equal(await shape(page), 1.78);

    // the shape: at once on the slides, which are not dimmed, and its count of what doesn't fit follows
    await open(page);
    assert.equal(await page.locator(".scrim").count(), 0);
    await panel(page).getByRole("radio", { name: "4:3" }).click();
    await page.locator(".slide-short").waitFor();
    assert.equal(await shape(page), 1.33);
    await filled(page);
    await key(page).locator(".badge", { hasText: "1" }).waitFor();
    const note = await waitFor(() => /^id: (\S+)$/m.exec(fs.readFileSync(path.join(hub, "Talk.md"), "utf8"))?.[1]);
    const file = path.join(hub, SLIDES, `${note}.toml`);
    await waitForFile(file, (t) => t.includes('ratio = "4:3"'));

    // the background: dark has light words, in this light window
    const dark = () => slide(page, 1).evaluate((el) => el.classList.contains("theme-dark"));
    assert.ok((await ink(page)) < 100);
    await panel(page).getByRole("radio", { name: "Dark" }).click();
    await slide(page, 1).and(page.locator(".theme-dark")).waitFor();
    assert.ok((await ink(page)) > 160, "light words");
    await panel(page).getByRole("radio", { name: "Mint" }).click();
    await slide(page, 1).and(page.locator(".mint.theme-light")).waitFor();
    assert.equal(await dark(), false);

    // the footer and the number: none on a slide of headings alone
    await panel(page).getByRole("textbox", { name: "Footer" }).fill("Control lab, December 2026");
    await panel(page).getByRole("checkbox", { name: "Slide number" }).check();
    await slide(page, 1).locator(".slide-foot", { hasText: "Control lab, December 2026" }).waitFor();
    assert.deepEqual(await slide(page, 2).locator(".slide-foot span").allInnerTexts(), [
      "Control lab, December 2026",
      "3",
    ]);
    assert.equal(await slide(page, 0).locator(".slide-foot").count(), 0);
    // inside its slide, one line at its foot
    const inside = await slide(page, 1).evaluate((el) => {
      const s = el.getBoundingClientRect(),
        f = el.querySelector(".slide-foot span")!.getBoundingClientRect();
      return [f.left > s.left, f.bottom < s.bottom, f.top > s.top + s.height * 0.9, f.height < s.height * 0.05];
    });
    assert.deepEqual(inside, [true, true, true, true]);
    await waitForFile(file, (t) => t.includes('footer = "Control lab, December 2026"') && t.includes("number = true"));

    // Esc closes the window; the settings are the note's
    await page.keyboard.press("Escape");
    await panel(page).waitFor({ state: "detached" });
    await page.reload();
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).click();
    await slide(page, 1).and(page.locator(".mint")).waitFor();
    await slide(page, 1).locator(".slide-foot").waitFor();
    assert.equal(await shape(page), 1.33);

    // written from outside: the slides follow
    fs.writeFileSync(file, 'ratio = "16:10"\n');
    await slide(page, 1).locator(".slide-foot").waitFor({ state: "detached" });
    assert.equal(await shape(page), 1.6);
    await filled(page);

    // narrow: the key keeps its name and shows its sign, and Back, the number and Forward stay
    await page.setViewportSize({ width: 360, height: 800 });
    await openNotch(page);
    const settings = dock(page).getByRole("button", { name: "Slide settings…" });
    await settings.locator(".pb-icon").waitFor();
    assert.equal(await settings.locator(".slide-key-words").isVisible(), false);
    for (const name of ["Back", "Forward"])
      assert.ok(await dock(page).getByRole("button", { name, exact: true }).isVisible(), name);
    await dock(page)
      .getByText(/\d of 3/)
      .waitFor();
    await page.setViewportSize({ width: 1280, height: 860 });

    // a sealed note shows them and changes none
    await page
      .getByRole("treeitem", { name: /^Fixed/ })
      .first()
      .click();
    await page.locator(".pm-doc h1", { hasText: "Fixed" }).waitFor();
    await key(page).click();
    await slide(page, 1).waitFor();
    await open(page);
    assert.ok(await panel(page).getByRole("radio", { name: "Dark" }).isDisabled());
    assert.ok(await panel(page).getByRole("textbox", { name: "Footer" }).isDisabled());
    await panel(page).getByText("This note is sealed").waitFor();
    assert.doesNotMatch(fs.readFileSync(path.join(hub, "Fixed.md"), "utf8"), /^id:/m);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("a guest sets them for everybody, and hears of a change the host makes", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-slide-guest-"),
    hub = path.join(tmp, "hub"),
    NAME = "lab.test";
  makeHub(hub, { id: "h_slideguest", name: "lab" });
  fs.writeFileSync(path.join(hub, "Talk.md"), "# Talk\n\n---\n\n## Two\n\nbeta line\n");
  const app = await startApp(hub, {
    tmp,
    share: { at: [{ ip: "127.0.0.2", name: NAME }], cells: false },
    args: [`--host-resolver-rules=MAP ${NAME} 127.0.0.2`],
  });
  try {
    const host = await (await app.browser.newContext()).newPage();
    await host.goto(`${app.url}?open=Talk.md`);
    await key(host).click();
    await slide(host, 1).waitFor();

    const url = app.share!.urls()[0],
      guest = await (await app.browser.newContext()).newPage();
    const errors: string[] = [],
      refused: string[] = [];
    guest.on("pageerror", (e) => errors.push(e.message));
    guest.on("response", (r) => {
      if (r.status() >= 400) refused.push(`${r.status()} ${new URL(r.url()).pathname}`);
    });
    await guest.goto(url);
    refused.length = 0; // the sign-in page is one
    await guest.getByLabel("Your name").fill("Grace");
    await guest.getByLabel("Code").fill(spoken(readCode(hub)!));
    await guest.getByRole("button", { name: "Open the hub" }).click();
    await guest.locator("header.bar").waitFor();
    await guest.goto(`${url}?open=Talk.md`);
    await guest.locator(".pm-doc").getByText("beta line").waitFor();
    await key(guest).click();
    await slide(guest, 1).locator(".pm-doc p").waitFor();
    await open(guest);
    await panel(guest).getByRole("radio", { name: "Dark" }).click();
    await panel(guest).getByRole("textbox", { name: "Footer" }).fill("From a guest");
    await slide(host, 1).and(host.locator(".theme-dark")).waitFor();
    await slide(host, 1).locator(".slide-foot", { hasText: "From a guest" }).waitFor();

    await open(host);
    await panel(host).getByRole("radio", { name: "4:3" }).click();
    await guest.waitForFunction(() => {
      const s = document.querySelectorAll(".slide")[1];
      return Math.abs(s.clientWidth / s.clientHeight - 4 / 3) < 0.02;
    });
    assert.deepEqual(errors, []);
    assert.deepEqual(refused, []);
  } finally {
    await app.close();
  }
});

/** Waits until `what` says something, and gives it. */
async function waitFor<T>(what: () => T | undefined): Promise<T> {
  for (let i = 0; i < 160; i++) {
    const v = what();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail("never");
}
