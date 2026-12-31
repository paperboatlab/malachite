// A drag in a card of the live editor is no click: a 3D plot turned in a script's card, a CSV plot or a flow drawing
// dragged, words selected in an embedded note. None of them opens "pick another file", which a plain click on a card
// still does. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { cellHash } from "../server/note.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { figure, GL } from "./figureNote.ts";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#eee"/></svg>`;
const FLOW = {
  paperboat: 1,
  station: { name: "barista" },
  flow: {
    flow: "step",
    nodes: [
      { id: "start-1", type: "start", pos: [0, 0] },
      { id: "serve", type: "serve", pos: [200, 0] },
    ],
    edges: [{ from: ["start-1", "next"], to: ["serve", "in"] }],
  },
};
/** Each card's embed, and what in it is dragged. */
const CARDS = [
  ["spin.jl", ".figure-slot.is-live canvas"],
  ["run.csv", ".u-wrap canvas"],
  ["mix.psf", ".fp-wires"],
  ["other.md", ".notebody p"],
];

test("a drag in a card picks no other file, and a click on a card still does", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("mlc-carddrag-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_carddrag", name: "carddrag" });
  const code = "surf()\n";
  const hash = cellHash("julia", code, "spin.jl");
  const data = { "image/svg+xml": SVG, "application/vnd.paperboat.figure+json": figure("surface") };
  const run = { note: "n_drag", hash, lang: "julia", state: "done", outputs: [{ type: "display", data }] };
  for (const [f, text] of Object.entries({
    [`.paperboat/out/n_drag/${hash}.json`]: JSON.stringify(run),
    "spin.jl": code,
    "run.csv": "t,level\n0,1\n1,3\n2,2\n3,4\n",
    "mix.psf": JSON.stringify(FLOW),
    "other.md": "# Other\n\nThe head falls as the tank drains, slowly at first.\n",
    "n.md": `---\nid: n_drag\n---\n# Cards\n\n${CARDS.map(([f]) => `![[${f}]]`).join("\n\n")}\n\nEnd.\n`,
  })) {
    fs.mkdirSync(path.dirname(path.join(hub, f)), { recursive: true });
    fs.writeFileSync(path.join(hub, f), text);
  }
  const { browser, url, close } = await startApp(hub, { tmp, args: GL });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await page.goto(`${url}?open=n.md&mode=blocks`);
    const picker = page.locator(".search.line");
    /** Whether the gesture just made opened the picker: given the time a click takes to. */
    const opened = async () => {
      await page.waitForTimeout(400);
      return picker.isVisible();
    };
    for (const [i, [file, what]] of CARDS.entries()) {
      const target = page.locator(".pm-doc .pm-embed").nth(i).locator(what).first();
      await target.waitFor();
      await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const box = (await target.boundingBox())!;
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const drag = async (...to: [number, number][]) => {
        await page.mouse.move(x, y);
        await page.mouse.down();
        for (const [dx, dy] of to) await page.mouse.move(x + dx, y + dy, { steps: 8 });
        await page.mouse.up();
      };
      await drag([Math.min(60, box.width / 3), 4]);
      assert.equal(await opened(), false, `${file}: a drag`);
      await drag([Math.min(60, box.width / 3), 4], [0, 0]);
      assert.equal(await opened(), false, `${file}: a drag that comes back to where it began`);
    }
    await page.locator(".pm-doc .pm-embed .notebody p").click();
    await picker.waitFor();
  } finally {
    await close();
  }
});
