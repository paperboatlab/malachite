// The cells the Note menu and Ctrl K insert, and the sessions they restart, are those of the runtimes the computer has
// (malachite#119): with Python alone no Julia is offered, and a runtime that came meanwhile is there as the window comes
// back; with none, neither is. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { fakeDaemon } from "./fakes.ts";

const hubIn = (tmp: string) => {
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_runtimes", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "Swing-up.md"), "# Swing-up\n\nPump the energy.\n");
  return hub;
};

/** The note menu's inserts, and the Restart rows of Ctrl K. */
async function offered(page: Page) {
  await page.locator(".pm-doc p", { hasText: "Pump the energy." }).click({ button: "right" });
  const menu = page.locator(".pop-float").getByRole("menu", { name: "Note" });
  await menu.getByRole("menuitem", { name: "Insert table" }).waitFor();
  const inserts = await menu.getByRole("menuitem", { name: /cell$/ }).allInnerTexts();
  await page.keyboard.press("Escape");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox").fill("Restart the");
  await page.waitForTimeout(300);
  const restarts = await page.locator("#pb-search-list [role=option]").allTextContents();
  await page.keyboard.press("Escape");
  await page.getByRole("combobox").waitFor({ state: "detached" });
  return {
    inserts: inserts.map((t) => t.trim()),
    restarts: restarts.flatMap((t) => /Restart the \w+ session/.exec(t) ?? []),
  };
}

test("Python alone is offered alone; Julia, come meanwhile, as the window comes back", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-runtimes-"),
    sock = path.join(tmp, "control.sock"),
    runtimes = ["python"],
    daemon = fakeDaemon(sock, tmp, { calls: [], runtimes });
  const { browser, url, close } = await startApp(hubIn(tmp), { tmp, sock });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    await page.goto(`${url}?open=Swing-up.md`);
    await page.locator(".pm-doc h1").waitFor();
    // Ctrl K's ways to begin have the Python cell
    await page.keyboard.press("ControlOrMeta+k");
    await page.locator("#pb-search-list").getByText("Insert Python cell").waitFor();
    assert.equal(await page.locator("#pb-search-list").getByText("Julia").count(), 0);
    await page.keyboard.press("Escape");
    assert.deepEqual(await offered(page), {
      inserts: ["Insert Python cell"],
      restarts: ["Restart the Python session"],
    });
    runtimes.push("julia");
    const asked = page.waitForResponse((r) => r.url().endsWith("/api/runtimes"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await asked;
    assert.deepEqual(await offered(page), {
      inserts: ["Insert Julia cell", "Insert Python cell"],
      restarts: ["Restart the Julia session", "Restart the Python session"],
    });
  } finally {
    await close();
    daemon.close();
  }
});

test("with no runtime, no cell is offered and no session to restart", { skip, timeout: 60_000 }, async () => {
  const tmp = tempDir("malachite-runtimes-");
  const { browser, url, close } = await startApp(hubIn(tmp), { tmp }); // no paperboatd answers
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    await page.goto(`${url}?open=Swing-up.md`);
    await page.locator(".pm-doc h1").waitFor();
    assert.deepEqual(await offered(page), { inserts: [], restarts: [] });
  } finally {
    await close();
  }
});
