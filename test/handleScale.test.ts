// Interface scale in a browser tab (paperboat-ui#1033): a block's handle stands beside that block, however far down the
// note it is, and a table's grips on its columns' edges. Needs the built page and a Chrome (set CHROME), as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { listHub, makeHub, skip, startApp, tempDir } from "./browser.ts";

test("at 75 and 125 % a handle stands beside its block, and a table's grips on its columns", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-scale-");
  const hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_scale", name: "scale" });
  listHub(path.join(tmp, "home"), "h_scale", hub);
  fs.mkdirSync(path.join(hub, "notes"));
  const paragraphs = Array.from({ length: 12 }, (_, i) => `Paragraph ${i + 1}.`).join("\n\n");
  fs.writeFileSync(
    path.join(hub, "notes", "long.md"),
    `${paragraphs}\n\n| one | two | three |\n| --- | --- | --- |\n| 1 | 2 | 3 |\n`,
  );
  const app = await startApp(hub, { tmp });
  try {
    const page = await (await app.browser.newContext({ viewport: { width: 1100, height: 900 } })).newPage();
    await page.goto(`${app.url}?open=notes/long.md&mode=blocks`);
    const doc = page.locator(".pm-doc"),
      handle = page.locator(".pm-handle");
    for (const zoom of [0.75, 1.25]) {
      await doc.waitFor();
      await page.evaluate((z) => (document.documentElement.style.zoom = String(z)), zoom);
      // the tenth paragraph: far enough down that a place left in the screen's pixels is another block's
      const block = doc.locator("p", { hasText: "Paragraph 10." });
      const b = (await block.boundingBox())!;
      await page.mouse.move(b.x + 20, b.y + b.height / 2);
      await handle.waitFor();
      const h = (await handle.boundingBox())!;
      const off = h.y + h.height / 2 - (b.y + b.height / 2);
      assert.ok(Math.abs(off) <= b.height / 2, `at ${zoom} the handle is ${off} px off its block`);
      assert.ok(h.x + h.width <= b.x + 1 && b.x - h.x <= 34 * zoom + 1, `at ${zoom} the handle is in the margin`);

      await doc.locator(".pm-tbox td", { hasText: "1" }).click();
      await page.locator(".pm-grips .rsz").first().waitFor();
      const [cells, grips] = await page.evaluate(() => {
        const edges = (of: string, at: (r: DOMRect) => number) =>
          [...document.querySelectorAll(of)].map((e) => at(e.getBoundingClientRect()));
        return [
          edges(".pm-tbox tr:first-child > *", (r) => r.right),
          edges(".pm-grips .rsz", (r) => r.left + r.width / 2),
        ];
      });
      assert.equal(grips.length, 3);
      for (const [i, x] of grips.entries())
        assert.ok(Math.abs(x - cells[i]!) <= 2, `at ${zoom} grip ${i + 1} is ${x - cells[i]!} px off its edge`);
      await page.reload();
    }
  } finally {
    await app.close();
  }
});
