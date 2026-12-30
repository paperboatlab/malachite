// A JulixPlot figure in a note (client/figureSlot.ts): the run's picture, and the figure itself over it once it is on
// screen, in the same place. The wheel over it scrolls the note and Ctrl and the wheel zoom, a press on it is the
// figure's, paper has the picture, and of many figures with a 3D axis only so many stay drawn. Needs the built page and
// a Chrome, as keys.test.ts. PB_SHOTS=<dir> keeps screenshots.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { cellHash } from "../server/note.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { shoot } from "./shots.ts";

const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]; // WebGL with no graphics card
const figure = (name: string) => fs.readFileSync(new URL(`data/figures/${name}.json`, import.meta.url), "utf8");
/** A stand-in for the run's picture: the figure's size, 400 by 300. */
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#eee"/></svg>`;

/** A note of one cell for each of `figures`, each with its saved run, some text between them. */
function noteOf(hub: string, figures: string[]) {
  const out = path.join(hub, ".paperboat/out/n_fig");
  fs.mkdirSync(out, { recursive: true });
  const cells = figures.map((name, i) => {
    const code = `fig${i}()`,
      hash = cellHash("julia", code);
    const data = { "text/plain": name, "image/svg+xml": SVG, "application/vnd.paperboat.figure+json": figure(name) };
    fs.writeFileSync(
      path.join(out, `${hash}.json`),
      JSON.stringify({ note: "n_fig", hash, lang: "julia", state: "done", outputs: [{ type: "display", data }] }),
    );
    return `\`\`\`julia\n${code}\n\`\`\`\n\n${"Some words.\n\n".repeat(12)}`;
  });
  fs.writeFileSync(path.join(hub, "fig.md"), `---\nid: n_fig\ntitle: Figures\n---\n# Figures\n\n${cells.join("")}`);
}

test("a figure of a note is live on screen, where its picture was", { skip, timeout: 180_000 }, async () => {
  const tmp = tempDir("mlc-figure-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_fig", name: "Figures hub" });
  noteOf(hub, ["lines", "surface"]);
  const { browser, url, close } = await startApp(hub, { tmp, args: GL });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    const scripts: string[] = [];
    page.on("request", (r) => scripts.push(new URL(r.url()).pathname));
    await page.goto(`${url}?open=fig.md`);
    const slots = page.locator(".pm-doc .figure-slot");
    const first = slots.first(),
      far = slots.nth(1);
    await first.locator(".figure-live .u-over").waitFor({ timeout: 30_000 });
    assert.ok(scripts.includes("/figure.js"), "the script of figures");
    assert.equal(await far.locator(".figure-live").count(), 0, "the one out of sight waits");
    const box = async (of: typeof first) => (await of.boundingBox())!;
    const place = await box(first);
    assert.deepEqual([place.width, place.height], [400, 300], "the picture's size");
    assert.deepEqual(await box(first.locator(".figure-live")), place);
    assert.equal(await first.locator(":scope > img").isVisible(), false);
    await shoot(page, "figure-note");

    // the wheel is the note's; with Ctrl it zooms
    const top = () => first.evaluate((el) => el.getBoundingClientRect().top);
    const drawn = () =>
      first
        .locator(".figure-live canvas")
        .first()
        .evaluate((c: HTMLCanvasElement) => c.toDataURL());
    const over = first.locator(".figure-live .u-over");
    const still = await drawn(),
      from = await top();
    await over.hover();
    await page.mouse.wheel(0, 40);
    await page.waitForTimeout(500);
    assert.ok((await top()) < from, "the note scrolls");
    await page.mouse.move(1, 1);
    await page.waitForTimeout(300);
    assert.equal(await drawn(), still, "and the figure stays");
    const held = await top();
    await over.hover();
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -200);
    await page.keyboard.up("Control");
    await page.mouse.move(1, 1);
    await page.waitForTimeout(500);
    assert.notEqual(await drawn(), still, "Ctrl zooms");
    assert.equal(await top(), held);

    // a press on it is the figure's: the note stays where it is, and the keys reach the plot
    await over.click();
    await page.waitForTimeout(300);
    assert.equal(await top(), held, "the note stays");
    assert.ok(await first.evaluate((el) => el.contains(document.activeElement)), "the figure has the keys");
    await page.keyboard.press("Home");
    await page.mouse.move(1, 1);
    await page.waitForTimeout(500);
    assert.equal(await drawn(), still, "fitted again");

    // further down: drawn once it is seen; paper has the pictures
    await far.scrollIntoViewIfNeeded();
    await far.locator(".figure-live .fig-ax3-stage canvas").waitFor({ timeout: 30_000 });
    assert.equal((await box(far)).height, 300);
    await page.waitForTimeout(800);
    await shoot(page, "figure-3d");
    // its keys too: G takes the grid away
    const solid = () => far.locator(".fig-ax3-stage canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());
    await far.locator(".fig-ax3-stage canvas").click();
    await page.mouse.move(1, 1);
    await page.waitForTimeout(400);
    const gridded = await solid();
    await page.keyboard.press("g");
    await page.waitForTimeout(400);
    assert.notEqual(await solid(), gridded, "no grid");
    await page.emulateMedia({ media: "print" });
    assert.deepEqual(
      await slots.evaluateAll((all) =>
        all.map((s) => [
          getComputedStyle(s.querySelector(":scope > img")!).visibility,
          getComputedStyle(s.querySelector(".figure-live")!).display,
        ]),
      ),
      [
        ["visible", "none"],
        ["visible", "none"],
      ],
    );
  } finally {
    await close();
  }
});

test("of many figures with a 3D axis, only so many stay drawn", { skip, timeout: 180_000 }, async () => {
  const tmp = tempDir("mlc-figures-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_fig", name: "Figures hub" });
  noteOf(hub, Array(10).fill("surface"));
  const { browser, url, close } = await startApp(hub, { tmp, args: GL });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    await page.goto(`${url}?open=fig.md`);
    const slots = page.locator(".pm-doc .figure-slot");
    const see = async (i: number) => {
      await slots.nth(i).scrollIntoViewIfNeeded();
      await slots.nth(i).locator(".figure-live .fig-ax3-stage canvas").waitFor({ timeout: 30_000 });
    };
    for (let i = 0; i < 10; i++) await see(i);
    assert.equal(await page.locator(".pm-doc .figure-live").count(), 8);
    assert.equal(await slots.first().locator(".figure-live").count(), 0, "the first is its picture again");
    assert.equal(await slots.first().locator(":scope > img").isVisible(), true);
    await see(0);
  } finally {
    await close();
  }
});
