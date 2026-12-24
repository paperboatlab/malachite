// In a small window the menus at the pointer (a right-click in a note or on the Graph page) open inside it, and Esc
// gives the focus back to what had it. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const WINDOW = { width: 480, height: 400 };

/** The menu that is open, once it is placed: inside the window, its last entry in reach. */
async function inside(page: Page, name: string) {
  const menu = page.locator(".pop-float").getByRole("menu", { name });
  await menu.waitFor();
  const at = (await menu.boundingBox())!;
  assert.ok(at.x >= 0 && at.x + at.width <= WINDOW.width, `${name}: ${at.x} to ${at.x + at.width} across`);
  assert.ok(at.y >= 0 && at.y + at.height <= WINDOW.height, `${name}: ${at.y} to ${at.y + at.height} down`);
  await menu.getByRole("menuitem").last().click({ trial: true });
}

test("a right-click's menu opens inside a small window", { skip, timeout: 60_000 }, async () => {
  const tmp = tempDir("mlc-small-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_small", name: "small" }),
    file = path.join(hub, "index.md");
  fs.writeFileSync(file, "# Lab\n\nFirst.\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: WINDOW, reducedMotion: "reduce" });
    page.setDefaultTimeout(8000);
    await page.goto(`${url}?open=index.md`);
    const line = page.locator(".pm-doc p", { hasText: "First." });
    await line.evaluate((p) => p.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300); // its scroll is over: one closes a menu at the pointer
    const { x, y, width, height } = (await line.boundingBox())!;
    await page.mouse.click(x + width - 4, y + height / 2, { button: "right" });
    await inside(page, "Note");
    await page.keyboard.press("Escape");
    await page.keyboard.type(" Second.");
    await waitForFile(file, "# Lab\n\nFirst. Second.\n");

    // the graph has one note, in the middle: the window's corner is made to stand there
    await page.goto(`${url}?page=graph&layout=tree`);
    const graph = page.getByRole("img", { name: /^Hub graph:/ });
    await graph.waitFor();
    await page.waitForTimeout(500);
    const box = (await graph.boundingBox())!,
      root = { x: box.x + box.width / 2, y: box.y + (box.height - 34) / 2 },
      corner = { x: box.x + box.width - 12, y: box.y + box.height - 12 };
    await page.mouse.move(box.x + 6, box.y + 6);
    await page.mouse.down();
    await page.mouse.move(box.x + 6 + corner.x - root.x, box.y + 6 + corner.y - root.y, { steps: 4 });
    await page.mouse.up();
    await page.mouse.click(corner.x, corner.y, { button: "right" });
    await inside(page, "File");
  } finally {
    await close();
  }
});
