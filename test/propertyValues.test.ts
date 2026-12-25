// The properties table in the page: a tag with a comma is one tag, a text with a line end is still the same after a
// click into its field, and Save as… keeps what the table doesn't show. Needs the built page and a Chrome (set CHROME).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

test("a tag with a comma is one tag; a click into a field changes nothing; Save as… keeps comments and maps", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mlc-props-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_props", name: "lab" }),
    file = path.join(hub, "rig.md"),
    rest = '# the big one\nrig:\n  volume: 4\nabout: "one\\ntwo"\n---\n# Rig\n';
  fs.writeFileSync(file, `---\nid: n_1\ntags: [pump]\n${rest}`);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    await page.goto(`${url}?open=rig.md`);
    const table = page.locator("dl.props"),
      tags = table.locator("dd", { has: page.locator(".tg.add") });
    await table.getByRole("textbox", { name: "about" }).click();
    await tags.locator(".tg.add").click();
    await page.getByRole("dialog").getByRole("textbox").fill("rig, big");
    await page.getByRole("dialog").getByRole("button", { name: "Add" }).click();
    await waitForFile(file, `---\nid: n_1\ntags: [pump, "rig, big"]\n${rest}`);
    // read again from the file
    await page.reload();
    await tags.locator(".tg.add").waitFor();
    assert.deepEqual(await tags.locator(".tg:not(.add)").allInnerTexts(), ["#pump", "#rig, big"]);
    await tags.getByRole("button", { name: "Remove pump" }).click();
    await waitForFile(file, `---\nid: n_1\ntags: ["rig, big"]\n${rest}`);

    await page.keyboard.press("ControlOrMeta+Shift+s");
    await page.getByRole("dialog").getByRole("textbox", { name: "File name" }).fill("copy");
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
    await waitForFile(path.join(hub, "copy.md"), `---\ntags: ["rig, big"]\n${rest}`);
  } finally {
    await close();
  }
});
