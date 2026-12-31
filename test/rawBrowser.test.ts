// A hub's file opened at its own address, in a browser (server/routes/fileRoutes.ts): a page's link to a new window
// opens one, which stays in the page's sandbox, a link to download downloads nothing, and a sound plays. Needs the built
// page (npm run build) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

/** A second of silence: 8 kHz, 8 bit, one channel. */
function silence() {
  const n = 8000,
    head = Buffer.alloc(44);
  head.write("RIFF");
  head.writeUInt32LE(36 + n, 4);
  head.write("WAVEfmt ", 8);
  for (const [at, v] of [
    [16, 16],
    [24, n],
    [28, n],
    [40, n],
  ])
    head.writeUInt32LE(v, at);
  for (const [at, v] of [
    [20, 1],
    [22, 1],
    [32, 1],
    [34, 8],
  ])
    head.writeUInt16LE(v, at);
  head.write("data", 36);
  return Buffer.concat([head, Buffer.alloc(n, 128)]);
}

test("a hub's page opens a new window from its link and downloads nothing; a sound opened alone plays", {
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
  fs.writeFileSync(path.join(hub, "tone.wav"), silence());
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

    await page.goto(`${url}api/raw?path=tone.wav`);
    const ready = () => page.locator("video, audio").evaluate((m: HTMLMediaElement) => m.readyState);
    for (const end = Date.now() + 10_000; !(await ready()) && Date.now() < end; ) await page.waitForTimeout(100);
    assert.ok((await ready()) > 0, "the sound is loaded");
  } finally {
    await close();
  }
});
