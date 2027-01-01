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
import { fakeDaemon, fakeRuntime } from "./fakes.ts";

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
/** A live block taken by its edge, the middle of its left side, and let go in the cell (col, row). */
async function edge(page: Page, n: number, cell: Locator, col: number, row: number) {
  const box = (await cell.boundingBox())!;
  await drag(page, n, { x: box.x + 1, y: box.y + box.height / 2 }, col, row);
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

    // a part turns under the pointer here too (the test below), and is dragged by its edge
    await slide(page, 2).evaluate((el) => el.scrollIntoView({ block: "center" }));
    const part = () =>
      slide(page, 2)
        .locator(".board-cell")
        .filter({ has: page.locator(".mesh-view, .mesh-slot") });
    await part().locator("canvas").first().waitFor();
    await edge(page, 2, part(), 1, 4);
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
    assert.equal(await slide(page, 1).locator(".board-cell[draggable=true], .board-cell-band").count(), 0);
    const itself = await rightClick(page, 1);
    assert.equal(await itself.getAttribute("aria-disabled"), "true");
    assert.equal(await itself.getAttribute("title"), "This note is sealed: its slides stay as they are.");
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
    await arrangeItself(guest, 1);
    await stands(block(host, 1, "beta line"), "1 / span 6", "2 / span 1");
    await guest.keyboard.press("Control+z");
    await stands(block(host, 1, "beta line"), "7 / span 6", "2 / span 1");

    // the host's undo doesn't write over what the guest arranged since
    await move(host, 1, "beta line", 0, 3);
    await stands(block(guest, 1, "beta line"), "1 / span 6", "4 / span 1");
    await move(guest, 1, "beta line", 6, 4);
    await stands(block(host, 1, "beta line"), "7 / span 6", "5 / span 1");
    await host.keyboard.press("Control+z");
    await host.getByText("the slide was arranged again since").first().waitFor();
    await stands(block(host, 1, "beta line"), "7 / span 6", "5 / span 1");

    // a move's step goes with its note when the guest renames it
    await move(host, 1, "beta line", 0, 3);
    await stands(block(guest, 1, "beta line"), "1 / span 6", "4 / span 1");
    await guest.getByRole("treeitem", { name: /^Talk\.md/ }).focus();
    await guest.keyboard.press("F2");
    await guest.keyboard.type("Deck");
    await guest.keyboard.press("Enter");
    await host.locator(".crumb", { hasText: "Deck.md" }).waitFor();
    await stands(block(host, 1, "beta line"), "1 / span 6", "4 / span 1");
    await host.keyboard.press("Control+z");
    await stands(block(host, 1, "beta line"), "7 / span 6", "5 / span 1");
  } finally {
    await app.close();
  }
});

/** A right click in the margin of slide `n`: the menu's one line. */
async function rightClick(page: Page, n: number) {
  await slide(page, n).click({ button: "right", position: { x: 8, y: 8 } });
  const line = page.getByRole("menuitem", { name: "Arrange by itself" });
  await line.waitFor();
  return line;
}
async function arrangeItself(page: Page, n: number) {
  await (await rightClick(page, n)).click();
  await page.getByRole("menu").waitFor({ state: "detached" });
}

test("Arrange by itself: a right click lays the slide out again, and one Ctrl Z brings it back", {
  skip,
  timeout: 150_000,
}, async () => {
  const tmp = tempDir("malachite-slide-itself-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slideitself", name: "Itself" });
  fs.writeFileSync(path.join(hub, "pic.svg"), PICTURE);
  fs.writeFileSync(path.join(hub, "part.stl"), STL);
  fs.writeFileSync(path.join(hub, "Talk.md"), TALK);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).and(page.locator(":enabled")).click();
    const words = () => block(page, 1, "alpha words");
    await stands(words(), "1 / span 6", "2 / span 1");
    const file = () => {
      const id = /^id: (\S+)$/m.exec(fs.readFileSync(path.join(hub, "Talk.md"), "utf8"))?.[1];
      return path.join(hub, SLIDES, `${id}.toml`);
    };
    const kept = (n: number) => waitForFile(file(), (t) => t.split("[[slide]]").length - 1 === n);

    // grey where the slide has nothing of its own
    let line = await rightClick(page, 1);
    assert.equal(await line.getAttribute("aria-disabled"), "true");
    assert.equal(await line.getAttribute("title"), "this slide lays itself out");
    assert.equal(await page.getByRole("menu").getByRole("menuitem").count(), 1);
    await page.keyboard.press("Escape");
    await page.getByRole("menu").waitFor({ state: "detached" });

    await move(page, 1, "alpha words", 6, 1);
    await stands(words(), "7 / span 6", "2 / span 1");
    await waitFor(() => (fs.existsSync(file()) ? true : undefined));
    await kept(1);

    // the slide's own arrangement goes; the other slide's stays
    await slide(page, 2).evaluate((el) => el.scrollIntoView({ block: "center" }));
    await move(page, 2, "beside the part", 0, 4);
    await kept(2);
    await slide(page, 1).evaluate((el) => el.scrollIntoView({ block: "center" }));

    // every write from here reaches the server late, and its answer later still: the step is there all the same
    const late = () => new Promise((r) => setTimeout(r, 500));
    await page.route(/\/api\/slides\?/, async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      await late();
      const response = await route.fetch();
      await late();
      await route.fulfill({ response });
    });
    await arrangeItself(page, 1);
    await page.keyboard.press("Control+z"); // before the server has it: the undo waits
    await page.getByText("Put slide 2's arrangement back").first().waitFor();
    await stands(words(), "7 / span 6", "2 / span 1");
    await kept(2);
    await arrangeItself(page, 1);
    await stands(words(), "1 / span 6", "2 / span 1");
    await kept(1);
    await waitForFile(file(), (t) => t.includes("number = 3") && !t.includes("number = 2"));

    // one Ctrl Z, pressed as soon as the file says so, and Ctrl Shift Z
    // the undo's write, not the one still on its way, which says "unarrange"
    const answered = page.waitForResponse((r) => !!r.request().postData()?.startsWith('{"arrange"'));
    await page.keyboard.press("Control+z");
    await stands(words(), "7 / span 6", "2 / span 1");
    await kept(2);
    await (await answered).finished();
    await page.waitForTimeout(200); // Redo is there once the undo is through
    await page.keyboard.press("Control+Shift+z");
    await stands(words(), "1 / span 6", "2 / span 1");
    await kept(1);

    // Edit has it too
    const menu = () => page.getByRole("menubar").getByRole("menuitem", { name: "Edit", exact: true }).click();
    await menu();
    await page.getByRole("menuitem", { name: /^Undo Arrange by itself/ }).click();
    await stands(words(), "7 / span 6", "2 / span 1");
    await kept(2);
    // the step before it is the drag on the other slide
    await menu();
    await page.getByRole("menuitem", { name: /^Undo move of a block/ }).waitFor();
    await page.keyboard.press("Escape");

    // a write the server refuses takes its step away again, "Arrange by itself" and a move by hand alike
    await page.unroute(/\/api\/slides\?/);
    let refusals = 0;
    await page.route(/\/api\/slides\?/, async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      await late();
      await route.fulfill({ status: 403, json: { error: `not written here (${++refusals})` } });
    });
    for (const [n, refused] of [() => arrangeItself(page, 1), () => move(page, 1, "alpha words", 0, 4)].entries()) {
      await refused();
      await page
        .getByText(`not written here (${n + 1})`)
        .first()
        .waitFor();
      await stands(words(), "7 / span 6", "2 / span 1");
      await menu();
      await page.getByRole("menuitem", { name: /^Undo move of a block/ }).waitFor();
      await page.keyboard.press("Escape");
    }
    await page.unroute(/\/api\/slides\?/);

    // words chosen to copy keep the browser's own menu
    await words()
      .locator("p")
      .evaluate((el) => getSelection()!.selectAllChildren(el));
    await words().locator("p").click({ button: "right" });
    assert.equal(await page.getByRole("menu").count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("an unplaced block can be placed back onto open space, with undo and redo", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-slide-unplaced-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slideunplaced", name: "Unplaced" });
  const NOTE =
    "# Slide\n\nFirst line.\n\n- bullet\n- points\n\n- [ ] check\n- [ ] list\n\n1. enumerated\n2. list\n\n---\n\n## Two\n";
  fs.writeFileSync(path.join(hub, "Deck.md"), NOTE);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Deck.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).and(page.locator(":enabled")).click();
    const s0 = slide(page, 0);
    await s0.locator("h1").waitFor();
    const k0 = keysOf(NOTE)[0];
    const setPlaces = (places: number[][]) =>
      page.evaluate(
        async (arrange) => {
          const r = await fetch("/api/slides?path=Deck.md", {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ arrange }),
          });
          if (!r.ok) throw new Error(await r.text());
        },
        { ...k0, places },
      );

    // place the first 4 blocks leaving ample room below, and leave the enumerated list unplaced
    await setPlaces([[0, 0, 12, 1], [0, 1, 12, 1], [0, 2, 6, 3], [6, 2, 6, 3], []]);
    const chip = s0.locator(".slide-place", { hasText: "1. enumerated" });
    await chip.waitFor();
    assert.equal(await chip.isEnabled(), true);
    await chip.click();
    await s0.locator(".slide-short").waitFor({ state: "detached" });
    await s0.locator(".board-cell", { hasText: "enumerated" }).waitFor();

    // undo returns it to unplaced with the chip back; redo places it again
    await page.keyboard.press("Control+z");
    await chip.waitFor();
    await page.keyboard.press("Control+Shift+z");
    await s0.locator(".slide-short").waitFor({ state: "detached" });

    // when the entire 12x8 grid is occupied, the chip is disabled
    await setPlaces([[0, 0, 12, 2], [0, 2, 12, 2], [0, 4, 6, 4], [6, 4, 6, 4], []]);
    await chip.waitFor();
    assert.equal(await chip.isDisabled(), true);
    assert.equal(await chip.getAttribute("title"), "No free space on the slide");
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("Ctrl Z on a slide takes back each move and resize, a row of arrow-key presses as one", {
  skip,
  timeout: 150_000,
}, async () => {
  const tmp = tempDir("malachite-slide-undo-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slideundo", name: "Undo" });
  fs.writeFileSync(path.join(hub, "pic.svg"), PICTURE);
  fs.writeFileSync(path.join(hub, "part.stl"), STL);
  fs.writeFileSync(path.join(hub, "other.txt"), "kept\n");
  fs.writeFileSync(path.join(hub, "Talk.md"), TALK);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    // a step of the Files tree, older than any of the slides'
    await page.getByRole("treeitem", { name: /^other\.txt/ }).focus();
    await page.keyboard.press("F2");
    await page.keyboard.type("renamed");
    await page.keyboard.press("Enter");
    await waitFor(() => (fs.existsSync(path.join(hub, "renamed.txt")) ? true : undefined));
    await key(page).and(page.locator(":enabled")).click();
    const words = () => block(page, 1, "alpha words"),
      AUTO = ["1 / span 6", "2 / span 1"] as const,
      MOVED = ["7 / span 6", "2 / span 1"] as const,
      SIZED = ["7 / span 4", "2 / span 3"] as const,
      KEYED = ["8 / span 4", "4 / span 3"] as const;
    const undo = () => page.keyboard.press("Control+z"),
      redo = () => page.keyboard.press("Control+Shift+z");
    await stands(words(), ...AUTO);

    await move(page, 1, "alpha words", 6, 1);
    await stands(words(), ...MOVED);
    await size(page, 1, "alpha words", 9, 3);
    await stands(words(), ...SIZED);
    await words().focus();
    for (const pressed of ["ArrowDown", "ArrowDown", "ArrowRight"]) await page.keyboard.press(pressed);
    await stands(words(), ...KEYED);

    await undo();
    await stands(words(), ...SIZED);
    await undo();
    await stands(words(), ...MOVED);
    await undo();
    await stands(words(), ...AUTO);
    await waitForFile(
      path.join(hub, SLIDES, `${/^id: (\S+)$/m.exec(fs.readFileSync(path.join(hub, "Talk.md"), "utf8"))?.[1]}.toml`),
      (t) => !t.includes("[[slide]]"),
    ).catch(() => {}); // no settings left either: the file is gone
    // the tree's rename is not the slide's to take back
    await undo();
    await page.waitForTimeout(500);
    assert.ok(fs.existsSync(path.join(hub, "renamed.txt")), "the older step stays");

    await redo();
    await stands(words(), ...MOVED);
    await redo();
    await stands(words(), ...SIZED);
    await redo();
    await stands(words(), ...KEYED);

    // the focus gone and back: another row, another step
    await words().focus();
    await page.keyboard.press("ArrowRight");
    await stands(words(), "9 / span 4", "4 / span 3");
    await page.locator("section.slides").focus();
    await words().focus();
    await page.keyboard.press("ArrowUp");
    await stands(words(), "9 / span 4", "3 / span 3");
    await undo();
    await stands(words(), "9 / span 4", "4 / span 3");

    // Edit says which
    const edit = () => page.getByRole("menubar").getByRole("menuitem", { name: "Edit", exact: true }).click();
    await edit();
    await page.getByRole("menuitem", { name: /^Undo move of a block/ }).click();
    await stands(words(), ...KEYED);
    await undo();
    await stands(words(), ...SIZED);
    await edit();
    await page.getByRole("menuitem", { name: /^Undo resize of a block/ }).waitFor();
    await page.keyboard.press("Escape");
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("Ctrl Z leaves a move on the slides of a note that isn't shown", { skip, timeout: 150_000 }, async () => {
  const tmp = tempDir("malachite-slide-unseen-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slideunseen", name: "Unseen" });
  fs.writeFileSync(path.join(hub, "pic.svg"), PICTURE);
  fs.writeFileSync(path.join(hub, "part.stl"), STL);
  fs.writeFileSync(path.join(hub, "Talk.md"), TALK);
  fs.writeFileSync(path.join(hub, "Other.md"), "# Other\n\n---\n\n## Its own\n\nwords of the other\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).and(page.locator(":enabled")).click();
    const words = () => block(page, 1, "alpha words"),
      row = (name: string) => page.getByRole("treeitem", { name: new RegExp(`^${name}\\.md`) }),
      /** The note's slides, by its row in Files: the window and its steps stay. */
      slidesOf = async (name: string, text: string) => {
        await row(name).click();
        await page.locator(".crumb", { hasText: `${name}.md` }).waitFor();
        if (!(await page.locator(".slides > .slide").count())) await key(page).and(page.locator(":enabled")).click();
        await page.locator(".slides > .slide", { hasText: text }).waitFor();
        await page.locator("section.slides").focus();
      };
    await move(page, 1, "alpha words", 6, 1);
    await stands(words(), "7 / span 6", "2 / span 1");
    const id = () => /^id: (\S+)$/m.exec(fs.readFileSync(path.join(hub, "Talk.md"), "utf8"))?.[1],
      kept = () => fs.readFileSync(path.join(hub, SLIDES, `${id()}.toml`), "utf8");
    await waitFor(() => (id() && fs.existsSync(path.join(hub, SLIDES, `${id()}.toml`)) ? true : undefined));
    const then = kept();

    await slidesOf("Other", "words of the other");
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(700);
    assert.equal(kept(), then);
    assert.equal(await page.getByText("Couldn't undo").count(), 0, "left alone, with no word about it");
    await page.getByRole("menubar").getByRole("menuitem", { name: "Edit", exact: true }).click();
    const undo = page.getByRole("menuitem", { name: /^Undo/ });
    assert.match(await undo.innerText(), /^Undo move of a block in Talk\.md/);
    assert.equal(await undo.getAttribute("aria-disabled"), "true");
    await page.keyboard.press("Escape");

    // from Files the step is the window's last: it says why it isn't taken, and stays
    await row("Other").focus();
    await page.keyboard.press("Control+z");
    await page.getByText("its slides aren't shown").first().waitFor();
    assert.equal(kept(), then);

    await slidesOf("Talk", "alpha words");
    await stands(words(), "7 / span 6", "2 / span 1");
    await page.keyboard.press("Control+z");
    await stands(words(), "1 / span 6", "2 / span 1");
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

const SWING = `t,angle\n${Array.from({ length: 101 }, (_, i) => `${i / 50},${Math.cos(i / 8).toFixed(4)}`).join("\n")}\n`;
const FLOW = JSON.stringify({
  paperboat: 1,
  station: { name: "loop", version: "0.1.0" },
  flow: { nodes: [{ id: "k", type: "gain", pos: [0, 0] }], edges: [] },
});
/** A slide for each kind of block that answers the pointer, each beside some words. */
const LIVE = `${[
  "# Talk",
  "## Part\n\nwords beside the part\n\n![[part.stl]]",
  "## Plot\n\nwords beside the plot\n\n![[swing.csv]]",
  "## Cell\n\nwords beside the cell\n\n```python\nfit_one\n```",
  "## Flow\n\nwords beside the flow\n\n![[loop.psf]]",
].join("\n\n---\n\n")}\n`;

/** A drag of the pointer from one point of a box to another, both as shares of it. */
async function across(page: Page, el: Locator, from: [number, number], to: [number, number]) {
  const b = (await el.boundingBox())!;
  await page.mouse.move(b.x + b.width * from[0], b.y + b.height * from[1]);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * to[0], b.y + b.height * to[1], { steps: 8 });
  assert.equal(await page.locator(".board-slot").count(), 0, "a drag inside doesn't drag the block");
  await page.mouse.up();
}
/** The time a plot's readout names with the pointer at 0.7 of its width. */
async function read(page: Page, plot: Locator) {
  const b = (await plot.locator(".u-over").boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.7, b.y + b.height / 2);
  return Number(/x=([\d.]+)/.exec(await plot.locator(".pb-plot2d-readout").innerText())![1]);
}
/** What is under a point of the screen: the band, the corner, or the block's inside. */
const under = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([x, y]) => {
      const el = document.elementFromPoint(x, y);
      return el?.matches(".board-cell-band")
        ? "band"
        : el?.closest(".board-cell-grip")
          ? "corner"
          : el?.closest(".board-cell-inside")
            ? "inside"
            : "beside";
    },
    [x, y],
  );

test("a live block is used inside as in the note, and dragged by its edge", { skip, timeout: 240_000 }, async () => {
  const tmp = tempDir("malachite-slide-live-"),
    hub = path.join(tmp, "hub"),
    ipc = path.join(tmp, "ipc"),
    evals: string[] = [];
  makeHub(hub, { id: "h_slidelive", name: "Live" });
  fs.writeFileSync(path.join(hub, "part.stl"), STL);
  fs.writeFileSync(path.join(hub, "swing.csv"), SWING);
  fs.writeFileSync(path.join(hub, "loop.psf"), FLOW);
  fs.writeFileSync(path.join(hub, "Talk.md"), LIVE);
  fs.mkdirSync(ipc);
  const runtime = fakeRuntime(path.join(ipc, "runtime.sock"), evals),
    daemon = fakeDaemon(path.join(tmp, "control.sock"), ipc, { calls: [] });
  const { browser, url, close } = await startApp(hub, {
    tmp,
    sock: path.join(tmp, "control.sock"),
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 960 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).and(page.locator(":enabled")).click();
    const live = (n: number) => slide(page, n).locator(".board-cell.live");
    const show = async (n: number) => {
      await slide(page, n).evaluate(
        (el) =>
          new Promise<void>((r) => {
            el.scrollIntoView({ block: "center" });
            requestAnimationFrame(() => requestAnimationFrame(() => r()));
          }),
      );
      await live(n).waitFor();
    };

    /** What each kind of block is used for, inside it. */
    const use: [string, (cell: Locator) => Promise<void>][] = [
      [
        "a 3D part turns",
        async (cell) => {
          const canvas = cell.locator("canvas").first();
          await canvas.waitFor({ timeout: 30_000 });
          await page.waitForTimeout(300);
          const before = await canvas.screenshot();
          await across(page, canvas, [0.4, 0.5], [0.7, 0.65]);
          await page.waitForTimeout(300);
          assert.ok(!before.equals(await canvas.screenshot()), "it turned");
        },
      ],
      [
        "a plot zooms",
        async (cell) => {
          await cell.locator(".u-over").waitFor();
          const before = await read(page, cell);
          await across(page, cell.locator(".u-over"), [0.1, 0.5], [0.4, 0.5]);
          assert.notEqual(await read(page, cell), before);
          // back to the whole range for the next size
          await cell.locator(".u-over").dblclick();
        },
      ],
      [
        "code is selected, and Run runs it",
        async (cell) => {
          // a click past the words first: a drag that starts in words still chosen would drag those
          const b = (await cell.locator(".pm-code-src code").boundingBox())!;
          await page.mouse.click(b.x + b.width - 1, b.y + b.height / 2);
          await across(page, cell.locator(".pm-code-src code"), [0.02, 0.5], [0.9, 0.5]);
          assert.match(await page.evaluate(() => String(getSelection())), /fit/);
          const ran = evals.length;
          await cell.getByRole("button", { name: /^Run/ }).click();
          await cell.locator(".out").getByText("fit_one").waitFor();
          await waitFor(() => (evals.length > ran ? true : undefined));
        },
      ],
      [
        "a flow is looked round in",
        async (cell) => {
          await cell.locator(".slide-body > *").first().waitFor();
          await across(page, cell.locator(".board-cell-inside"), [0.5, 0.6], [0.7, 0.8]);
        },
      ],
    ];

    const widths: number[] = [];
    for (const [round, size] of [
      { width: 1500, height: 960 },
      { width: 900, height: 900 },
    ].entries()) {
      await page.setViewportSize(size);
      // wait for the slide box and every Board page's ResizeObserver zoom to settle after the resize
      await page.waitForFunction(
        ([round, firstWidth]) => {
          const slides = [...document.querySelectorAll<HTMLElement>(".slides > .slide")];
          if (slides.length < 5) return false;
          if (round && slides[1].getBoundingClientRect().width >= firstWidth * 0.8) return false;
          return slides.every((sl) => {
            const fit = sl.querySelector<HTMLElement>(".board-fit");
            const bp = sl.querySelector<HTMLElement>(".board-page");
            if (!fit || !bp || !fit.clientWidth || !fit.clientHeight) return false;
            const pageW = parseFloat(getComputedStyle(bp).width);
            const pageH = parseFloat(getComputedStyle(bp).height);
            if (!pageW || !pageH) return false;
            const want = Math.min(fit.clientWidth / pageW, fit.clientHeight / pageH);
            const got = parseFloat(getComputedStyle(bp).getPropertyValue("--page-zoom"));
            return Number.isFinite(got) && Math.abs(got - want) < 0.005;
          });
        },
        [round, widths[0] ?? 0] as const,
      );
      await page.evaluate(
        () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      );
      widths.push((await slide(page, 1).boundingBox())!.width);
      for (const [i, [what, used]] of use.entries()) {
        const n = i + 1;
        await show(n);
        const stood = await at(live(n));
        await used(live(n));
        // where it starts: a cell is taller once it has said something
        const starts = (where: string) => where.replace(/ \/ span \d+/g, "");
        assert.equal(starts(await at(live(n))), starts(stood), `${what}: the block stays where it was`);

        // the band: some 10 px on the screen, however small the slide is
        await show(n);
        const box = (await live(n).boundingBox())!,
          y = box.y + box.height / 2;
        assert.equal(await under(page, box.x - 3, y), "band", `${what}: outside its edge`);
        assert.equal(await under(page, box.x + 4, y), "band", `${what}: inside its edge`);
        assert.notEqual(await under(page, box.x + 12, y), "band", `${what}: further in`);
        assert.equal(
          await live(n)
            .locator(".board-cell-band")
            .evaluate((el) => getComputedStyle(el).cursor),
          "move",
        );
        await live(n).hover();
        const corner = await live(n)
          .locator(".board-cell-grip")
          .evaluate((el) => {
            const g = el.getBoundingClientRect();
            const sc = el.closest(".slides")?.getBoundingClientRect();
            const x = g.x + g.width / 2,
              y = g.y + g.height / 2;
            const hit = document.elementFromPoint(x, y);
            const kind = hit?.matches(".board-cell-band")
              ? "band"
              : hit?.closest(".board-cell-grip")
                ? "corner"
                : hit?.closest(".board-cell-inside")
                  ? "inside"
                  : "beside";
            return {
              kind,
              hit: hit ? `${hit.tagName}.${(hit as HTMLElement).className}` : "null",
              grip: { x: g.x, y: g.y, w: g.width, h: g.height },
              slidesBottom: sc?.bottom,
              zoom: el.closest(".board-page")
                ? getComputedStyle(el.closest(".board-page")!).getPropertyValue("--page-zoom")
                : "",
            };
          });
        assert.equal(
          corner.kind,
          "corner",
          `${what} (round ${round}): hit ${corner.hit} at grip ${JSON.stringify(corner.grip)}, slidesBottom=${corner.slidesBottom}, zoom=${corner.zoom}`,
        );

        await edge(page, n, live(n), round ? 6 : 0, round ? 1 : 3);
        await page.waitForFunction(
          ([el, was]) => `${(el as HTMLElement).style.gridColumn} | ${(el as HTMLElement).style.gridRow}` !== was,
          [await live(n).elementHandle(), stood] as const,
        );
      }
    }
    assert.ok(widths[1] < widths[0] * 0.8, `two sizes of the slide: ${widths.join(", ")}`);

    // a right click inside one is the slide's too: one menu, with its one line
    for (let n = 1; n <= use.length; n++) {
      await show(n);
      await page.evaluate(() => getSelection()?.removeAllRanges());
      await live(n).locator(".board-cell-inside").click({ button: "right" });
      await page.getByRole("menuitem", { name: "Arrange by itself" }).waitFor();
      assert.equal(await page.getByRole("menu").count(), 1);
      await page.keyboard.press("Escape");
      await page.getByRole("menu").waitFor({ state: "detached" });
    }

    // the block that has the focus moves with the arrow keys
    await show(1);
    const stood = await at(live(1));
    await live(1).focus();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowLeft");
    assert.notEqual(await at(live(1)), stood);

    // a double click on its edge goes to its words
    await show(2);
    const box = (await live(2).boundingBox())!;
    await page.mouse.dblclick(box.x + 1, box.y + box.height / 2);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await close();
    daemon.close();
    runtime.close();
  }
});

test("hovering a slide element shows its box outline alongside the resize grip, never at rest, in read-only, or in Present", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-slide-hover-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slidehover", name: "Hover" });
  fs.writeFileSync(path.join(hub, "Talk.md"), "# Talk\n\n---\n\n1. enumerated\n2. list\n");
  fs.writeFileSync(
    path.join(hub, "Fixed.md"),
    "---\nsealed: 2026-01-01\n---\n\n# Fixed\n\n---\n\n1. sealed\n2. list\n",
  );
  const { browser, url, close } = await startApp(hub, { tmp });
  const before = (cell: Locator) =>
    cell.evaluate((el) => {
      const s = getComputedStyle(el, "::before");
      return {
        content: s.content,
        opacity: s.opacity,
        boxShadow: s.boxShadow,
        pointerEvents: s.pointerEvents,
        borderRadius: s.borderRadius,
      };
    });
  const gripOpacity = (cell: Locator) =>
    cell.locator(".board-cell-grip").evaluate((el) => getComputedStyle(el).opacity);
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    const setBg = await page.evaluate(async () => {
      const r = await fetch("/api/slides?path=Talk.md", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ background: "dark" }),
      });
      return r.status;
    });
    assert.equal(setBg, 200);
    await page.reload();
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).and(page.locator(":enabled")).click();
    const list = block(page, 1, "enumerated");
    await list.waitFor();
    await page.waitForFunction(
      () => !!document.querySelectorAll(".slides > .slide")[1]?.classList.contains("theme-dark"),
    );

    // at rest: both corner and box outline are hidden
    await page.mouse.move(1, 1);
    await page.waitForFunction(
      (el) =>
        getComputedStyle(el, "::before").opacity === "0" &&
        getComputedStyle(el.querySelector(".board-cell-grip")!).opacity === "0",
      await list.elementHandle(),
    );
    assert.notEqual((await before(list)).content, "none");

    // hovered on editable slide: box outline and resize grip appear together
    await list.hover();
    await page.waitForFunction(
      (el) =>
        getComputedStyle(el, "::before").opacity === "1" &&
        getComputedStyle(el.querySelector(".board-cell-grip")!).opacity === "1",
      await list.elementHandle(),
    );
    const shown = await before(list);
    assert.notEqual(shown.boxShadow, "none");
    assert.equal(shown.pointerEvents, "none");
    assert.equal(shown.borderRadius, "8px");
    assert.equal(await gripOpacity(list), "1");

    // Present: read-only slide shows no outline and no resize grip on hover
    await openNotch(page);
    await page
      .getByRole("group", { name: "Note controls" })
      .getByRole("button", { name: "Present", exact: true })
      .click();
    const present = page.getByRole("dialog", { name: "Presentation" });
    await present.locator(".slide").waitFor();
    if ((await present.locator(".slide").getAttribute("data-slide")) !== "2") await page.keyboard.press("ArrowRight");
    const pList = present.locator(".board-cell", { hasText: "enumerated" });
    await pList.waitFor();
    await pList.hover();
    assert.equal((await before(pList)).content, "none");
    assert.equal(await present.locator(".board-cell-grip").count(), 0);
    await page.keyboard.press("Escape");
    await present.waitFor({ state: "detached" });

    // sealed (read-only) note: no outline and no resize grip on hover
    await openNotch(page);
    await page.getByRole("group", { name: "Note controls" }).getByRole("button", { name: "Back" }).click();
    await page
      .getByRole("treeitem", { name: /^Fixed/ })
      .first()
      .click();
    await page.locator(".pm-doc h1", { hasText: "Fixed" }).waitFor();
    await key(page).click();
    const sList = block(page, 1, "sealed");
    await sList.waitFor();
    await sList.hover();
    assert.equal((await before(sList)).content, "none");
    assert.equal(await slide(page, 1).locator(".board-cell-grip").count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await close();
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
