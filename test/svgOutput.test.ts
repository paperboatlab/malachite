// A cell's SVG output (a JulixPlot figure, a plot of matplotlib's) is where the cell is: in the note, in Read mode and
// in a note exported as one file. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { cellHash } from "../server/note.ts";
import { noteHtml } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { Sessions } from "../server/sessions.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300"/></svg>`;
const CODE = "figure()";

/** The picture's box, once it is loaded, and the window's width. */
async function picture(page: Page) {
  const img = page.locator(".screen.paper img");
  await img.waitFor({ state: "attached", timeout: 15_000 });
  await img.evaluate((i: HTMLImageElement) => i.decode());
  return { ...(await img.boundingBox())!, window: page.viewportSize()!.width };
}

test("a cell's SVG output is on the screen", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("mlc-svg-");
  const dir = makeHub(path.join(tmp, "hub"), { id: "h_svg", name: "Figures hub" });
  fs.writeFileSync(path.join(dir, "fig.md"), `---\nid: n_svg\n---\n# Figure\n\n\`\`\`julia\n${CODE}\n\`\`\`\n`);
  const hash = cellHash("julia", CODE),
    out = path.join(dir, ".paperboat/out/n_svg");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(
    path.join(out, `${hash}.json`),
    JSON.stringify({
      note: "n_svg",
      hash,
      lang: "julia",
      state: "done",
      outputs: [{ type: "display", data: { "image/svg+xml": SVG } }],
    }),
  );
  const control = new Control(path.join(tmp, "none.sock"), false),
    hub = new Hub(dir);
  const file = path.join(tmp, "fig.html");
  const sessions = new Sessions(hub, control, () => {});
  fs.writeFileSync(file, (await noteHtml({ hub, index: new Index(hub), sessions }, "fig.md")).html);
  const { browser, url, close } = await startApp(dir, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    for (const [where, at] of [
      ["the note", `${url}?open=fig.md`],
      ["Read mode", `${url}reader/`],
      ["the exported note", `file://${file}`],
    ]) {
      await page.goto(at);
      const box = await picture(page);
      assert.ok(box.x >= 0 && box.x + box.width <= box.window, `${where}: at ${box.x}, ${box.width} wide`);
      assert.deepEqual([box.width, box.height], [400, 300], where);
    }
  } finally {
    await close();
  }
});
