// Ctrl K finds a command by the other words it carries, not by its name alone: the kit gives its own commands some.
// Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

test("Ctrl K finds a command by another word for it", { skip, timeout: 90_000 }, async () => {
  const tmp = tempDir("malachite-search-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_search", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "Rig.md"), "# Rig\n\nThe arm.\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    await page.goto(`${url}?open=Rig.md`);
    await page.locator(".pm-doc", { hasText: "The arm." }).waitFor();
    await page.keyboard.press("ControlOrMeta+k");
    const search = page.getByRole("dialog").getByRole("combobox"),
      rows = page.getByRole("dialog").getByRole("option");
    for (const [typed, found] of [
      ["duplicate", /^Save as…/],
      ["close tab", /^Close file/],
    ] as const) {
      await search.fill(typed);
      await rows.filter({ hasText: found }).waitFor({ timeout: 5000 });
      assert.match((await rows.first().textContent()) ?? "", found, typed);
    }
  } finally {
    await close();
  }
});
