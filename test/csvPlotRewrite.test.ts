// A CSV's plot draws the file as it is now: written again with the same column names under an open note, or under its
// own tab, its curve and axes are the new numbers'. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

test("a CSV written again with the same column names is drawn anew, in a note and in its own tab", {
  skip,
  timeout: 90_000,
}, async () => {
  const dir = tempDir("mlc-csvplot-"),
    hub = path.join(dir, "hub"),
    csv = path.join(hub, "level.csv");
  makeHub(hub, { id: "h_csvplot", name: "Tank Lab" });
  const write = (rows: number, step: number) =>
    fs.writeFileSync(csv, `t,level\n${Array.from({ length: rows }, (_, i) => `${i},${i * step}\n`).join("")}`);
  write(4, 1);
  fs.writeFileSync(path.join(hub, "a.md"), "# A\n\n![[level.csv]]\n");
  const { browser, url, close } = await startApp(hub, { tmp: dir });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1300, height: 900 } })).newPage();
    /** The picture of the plot on the screen, once it stays. */
    const drawn = async () => {
      const canvas = page.locator(".fplot:visible canvas").first();
      let last = "";
      for (;;) {
        await page.waitForTimeout(300);
        const now = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
        if (now === last) return now;
        last = now;
      }
    };
    await page.goto(url);
    for (const [item, shows, rows, step] of [
      [/^a\.md/, ".pm-doc .chd:has-text('6 rows')", 6, 100],
      [/^level\.csv/, ".cm-content:has-text('7,70000')", 8, 10_000],
    ] as const) {
      await page.getByRole("treeitem", { name: item }).click();
      const old = await drawn();
      write(rows, step);
      await page.locator(shows).first().waitFor(); // the new file is read
      const now = await drawn();
      assert.notEqual(now, old, `${item}: the plot is still the old one`);
      // and it is what opening the file as it now is draws
      await page.reload();
      await page.getByRole("treeitem", { name: item }).click();
      assert.equal(await drawn(), now, `${item}: the plot of the file as it is`);
    }
  } finally {
    await close();
  }
});
