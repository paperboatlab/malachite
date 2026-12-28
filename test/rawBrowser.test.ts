// A hub's file opened at its own address, in a browser (server/routes/fileRoutes.ts): a page's link to a new window
// opens one, which stays in the page's sandbox, and a link to download downloads nothing. Needs the built
// page (npm run build) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

test("a hub's page opens a new window from its link and downloads nothing", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-raw-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_rawpage", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "other.html"), "<h1>Other</h1>\n");
  fs.writeFileSync(
    path.join(hub, "page.html"),
    '<a href="?path=other.html" target="_blank">The other page</a> <a href="?path=other.html" download>Keep it</a>\n',
  );
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const context = await browser.newContext({ acceptDownloads: true }),
      page = await context.newPage();
    let downloads = 0;
    page.on("download", () => downloads++);
    await page.goto(`${url}api/raw?path=page.html`);
    const [other] = await Promise.all([
      context.waitForEvent("page", { timeout: 10_000 }),
      page.getByRole("link", { name: "The other page" }).click(),
    ]);
    await other.locator("h1", { hasText: "Other" }).waitFor();
    assert.equal(await other.evaluate(() => window.origin), "null", "the new window is sandboxed too");
    await page.getByRole("link", { name: "Keep it" }).click();
    await page.waitForTimeout(1000);
    assert.equal(downloads, 0);
  } finally {
    await close();
  }
});
