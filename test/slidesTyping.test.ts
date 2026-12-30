// No typed word is lost by going to the slides: the note's editor goes with the switch, and what was typed in it has
// still to reach the file, also when another program writes the file in that moment. Needs the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const NOTE = "# Talk\n\nalpha line\n\nbeta line\n\n---\n\n## Second\n\ngamma line\n";

async function rig(at = "?open=Talk.md") {
  const tmp = tempDir("mlc-slides-typing-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_slidestyping", name: "Slides" }),
    file = path.join(hub, "Talk.md");
  fs.writeFileSync(file, NOTE);
  const app = await startApp(hub, { tmp });
  const page = await (await app.browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${app.url}${at}`);
  return {
    page,
    file,
    errors,
    read: () => fs.readFileSync(file, "utf8"),
    /** Another program writes the file: `from` is `to` in it now. */
    elsewhere: (from: string, to: string) => fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(from, to)),
    close: app.close,
  };
}

const doc = (page: Page) => page.locator(".note .edit.blocks .pm-doc");
const key = (page: Page) => page.locator(".crumb").getByRole("button", { name: "Slides", exact: true });
const slides = (page: Page) => page.locator(".slides");
const question = (page: Page) => page.getByRole("dialog", { name: "Talk.md changed on disk" });
async function typeAt(page: Page, line: string, words: string) {
  await doc(page).getByText(line).click();
  await page.keyboard.press(END);
  await page.keyboard.type(words);
}
const BOTH = (t: string) => t.includes("alpha line typed") && t.includes("gamma line, pulled");

// The save goes 700 ms after the last key: what is done at once here is done before it.
for (const order of ["the switch, then the other program's write", "the other program's write, then the switch"])
  test(`words typed just before the slides stay: ${order}`, { skip, timeout: 90_000 }, async () => {
    const t = await rig();
    try {
      const { page } = t;
      await typeAt(page, "alpha line", " typed");
      if (order.startsWith("the switch")) {
        await key(page).click();
        t.elsewhere("gamma line", "gamma line, pulled");
      } else {
        t.elsewhere("gamma line", "gamma line, pulled");
        await key(page).click();
      }
      await waitForFile(t.file, BOTH);
      await slides(page).getByText("alpha line typed").waitFor();
      await slides(page).getByText("gamma line, pulled").waitFor();
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  });

test("words typed just before the slides stay: back to the note at once, and on in it", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  try {
    const { page } = t;
    await typeAt(page, "alpha line", " typed");
    await key(page).click();
    await slides(page).getByText("alpha line typed").waitFor();
    t.elsewhere("gamma line", "gamma line, pulled");
    await key(page).click();
    await waitForFile(t.file, BOTH);
    await doc(page).getByText("gamma line, pulled").waitFor();
    await typeAt(page, "beta line", " more");
    await waitForFile(t.file, (s) => BOTH(s) && s.includes("beta line more"));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("words typed just before the slides, in a line written elsewhere at once: the question, as in the note", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  try {
    const { page } = t;
    await typeAt(page, "alpha line", " typed");
    await key(page).click();
    t.elsewhere("alpha line", "alpha line, pulled");
    await question(page).waitFor();
    assert.ok(t.read().includes("alpha line, pulled"), "nothing written over it before the answer");
    await question(page).getByRole("button", { name: "Keep mine" }).click();
    await waitForFile(t.file, (s) => s.includes("alpha line typed\n"));
    await slides(page).getByText("alpha line typed").waitFor();
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("words typed in Edit source just before the slides stay", { skip, timeout: 90_000 }, async () => {
  const t = await rig("?open=Talk.md&mode=edit");
  try {
    const { page } = t;
    await page.locator(".note .cm-content").getByText("alpha line").click();
    await page.keyboard.press(END);
    await page.keyboard.type(" typed");
    await key(page).click();
    t.elsewhere("gamma line", "gamma line, pulled");
    await waitForFile(t.file, BOTH);
    await slides(page).getByText("alpha line typed").waitFor();
    await slides(page).getByText("gamma line, pulled").waitFor();
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

// The page reads a note again after saving it. Until that has come, the words it has just saved are the note's all the
// same: an editor made meanwhile (back from the slides, or from Edit source) starts on them, else its next save would
// take them out of the file.
for (const from of ["the slides", "Edit source"])
  test(`back from ${from} before the saved note is read again: the typed words are there, and stay`, {
    skip,
    timeout: 90_000,
  }, async () => {
    const t = await rig();
    try {
      const { page } = t;
      const command = async (name: string) => {
        await page.keyboard.press("ControlOrMeta+k");
        await page.keyboard.type(name);
        await page.keyboard.press("Enter");
      };
      await doc(page).getByText("alpha line").waitFor();
      let release = () => {};
      const held = new Promise<void>((ok) => (release = ok));
      // (the save goes to the same address)
      await page.route(/\/api\/note\?/, async (route) => {
        if (route.request().method() === "GET") await held;
        await route.continue();
      });
      await typeAt(page, "alpha line", " typed");
      if (from === "the slides") await key(page).click();
      else await command("Edit source");
      await waitForFile(t.file, (s) => s.includes("alpha line typed"));
      await page.waitForTimeout(300); // the save's answer has come
      if (from === "the slides") {
        await slides(page).getByText("alpha line typed").waitFor();
        await key(page).click();
      } else await command("Back to the note");
      await doc(page).getByText("alpha line typed").waitFor();
      await typeAt(page, "beta line", " more");
      release();
      await waitForFile(t.file, (s) => s.includes("alpha line typed") && s.includes("beta line more"));
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  });
