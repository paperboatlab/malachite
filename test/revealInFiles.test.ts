// Reveal in Files from a tab's menu (the owner's report of 2026-12-09): in a narrow window, with the Files panel folded
// and the file's folder shut, the panel opens, the folders open down to the file, its row is chosen and in view. And an
// .html file: the bar above its source and Open in browser in its menu, the page served at /page/ with the files
// beside it, its script run only once the hub is trusted. Needs the built page and a Chrome, as previewTabs.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { trust, untrust } from "../server/trust.ts";
import { skip, startApp, tempDir } from "./browser.ts";
import { standInCli } from "./standIn.ts";

function hub(tmp: string) {
  const dir = path.join(tmp, "hub");
  fs.mkdirSync(path.join(dir, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(dir, ".paperboat", "hub.toml"), 'id = "h_reveal"\nname = "reveal"\nschema = 3\n');
  fs.mkdirSync(path.join(dir, "notes/deep"), { recursive: true });
  fs.mkdirSync(path.join(dir, "site"), { recursive: true });
  fs.writeFileSync(path.join(dir, "notes/deep/inner.md"), "# Inner\n\nThe words of inner.\n");
  fs.writeFileSync(path.join(dir, "top.md"), "# Top\n\nThe words of top.\n");
  fs.writeFileSync(
    path.join(dir, "site/index.html"),
    '<link rel="stylesheet" href="style.css"><h1>Hi</h1><p id="out">as written</p><script type="module" src="run.js"></script>\n',
  );
  fs.writeFileSync(
    path.join(dir, "site/run.js"),
    `const read = (url) => fetch(url).then((r) => r.text(), () => "refused");
document.querySelector("#out").textContent = [await read("data.txt"), await read("../.paperboat/hub.toml"), await read("/api/hub")].join(", ");
`,
  );
  fs.writeFileSync(path.join(dir, "site/data.txt"), "7 bar");
  fs.writeFileSync(path.join(dir, "site/style.css"), "h1 { color: red }\n");
  return dir;
}

test("Reveal in Files from a tab opens the folded panel and the shut folders, and goes to the file", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-reveal-");
  const { browser, url, close } = await startApp(hub(tmp), { tmp, bin: standInCli(tmp) });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 800 } })).newPage();
    await page.goto(url);
    const row = (n: string) => page.getByRole("treeitem", { name: new RegExp(`^${n}\\b`) });
    await row("notes").click(); // folders start closed: open the one holding inner.md
    await row("inner").dblclick(); // kept
    await page.locator(".pm-doc", { hasText: "The words of inner." }).first().waitFor({ timeout: 5000 });
    await row("top").dblclick();
    await page.locator(".pm-doc", { hasText: "The words of top." }).first().waitFor({ timeout: 5000 });
    await row("notes").click(); // shut the folder holding inner.md
    assert.equal(await row("inner").count(), 0);
    await page.setViewportSize({ width: 640, height: 800 }); // Files folds to its slim bar
    await page.waitForTimeout(300);
    assert.ok(!(await row("notes").isVisible()), "the Files panel is folded");

    await page.getByRole("tab", { name: /^inner/ }).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Reveal in Files" }).click();
    const inner = row("inner");
    await inner.waitFor({ state: "visible", timeout: 5000 });
    assert.equal(await inner.getAttribute("aria-selected"), "true");
    const box = (await inner.boundingBox())!;
    assert.ok(box.y >= 0 && box.y + box.height <= 800 && box.x >= 0 && box.x + box.width <= 640, "in view");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-path")), "notes/deep/inner.md");
    assert.ok(
      await page.locator(".pm-doc", { hasText: "The words of top." }).first().isVisible(),
      "the shown tab stays",
    );
  } finally {
    await close();
  }
});

test("an .html file offers the browser: the bar above its source, the menu, and the page at /page/", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-page-"),
    dir = hub(tmp);
  const { browser, url, close } = await startApp(dir, { tmp, bin: standInCli(tmp) });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 800 } })).newPage();
    await page.goto(url);
    const row = (n: string) => page.getByRole("treeitem", { name: new RegExp(`^${n}\\b`) });
    await row("site").click(); // folders start closed
    await row("index.html").click();
    const bar = page.getByRole("note", { name: "A web page" });
    await bar.waitFor({ timeout: 5000 });
    assert.match((await bar.textContent()) ?? "", /This is a web page\.\s*Open in browser/);
    await page.locator(".fedit .cm-editor", { hasText: "<h1>Hi</h1>" }).waitFor({ timeout: 5000 }); // the source stays
    const popup = page.waitForEvent("popup");
    await bar.getByRole("button", { name: "Open in browser" }).click();
    const opened = await popup;
    await opened.waitForLoadState();
    // at an address with the hub's key of this run, which the page's own links keep
    assert.match(opened.url(), /\/page\/~[\w-]{32}\/site\/index\.html$/);
    const red = () => opened.locator("h1").evaluate((h) => getComputedStyle(h).color);
    assert.equal(await red(), "rgb(255, 0, 0)");
    assert.equal(await opened.locator("#out").textContent(), "as written", "a hub not trusted: its script doesn't run");
    // trusted (Settings › Hub): it runs, reads the hub's files, and neither a hidden one nor Malachite's API
    trust("h_reveal", dir);
    await opened.reload();
    await opened.locator("#out", { hasText: "7 bar, refused, refused" }).waitFor({ timeout: 5000 });
    assert.equal(await red(), "rgb(255, 0, 0)");
    untrust(dir);
    await opened.reload();
    assert.equal(await opened.locator("#out").textContent(), "as written", "not trusted any more");
    await opened.close();
    await row("index.html").click({ button: "right" });
    assert.ok(await page.getByRole("menuitem", { name: "Open in browser" }).isVisible());
    await page.keyboard.press("Escape");
    await row("top").click({ button: "right" });
    assert.equal(await page.getByRole("menuitem", { name: "Open in browser" }).count(), 0);
    assert.equal((await fetch(`${url}page/.paperboat/hub.toml`)).status, 404, "never the hub's own files");
  } finally {
    await close();
  }
});
