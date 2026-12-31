// While the next note loads nothing of the one you left stands under its name, and Save as waits for the note that is
// named: its text, its properties and Seal… were the other one's until the answer came. The answer here is held back.
// Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp, tempDir, waitForFile } from "./browser.ts";

const OWN = "Alpha's own words.";

test("the note you left goes while the next one loads, and Save as writes the one that is named", {
  skip,
  timeout: 120_000,
}, async () => {
  const dir = tempDir("mlc-nextload-"),
    hub = path.join(dir, "hub");
  const files = {
    ".paperboat/hub.toml": 'id = "h_nextload"\nname = "nextload"\nschema = 3\n',
    "alpha.md": `---\nstatus: draft\n---\n# Alpha\n\n${OWN}\n`,
    "beta.md": "# Beta\n\nBeta's words.\n",
  };
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(hub, f)), { recursive: true });
    fs.writeFileSync(path.join(hub, f), text);
  }
  const { browser, url, close } = await startApp(hub, { tmp: dir });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
    let answer = () => {};
    const held = new Promise<void>((r) => {
      answer = r;
    });
    await page.route(/\/api\/note\?path=beta\.md/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(url);
    const note = page.getByRole("region", { name: "Note", exact: true }),
      seal = note.getByRole("button", { name: "Seal…" });
    await page.getByRole("treeitem", { name: /^alpha\.md/ }).click();
    await note.getByText(OWN).waitFor();
    await seal.waitFor();

    await page.getByRole("treeitem", { name: /^beta\.md/ }).click();
    await note.locator(".crumb b", { hasText: "beta.md" }).waitFor();
    assert.equal(await note.getByText(OWN).count(), 0, "the left note's text is not under the new name");
    assert.equal(await note.locator(".pm-doc").count(), 0, "nothing to select, copy or print");
    assert.equal(await seal.count(), 0, "no Seal… of the left note");

    await page.keyboard.press("ControlOrMeta+Shift+S");
    const dialog = page.getByRole("dialog", { name: "Save the note as" });
    await dialog.getByRole("textbox", { name: "File name" }).fill("copy");
    await dialog.getByRole("button", { name: "Save" }).click();
    await dialog.waitFor({ state: "detached" });
    const copy = path.join(hub, "copy.md");
    await new Promise((r) => setTimeout(r, 500));
    assert.ok(
      !fs.existsSync(copy),
      `nothing is written before the named note has come: ${fs.existsSync(copy) && fs.readFileSync(copy, "utf8")}`,
    );

    answer();
    await waitForFile(copy, "# Beta\n\nBeta's words.\n");
    await note.locator(".crumb b", { hasText: "copy.md" }).waitFor();
    await note.getByText("Beta's words.").waitFor();
    for (const [f, text] of Object.entries(files)) assert.equal(fs.readFileSync(path.join(hub, f), "utf8"), text, f);
  } finally {
    await close();
  }
});
