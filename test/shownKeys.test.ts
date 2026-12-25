// A key shown beside an entry does what the entry does. The signs of the / menu, typed in an empty line, make their
// block, and the menus of Files show no key that does something else (Help at the window's edge: f1.test.ts).
// Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { END, makeHub, skip, startApp, tempDir } from "./browser.ts";

test("the signs of the / menu make their block, and the menus of Files show no key that does something else", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mlc-shownkeys-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_shownkeys", name: "Furuta Lab" });
  fs.mkdirSync(path.join(hub, "runs"));
  fs.writeFileSync(path.join(hub, "runs", "one.md"), "# Run 1\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage(),
      doc = page.locator(".pm-doc"),
      // a new note, the caret in an empty line under its text
      emptyLine = async (name: string) => {
        fs.writeFileSync(path.join(hub, `${name}.md`), "The first line.\n");
        await page.goto(`${url}?open=${name}.md`);
        await doc.locator("p", { hasText: "The first line." }).click();
        await page.keyboard.press(END);
        await page.keyboard.press("Enter");
      };
    await emptyLine("menu");
    await page.keyboard.type("/");
    await page.locator(".search.line").waitFor();
    // every entry with a sign, but for those that work inside a line ("**", "[[")
    const signs = await page.getByRole("option").evaluateAll((all) =>
      all.flatMap((o) => {
        const sign = o.querySelector("kbd")?.textContent,
          id = o.id.replace("pb-search-", "");
        return sign && !/^(inline-|bold|italic|strikethrough)/.test(id) ? [{ id, sign }] : [];
      }),
    );
    assert.ok(signs.length > 5);
    for (const { id, sign } of signs) {
      await emptyLine(id);
      await page.keyboard.type(sign);
      if (id === "code") await page.keyboard.press("Enter");
      else if (id !== "separator") await page.keyboard.type(" ");
      assert.notEqual(
        await doc
          .locator("> *")
          .nth(1)
          .evaluate((e) => e.tagName),
        "P",
        `${sign} makes a ${id}`,
      );
    }

    // Files: what a row's menu does that no key does, "Open to the side" and a file in the folder clicked, shows none
    const keys = async (at: string) => {
      await page.getByRole("treeitem", { name: at }).click({ button: "right" });
      const found = await page
        .locator(".file-menu [role=menuitem]")
        .evaluateAll((all) => all.flatMap((o) => o.querySelector("kbd")?.textContent ?? []));
      await page.keyboard.press("Escape");
      return found;
    };
    assert.deepEqual(await keys("menu"), ["Enter", "F2", "Del"]);
    assert.deepEqual(await keys("runs"), ["F2", "Del"]);
  } finally {
    await close();
  }
});
