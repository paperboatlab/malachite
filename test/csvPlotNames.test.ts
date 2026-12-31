// A CSV's column names are plain text in its plot's legend and axis: `sleep_h` is not `sleep` with a subscript h
// (malachite#111), and a quoted `"R[1,1]"` is one name, in the file's own view and in a note's embed. Needs the built
// page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp, tempDir } from "./browser.ts";
import { shoot } from "./shots.ts";

test("a CSV column name with an underscore or a quoted comma is drawn as written in the plot's legend and axis", {
  skip,
  timeout: 90_000,
}, async () => {
  const dir = tempDir("mlc-csvnames-"),
    hub = path.join(dir, "hub"),
    bin = path.join(dir, "paperboat");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat", "hub.toml"), 'id = "h_csvnames"\nname = "csvnames"\nschema = 3\n');
  fs.writeFileSync(
    path.join(hub, "x.csv"),
    'day_n,sleep_h,coffee_cups,"R[1,1]"\n1,7,2,1\n2,6,3,0\n3,8,1,-1\n4,5,4,0\n',
  );
  fs.writeFileSync(path.join(hub, "a.md"), "# A\n\n![[x.csv]]\n");
  fs.writeFileSync(bin, "#!/bin/sh\necho '[]'\n", { mode: 0o755 });
  const { browser, url, close } = await startApp(hub, { tmp: dir, bin });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1300, height: 900 } })).newPage();
    await page.goto(url);
    const asWritten = async (where: string) => {
      const plot = page.locator(where).locator(".fplot, .csvplot").first();
      await plot.waitFor({ timeout: 10_000 });
      const text = (await plot.innerText()).replace(/\s+/g, " ");
      for (const name of ["sleep_h", "coffee_cups", "day_n", "R[1,1]"])
        assert.ok(text.includes(name), `${where}: ${name} in ${text}`);
      assert.equal(await plot.locator(".katex, sub").count(), 0, `${where}: no subscript or TeX`);
    };
    await page.getByRole("treeitem", { name: /^x\.csv/ }).click();
    await asWritten(".fileview, main");
    await shoot(page, "csv-plot-names");
    await page.getByRole("treeitem", { name: /^a\.md/ }).click();
    await asWritten(".pm-doc");
  } finally {
    await close();
  }
});
