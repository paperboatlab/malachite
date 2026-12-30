// A slide arranged by hand: which slide a kept arrangement is for, the note's slides file, and dragging on the slides
// themselves. The window's tests need the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Locator, Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { readCode, spoken } from "../server/shareCode.ts";
import { parseArranged, parseSettings } from "../server/slides.ts";
import { parse } from "../shared/noteDocument.ts";
import { type Arranged, arrangedOf, placesOf, slideKeys } from "../shared/slides.ts";
import { makeHub, openNotch, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const SLIDES = ".paperboat/malachite/slides";
const keysOf = (text: string) => slideKeys(parse(text));

test("a slide is found by its words, else by its number while its kinds of blocks are the same", () => {
  const NOTE = "# Talk\n\n---\n\n## Two\n\nalpha\n\n---\n\n## Three\n\nbeta\n";
  const [, two, three] = keysOf(NOTE);
  const kept: Arranged[] = [
    {
      ...two,
      places: [
        [0, 0, 12, 1],
        [6, 2, 6, 3],
      ],
    },
    { ...three, places: [[0, 0, 12, 1], []] },
  ];
  const found = (text: string) => arrangedOf(keysOf(text), kept).map((a) => (a ? kept.indexOf(a) : -1));
  assert.deepEqual(found(NOTE), [-1, 0, 1]);
  // a slide put in front: each goes with its words
  assert.deepEqual(found(NOTE.replace("## Two", "## New\n\nwords\n\n---\n\n## Two")), [-1, -1, 0, 1]);
  // a corrected word keeps its place; a block more, or one of another kind, doesn't
  assert.deepEqual(found(NOTE.replace("alpha", "alpha, corrected")), [-1, 0, 1]);
  assert.deepEqual(found(NOTE.replace("alpha", "alpha\n\nmore")), [-1, -1, 1]);
  assert.deepEqual(found(NOTE.replace("alpha", "![[alpha.png]]")), [-1, -1, 1]);
  // two slides that change places change their arrangements with them
  assert.deepEqual(found("# Talk\n\n---\n\n## Three\n\nbeta\n\n---\n\n## Two\n\nalpha\n"), [-1, 1, 0]);

  const own = [
    { col: 0, row: 3, width: 12, height: 1, centred: true as const },
    { col: 0, row: 4, width: 12, height: 1 },
  ];
  assert.equal(placesOf(own, undefined), own);
  assert.deepEqual(placesOf(own, kept[1]), [{ col: 0, row: 0, width: 12, height: 1, centred: true }, null]);
});

test("a slides file keeps each arranged slide that says a whole one", () => {
  const good = 'number = 2\nkinds = "heading text"\nwords = "0123abcd"\nplaces = [[0, 0, 12, 1], []]  # by hand\n';
  const text = `ratio = "4:3"\n\n[[slide]]\n${good}\n[[slide]]\n${good.replace("12, 1", "13, 1")}\n[[slide]]\nnumber = 3\n\n[other]\n${good}`;
  assert.deepEqual(parseArranged(text), [
    { number: 2, kinds: "heading text", words: "0123abcd", places: [[0, 0, 12, 1], []] },
  ]);
  assert.equal(parseSettings(text).ratio, "4:3");
});

test("the server keeps where a slide's blocks stand, beside the settings, and drops what no slide holds", async () => {
  const tmp = tempDir("malachite-slide-arrange-"),
    hub = path.join(tmp, "hub"),
    at = (p: string) => path.join(hub, p),
    was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  makeHub(hub, { id: "h_slidearrange", name: "Arrange" });
  const NOTE = "# Talk\n\n---\n\n## Two\n\nalpha\n\n---\n\n## Three\n\nbeta\n";
  fs.writeFileSync(at("Talk.md"), NOTE);
  fs.writeFileSync(at("Fixed.md"), `---\nsealed: 2026-01-01\n---\n\n${NOTE}`);
  const { server } = serve(hub, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const get = async (p: string) =>
    (await fetch(`${base}/api/slides?path=${p}`)).json() as Promise<{ arranged?: Arranged[] }>;
  const put = async (p: string, body: object) =>
    (
      await fetch(`${base}/api/slides?path=${p}`, {
        method: "PUT",
        headers: { "content-type": "application/json", origin: base },
        body: JSON.stringify(body),
      })
    ).status;
  try {
    const [, two, three] = keysOf(NOTE);
    const second = {
      ...two,
      places: [
        [0, 0, 12, 1],
        [6, 2, 6, 3],
      ],
    };
    assert.equal(await put("Talk.md", { arrange: second }), 200);
    assert.equal(await put("Talk.md", { background: "dark" }), 200);
    const id = /^id: (\S+)$/m.exec(fs.readFileSync(at("Talk.md"), "utf8"))?.[1];
    const file = at(`${SLIDES}/${id}.toml`);
    assert.match(
      fs.readFileSync(file, "utf8"),
      /^#[^\n]*\nbackground = "dark"\n\n\[\[slide\]\]\nnumber = 2\nkinds = "heading text"\nwords = "[0-9a-f]{8}"\nplaces = \[\[0, 0, 12, 1\], \[6, 2, 6, 3\]\]\n$/,
    );
    // the same slide again: one table a slide
    const moved = {
      ...second,
      places: [
        [0, 0, 12, 1],
        [0, 2, 6, 3],
      ],
    };
    assert.equal(await put("Talk.md", { arrange: moved }), 200);
    assert.deepEqual((await get("Talk.md")).arranged, [moved]);

    for (const bad of [
      { ...moved, places: [[0, 0, 12, 1]] },
      {
        ...moved,
        places: [
          [0, 0, 12, 1],
          [7, 2, 6, 3],
        ],
      },
      {
        ...moved,
        places: [
          [0, 0, 12, 1],
          [0, 6, 6, 3],
        ],
      },
      { ...moved, kinds: "heading words" },
      { ...moved, words: "alpha" },
      "everything",
    ])
      assert.equal(await put("Talk.md", { arrange: bad }), 400, JSON.stringify(bad));
    assert.deepEqual((await get("Talk.md")).arranged, [moved]);

    // the second slide goes: with the next arrangement its table goes too
    fs.writeFileSync(at("Talk.md"), fs.readFileSync(at("Talk.md"), "utf8").replace("## Two\n\nalpha\n\n---\n\n", ""));
    const third = {
      ...three,
      number: 2,
      places: [
        [0, 0, 12, 1],
        [0, 1, 4, 2],
      ],
    };
    assert.equal(await put("Talk.md", { arrange: third }), 200);
    assert.deepEqual((await get("Talk.md")).arranged, [third]);

    const sealed = fs.readFileSync(at("Fixed.md"), "utf8");
    assert.equal(await put("Fixed.md", { arrange: second }), 409);
    assert.equal(fs.readFileSync(at("Fixed.md"), "utf8"), sealed);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    if (was === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = was;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

const key = (page: Page) => page.locator(".crumb").getByRole("button", { name: /^Slides/ });
const slide = (page: Page, n: number) => page.locator(".slides > .slide").nth(n);
const block = (page: Page, n: number, text: string) => slide(page, n).locator(".board-cell", { hasText: text });
/** Where a block stands: its column and row, as the grid says them. */
const at = (cell: Locator) => cell.evaluate((el) => `${el.style.gridColumn} | ${el.style.gridRow}`);
const stands = async (cell: Locator, column: string, row: string) => {
  const want = `${column} | ${row}`;
  for (let i = 0; (await at(cell)) !== want; i++) {
    assert.ok(i < 200, `it stands at ${await at(cell)}, not ${want}`);
    await new Promise((r) => setTimeout(r, 50));
  }
};
/** Drags from `from` on the page to the cell (col, row) of a slide: the cells show once the drag has begun. */
async function drag(page: Page, n: number, from: { x: number; y: number }, col: number, row: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 12, from.y + 8, { steps: 3 });
  const to = (await slide(page, n)
    .locator(".board-slot")
    .nth(row * 12 + col)
    .boundingBox())!;
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 });
  await page.mouse.up();
}
/** A block taken by its top left, so that it lands with that corner in the cell. */
async function move(page: Page, n: number, text: string, col: number, row: number) {
  const box = (await block(page, n, text).boundingBox())!;
  await drag(page, n, { x: box.x + 6, y: box.y + 6 }, col, row);
}
/** Its corner to the cell (col, row). */
async function size(page: Page, n: number, text: string, col: number, row: number) {
  await block(page, n, text).hover();
  const grip = (await block(page, n, text).locator(".board-cell-grip").boundingBox())!;
  await drag(page, n, { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 }, col, row);
}

const TRIANGLE = (a: string, b: string, c: string) =>
  `facet normal 0 0 0\nouter loop\nvertex ${a}\nvertex ${b}\nvertex ${c}\nendloop\nendfacet\n`;
const STL = `solid part\n${TRIANGLE("0 0 0", "1 0 0", "0 1 0")}${TRIANGLE("0 0 0", "0 0 1", "1 0 0")}endsolid part\n`;
const PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#3e7a64"/></svg>';
const TALK =
  "# The talk\n\n---\n\n## Two\n\nalpha words to move\n\n![a picture](pic.svg)\n\n---\n\n## Three\n\nbeside the part\n\n![[part.stl]]\n";

test("a block is dragged and resized on the slide, and stays so", { skip, timeout: 150_000 }, async () => {
  const tmp = tempDir("malachite-slide-drag-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slidedrag", name: "Drag" });
  fs.writeFileSync(path.join(hub, "pic.svg"), PICTURE);
  fs.writeFileSync(path.join(hub, "part.stl"), STL);
  fs.writeFileSync(path.join(hub, "Talk.md"), TALK);
  fs.writeFileSync(path.join(hub, "Fixed.md"), "---\nsealed: 2026-01-01\n---\n\n# Fixed\n\n---\n\nwords\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).and(page.locator(":enabled")).click();
    const words = () => block(page, 1, "alpha words"),
      picture = () =>
        slide(page, 1)
          .locator(".board-cell")
          .filter({ has: page.locator("img") });
    await picture().waitFor();
    await stands(words(), "1 / span 6", "2 / span 1");
    assert.equal(await page.locator(".board-arrange, .board-cell-tools, .board-slot").count(), 0, "nothing over them");

    // dragged by its words, which aren't selected: the picture makes way
    const text = (await words().locator("p").boundingBox())!;
    await drag(page, 1, { x: text.x + 20, y: text.y + text.height / 2 }, 7, 1);
    await stands(words(), "7 / span 6", "2 / span 1");
    assert.equal(await page.evaluate(() => String(getSelection())), "");
    const file = () => {
      const id = /^id: (\S+)$/m.exec(fs.readFileSync(path.join(hub, "Talk.md"), "utf8"))?.[1];
      return path.join(hub, SLIDES, `${id}.toml`);
    };
    await waitFor(() => (fs.existsSync(file()) ? true : undefined));
    await waitForFile(file(), (t) => t.includes('kinds = "heading text card"') && t.includes("[6, 1, 6, 1]"));

    // its corner, and the arrow keys
    await size(page, 1, "alpha words", 9, 3);
    await stands(words(), "7 / span 4", "2 / span 3");
    await words().focus();
    await page.keyboard.press("ArrowDown");
    await stands(words(), "7 / span 4", "3 / span 3");
    await waitForFile(file(), (t) => t.includes("[6, 2, 4, 3]"));
    const then = await at(picture());

    // as it was left, after a reload
    await page.reload();
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).click();
    await stands(words(), "7 / span 4", "3 / span 3");
    assert.equal(await at(picture()), then);

    // a part turns in Present; here a drag moves it
    await slide(page, 2).evaluate((el) => el.scrollIntoView({ block: "center" }));
    const part = () =>
      slide(page, 2)
        .locator(".board-cell")
        .filter({ has: page.locator(".mesh-view, .mesh-slot") });
    await part().locator("canvas").first().waitFor();
    const middle = (await part().locator("canvas").first().boundingBox())!;
    await drag(page, 2, { x: middle.x + middle.width / 2, y: middle.y + middle.height / 2 }, 1, 4);
    await page.waitForFunction(
      (el) => !(el as HTMLElement).style.gridColumn.startsWith("7 "),
      await part().elementHandle(),
    );

    // a double click still goes to the words; a corrected word keeps the places, a block more gives them up
    await words().locator("p").dblclick();
    await page.locator(".note .edit.blocks .pm-doc p", { hasText: "alpha words to move" }).waitFor();
    fs.writeFileSync(
      path.join(hub, "Talk.md"),
      fs.readFileSync(path.join(hub, "Talk.md"), "utf8").replace("to move", "that move"),
    );
    await page.locator(".note .edit.blocks .pm-doc p", { hasText: "that move" }).waitFor();
    await key(page).click();
    await stands(words(), "7 / span 4", "3 / span 3");

    // too small for its words: marked, and counted on the Slides key, in the note too
    await size(page, 1, "alpha words", 6, 2);
    await slide(page, 1).locator(".slide-block.short").waitFor();
    await openNotch(page);
    await page.getByRole("group", { name: "Note controls" }).getByRole("button", { name: "Back" }).click();
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).locator(".badge", { hasText: "1" }).waitFor();
    fs.writeFileSync(
      path.join(hub, "Talk.md"),
      fs.readFileSync(path.join(hub, "Talk.md"), "utf8").replace("that move", "that move\n\nand one more"),
    );
    await page.locator(".note .edit.blocks .pm-doc p", { hasText: "and one more" }).waitFor();
    await key(page).locator(".badge").waitFor({ state: "detached" });
    await key(page).click();
    await stands(words(), "1 / span 6", "2 / span 1");

    // a sealed note's blocks stay where they are
    await page
      .getByRole("treeitem", { name: /^Fixed/ })
      .first()
      .click();
    await page.locator(".pm-doc h1", { hasText: "Fixed" }).waitFor();
    await key(page).click();
    await slide(page, 1).locator(".board-cell").waitFor();
    assert.equal(await page.locator(".board-grid.arranging, .board-cell-grip").count(), 0);
    assert.equal(await slide(page, 1).locator(".board-cell[draggable=true]").count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("a guest arranges a slide for everybody", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("malachite-slide-guest-drag-"),
    hub = path.join(tmp, "hub"),
    NAME = "lab.test";
  makeHub(hub, { id: "h_slidegd", name: "lab" });
  fs.writeFileSync(path.join(hub, "pic.svg"), PICTURE);
  fs.writeFileSync(path.join(hub, "Talk.md"), "# Talk\n\n---\n\n## Two\n\nbeta line\n\n![a picture](pic.svg)\n");
  const app = await startApp(hub, {
    tmp,
    share: { at: [{ ip: "127.0.0.2", name: NAME }], cells: false },
    args: [`--host-resolver-rules=MAP ${NAME} 127.0.0.2`],
  });
  try {
    const host = await (await app.browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
    await host.goto(`${app.url}?open=Talk.md`);
    await key(host).click();
    await stands(block(host, 1, "beta line"), "1 / span 6", "2 / span 1");

    const url = app.share!.urls()[0],
      guest = await (await app.browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
    await guest.goto(url);
    await guest.getByLabel("Your name").fill("Grace");
    await guest.getByLabel("Code").fill(spoken(readCode(hub)!));
    await guest.getByRole("button", { name: "Open the hub" }).click();
    await guest.locator("header.bar").waitFor();
    await guest.goto(`${url}?open=Talk.md`);
    await guest.locator(".pm-doc").getByText("beta line").waitFor();
    await key(guest).click();
    await stands(block(guest, 1, "beta line"), "1 / span 6", "2 / span 1");
    await move(guest, 1, "beta line", 6, 1);
    await stands(block(host, 1, "beta line"), "7 / span 6", "2 / span 1");
  } finally {
    await app.close();
  }
});

/** Waits until `what` says something, and gives it. */
async function waitFor<T>(what: () => T | undefined): Promise<T> {
  for (let i = 0; ; i++) {
    const got = what();
    if (got !== undefined) return got;
    assert.ok(i < 200, "it never came");
    await new Promise((r) => setTimeout(r, 50));
  }
}
