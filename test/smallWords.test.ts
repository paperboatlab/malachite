// Small things a person meets in the window, end to end in a browser: the status menu, the name in Rename…, the caret
// of a new file, one of something, Shift Enter, a timeline's end. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

async function setup(files: Record<string, string>) {
  const tmp = tempDir("mlc-small-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_small", name: "Furuta Lab" }),
    file = (name: string) => path.join(hub, name);
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(file(name)), { recursive: true });
    fs.writeFileSync(file(name), text);
  }
  const app = await startApp(hub, { tmp }),
    errors: string[] = [];
  const open = async (query: string) => {
    const page = await (await app.browser.newContext({ viewport: { width: 1300, height: 860 } })).newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${app.url}?${query}`);
    await page.locator("header.bar").waitFor();
    return page;
  };
  return { ...app, errors, file, open };
}

test("a new hub's status menu has open, in progress and done; Add property starts with open", {
  skip,
  timeout: 60_000,
}, async () => {
  const t = await setup({ "a.md": "# Bench day\n\nWords.\n" });
  try {
    const page = await t.open("open=a.md");
    await page.getByRole("button", { name: "Add property" }).click();
    await page.getByRole("menuitem", { name: "status", exact: true }).click();
    await waitForFile(t.file("a.md"), (s) => /^status: open$/m.test(s));
    await page.locator(".props .st.pick").click();
    const menu = page.getByRole("menu", { name: "Set status" });
    assert.deepEqual(
      (await menu.locator('[role^="menuitem"]').allInnerTexts()).map((s) => s.trim()),
      ["open", "in progress", "done", "Other…"],
    );
    await menu.getByText("done", { exact: true }).click();
    await waitForFile(t.file("a.md"), (s) => /^status: done$/m.test(s));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});
