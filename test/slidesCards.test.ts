// Cards and cells on a slide: the note's own, live, their content alone (keys come under the pointer), drawn as large
// as they fit, with nothing to change the note or a file with, and what doesn't fit or can't be read said on its slide. A fake paperboatd and runtime (fakes.ts) run the cell: they print it.
// Needs the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Locator, Page } from "playwright-core";
import { toSvg } from "../shared/diagram.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { fakeDaemon, fakeRuntime } from "./fakes.ts";

const RIG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="teal"/></svg>\n';
const ARM = `solid arm\n${[
  [0, 0, 0, 40, 0, 0, 0, 40, 0],
  [0, 0, 0, 0, 40, 0, 0, 0, 40],
  [0, 0, 0, 0, 0, 40, 40, 0, 0],
  [40, 0, 0, 0, 0, 40, 0, 40, 0],
]
  .map(
    (v) =>
      `facet normal 0 0 0\nouter loop\n${[0, 3, 6].map((i) => `vertex ${v.slice(i, i + 3).join(" ")}\n`).join("")}endloop\nendfacet\n`,
  )
  .join("")}endsolid arm\n`;
const SWING = `t,angle,arm\n${Array.from({ length: 101 }, (_, i) => `${i / 50},${Math.cos(i / 8).toFixed(4)},${i / 100}`).join("\n")}\n`;
const DRAWING = toSvg({
  shapes: [
    { id: "n1", kind: "box", x: 0, y: 0, w: 120, h: 44, text: "Fill" },
    { id: "n2", kind: "box", x: 176, y: 0, w: 120, h: 44, text: "Hold" },
  ],
  arrows: [{ from: "n1", to: "n2", text: "" }],
});
const SLIDES = [
  "# Talk",
  "## Rig\n\nA motor and an arm.\n\n![The rig](rig.svg)",
  "## Fit\n\n```python\nfit_one\n```",
  "## Logged\n\n![[swing.csv]]",
  "## The part\n\n![[arm.stl]]",
  "## Drawn\n\n![[states.diagram.svg]]",
  "## Gone\n\n![[Missing note]]",
  "## Long\n\n![[long]]",
  "## Broken\n\n![[broken.psf]]",
  "## Flow\n\n![[loop.psf]]",
];
const talk = (slides: string[]) => `${slides.join("\n\n---\n\n")}\n`;
const FILES: Record<string, string> = {
  "Talk.md": talk(SLIDES),
  "long.md": `# Long\n\n${Array.from({ length: 30 }, (_, i) => `Line ${i + 1}.`).join("\n\n")}\n`,
  "rig.svg": RIG,
  "swing.csv": SWING,
  "arm.stl": ARM,
  "states.diagram.svg": DRAWING,
  "broken.psf": "not a flow\n",
  "loop.psf": JSON.stringify({
    paperboat: 1,
    station: { name: "loop", version: "0.1.0" },
    flow: { nodes: [{ id: "k", type: "gain", pos: [0, 0] }], edges: [] },
  }),
};

const slide = (page: Page, n: number) => page.locator(".slide").nth(n - 1);
/** Scrolls a slide into view: what is live in it is drawn once it has been on the screen. */
const show = (page: Page, n: number) => slide(page, n).scrollIntoViewIfNeeded();
/** What a card or a cell is drawn at, against its size in a note. */
const zoomOf = (block: Locator) => block.locator(".slide-body").evaluate((el) => Number(getComputedStyle(el).zoom));
/** How many px of the screen a block's content stands out of its place. */
const overhang = (block: Locator) =>
  block.evaluate((el) => el.firstElementChild!.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom);
/** The time a plot's readout names with the pointer at 0.7 of its width. */
async function read(page: Page, plot: Locator) {
  const over = plot.locator(".u-over");
  await over.scrollIntoViewIfNeeded();
  const box = (await over.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2);
  return Number(/x=([\d.]+)/.exec(await plot.locator(".pb-plot2d-readout").innerText())![1]);
}
/** Waits until something's opacity is this (it comes and goes with the kit's short motion). */
async function opacity(el: Locator, is: string) {
  const now = () => el.evaluate((x) => getComputedStyle(x).opacity);
  for (let i = 0; i < 100 && (await now()) !== is; i++) await el.page().waitForTimeout(50);
  assert.equal(await now(), is);
}
/** Waits until a block stands whole in its place. */
async function whole(block: Locator) {
  for (let i = 0; i < 100 && (await overhang(block)) > 1; i++) await block.page().waitForTimeout(100);
  assert.ok((await overhang(block)) <= 1, `stands ${await overhang(block)} px out of its place`);
}

test("cards and cells on slides are live, stand whole, and change nothing", { skip, timeout: 150_000 }, async () => {
  const tmp = tempDir("malachite-slide-cards-"),
    hub = path.join(tmp, "hub"),
    ipc = path.join(tmp, "ipc"),
    evals: string[] = [];
  makeHub(hub, { id: "h_slidecards", name: "Slide cards" });
  for (const [name, text] of Object.entries(FILES)) fs.writeFileSync(path.join(hub, name), text);
  fs.mkdirSync(ipc);
  const runtime = fakeRuntime(path.join(ipc, "runtime.sock"), evals),
    daemon = fakeDaemon(path.join(tmp, "control.sock"), ipc, { calls: [] });
  const { browser, url, close } = await startApp(hub, {
    tmp,
    sock: path.join(tmp, "control.sock"),
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    const inTheNote = await read(page, page.locator(".note .edit.blocks .embedcard", { hasText: "swing.csv" }));
    await page
      .locator(".crumb")
      .getByRole("button", { name: /^Slides/ })
      .click();
    await page.locator(".slide").nth(7).waitFor();

    // a picture: whole with its caption, and no field to write the caption in
    await slide(page, 2).locator("img[alt='The rig']").waitFor();
    await whole(slide(page, 2).locator(".slide-block.card"));
    assert.equal(await slide(page, 2).locator("figcaption").innerText(), "The rig");
    assert.equal(await page.locator(".slides").getByRole("textbox", { name: "Caption" }).count(), 0);
    assert.equal(await slide(page, 2).locator(".mkeys").isVisible(), false);

    // a cell: its words twice a note's, and its Run runs it
    const cell = slide(page, 3).locator(".slide-block.cell");
    await show(page, 3);
    await cell.getByRole("button", { name: /^Run/ }).waitFor();
    assert.equal(await cell.locator(".pm-code-head").isVisible(), false, "no language line above the code");
    assert.equal(await zoomOf(cell), 2);
    await cell.getByRole("button", { name: /^Run/ }).click();
    await cell.locator(".out").getByText("fit_one").waitFor();
    assert.equal(evals.length, 1);
    await whole(cell);

    // a plot: larger than in a note, whole, and it reads under the pointer what it reads in the note
    const plot = slide(page, 4).locator(".slide-block.card");
    await show(page, 4);
    await plot.locator(".u-over").waitFor();
    await whole(plot);
    assert.ok((await zoomOf(plot)) > 1);
    const onTheSlide = await read(page, plot);
    assert.ok(Math.abs(onTheSlide - inTheNote) < 0.05, `x=${onTheSlide} on the slide, x=${inTheNote} in the note`);

    // its content alone: no line that names the file; the curves' names stay, the keys come under the pointer or with
    // the keyboard, over the drawing, and take no room
    const bar = plot.locator(".pb-plot2d-bar"),
      open = plot.locator(".chd .row-end .key");
    assert.equal(await plot.locator(".chd .rpath").isVisible(), false);
    assert.deepEqual(await plot.locator(".pb-plot-signame").allInnerTexts(), ["angle", "arm"]);
    await page.mouse.move(0, 0);
    await opacity(bar, "0");
    await opacity(open, "0");
    const height = async () => (await plot.locator(".embedcard").boundingBox())!.height;
    const atRest = await height();
    await plot.locator(".u-over").hover();
    await opacity(bar, "1");
    await opacity(open, "1");
    assert.equal(await height(), atRest, "nothing jumps");
    await page.mouse.move(0, 0);
    await opacity(open, "0");
    await open.focus();
    await opacity(open, "1");
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());

    // it stands on the slide's paper; at rest a curve is named plainly, as a legend does, one switched off not at all,
    // and under the pointer the name is its key, in the same place
    assert.equal(await plot.locator(".fplot").evaluate((el) => getComputedStyle(el).borderTopWidth), "0px");
    const keyOf = (name: string) => plot.locator(".pb-plot-signal", { hasText: name });
    const looks = () => keyOf("angle").evaluate((el) => getComputedStyle(el).boxShadow);
    const at = async () => (await keyOf("angle").locator(".pb-plot-signame").boundingBox())!;
    await page.mouse.move(0, 0);
    assert.equal(await looks(), "none");
    const resting = await at();
    await plot.locator(".u-over").hover();
    assert.notEqual(await looks(), "none");
    assert.deepEqual(await at(), resting);
    await keyOf("arm").click();
    await page.mouse.move(0, 0);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await keyOf("arm").waitFor({ state: "hidden" });
    assert.ok(await keyOf("angle").isVisible());
    await plot.locator(".u-over").hover();
    await keyOf("arm").waitFor();

    // a 3D file: drawn, its picture the size of its place
    const part = slide(page, 5).locator(".slide-block.card");
    await show(page, 5);
    await part.locator(".mesh-view canvas").first().waitFor({ timeout: 30_000 });
    await whole(part);
    assert.equal(await part.locator(".chd .rpath").isVisible(), false);
    assert.equal(await part.locator("figcaption").isVisible(), false, "no line with its size");
    // the kit's small view cube, faint until the pointer comes
    await part.locator(".view-cube-home.compact").waitFor({ state: "attached" });
    const [canvas, frame] = await Promise.all(
      [part.locator(".mesh-view canvas").first(), part.locator(".mesh-view > div")].map((x) => x.boundingBox()),
    );
    assert.ok(Math.abs(canvas!.width - frame!.width) < 3 && Math.abs(canvas!.height - frame!.height) < 3);

    // a drawing: no Edit and no word of it, and a double click goes to the note
    await show(page, 6);
    await slide(page, 6).locator(".dg-fig img").waitFor();
    assert.equal(await slide(page, 6).getByRole("button", { name: "Edit" }).count(), 0);
    assert.equal(await slide(page, 6).locator(".dg-ro").isVisible(), false);
    assert.equal(await slide(page, 6).getByText("states.diagram.svg").isVisible(), false);

    // a file that isn't there is said to be missing, and a click writes none
    await show(page, 7);
    await slide(page, 7).getByText("not in the hub (yet)").click();
    assert.equal(fs.existsSync(path.join(hub, "Missing note.md")), false);

    // a card's menu: its key comes under the pointer, and stays while the menu is open and the pointer out in it
    await show(page, 10);
    const flow = slide(page, 10).locator(".slide-block.card"),
      menu = flow.getByRole("button", { name: "loop.psf actions" });
    await flow.locator(".fp-wrap").waitFor();
    await page.mouse.move(0, 0);
    await opacity(menu, "0");
    await flow.locator(".fp-wrap").hover();
    await opacity(menu, "1");
    await menu.click();
    await page.getByRole("menu").waitFor();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(400);
    await opacity(menu, "1");
    await page.keyboard.press("Escape");
    await page.getByRole("menu").waitFor({ state: "detached" });
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await opacity(menu, "0");

    // a card with a fault says what is wrong, and which file it is
    await show(page, 9);
    await slide(page, 9).getByRole("status").filter({ hasText: "Can't draw broken.psf" }).waitFor();
    assert.ok(await slide(page, 9).locator(".chd .rpath").isVisible());

    // what doesn't fit at the note's own size is said on its slide
    await show(page, 8);
    await slide(page, 8).getByRole("status").filter({ hasText: "No room: 1 block cut off" }).waitFor();
    assert.equal(await zoomOf(slide(page, 8).locator(".slide-block.card")), 1);
    assert.equal(await page.locator(".slide-short").count(), 1);

    // less room under more words, and the card is drawn smaller; the room back, and large again
    const words = "The fit holds.\n\nBut only near upright.";
    fs.writeFileSync(
      path.join(hub, "Talk.md"),
      talk(SLIDES.with(2, `## Fit\n\n${words}\n\n![[swing.csv]]\n\n![[arm.stl]]`)),
    );
    const two = slide(page, 3).locator(".slide-block.card");
    await show(page, 3);
    await two.first().locator(".u-over").waitFor();
    assert.equal(await two.count(), 2);
    await whole(two.first());
    const small = await zoomOf(two.first());
    fs.writeFileSync(path.join(hub, "Talk.md"), talk(SLIDES.with(2, "## Fit\n\n![[swing.csv]]\n\n![[arm.stl]]")));
    for (let i = 0; i < 100 && (await zoomOf(two.first())) <= small; i++) await page.waitForTimeout(100);
    assert.ok((await zoomOf(two.first())) > small, "large again once there is room");
    await whole(two.first());

    assert.deepEqual(errors, []);
  } finally {
    await close();
    daemon.close();
    runtime.close();
  }
});
