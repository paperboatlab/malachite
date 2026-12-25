// What is typed and pressed in a note does what it says, end to end in a browser: Turn into on several blocks, ]] and
// Esc in the link list, the keyboard in a new drawing, a callout and a language typed by hand, and the two keys an
// editor and the window share (Ctrl Shift Enter, Ctrl /). Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { CTRL, END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const MOD = CTRL === "⌘" ? "Meta" : "Control";
async function setup(share = false) {
  const tmp = tempDir("mlc-editorkeys-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_editorkeys", name: "Furuta Lab" });
  const app = await startApp(hub, {
    tmp,
    ...(share && {
      share: { at: [{ ip: "127.0.0.2", name: "hub.test" }], cells: false },
      args: ["--host-resolver-rules=MAP hub.test 127.0.0.2"],
    }),
  });
  const errors: string[] = [],
    file = (name: string) => path.join(hub, name);
  /** `name` with `text` in it, open in a window of its own. */
  const open = async (name: string, text: string) => {
    fs.writeFileSync(file(name), text);
    const page = await (await app.browser.newContext({ viewport: { width: 1200, height: 860 } })).newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${app.url}?open=${name}`);
    await page
      .locator(name.endsWith(".md") ? ".pm-doc > *" : ".cm-line")
      .first()
      .waitFor();
    return page;
  };
  return { ...app, hub, errors, file, open };
}
/** The caret at the end of the line that reads `words`. */
async function at(page: Page, words: string) {
  await page.locator(".pm-doc p").getByText(words, { exact: true }).click();
  await page.keyboard.press(END);
}
const type = (page: Page, text: string) => page.keyboard.type(text, { delay: 15 });
const list = (page: Page) => page.getByPlaceholder("Link to a note or a section…");

test("Turn into changes every chosen block, in one step", { skip, timeout: 60_000 }, async () => {
  const t = await setup();
  try {
    const was = "# Blocks\n\none\n\ntwo\n\nthree\n\nfour\n",
      page = await t.open("a.md", was);
    await at(page, "one");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Shift+ArrowDown");
    const turn = async (kind: string) => {
      await page.locator(".pm-handle").click();
      await page.getByRole("menuitem", { name: "Turn into" }).hover();
      await page.locator(".pm-bmenu .menu").last().getByText(kind, { exact: true }).click();
    };
    await turn("Bulleted list");
    await waitForFile(t.file("a.md"), "# Blocks\n\n- one\n- two\n- three\n\nfour\n");
    assert.equal(await page.locator(".pm-bsel").count(), 1, "the list is still chosen");
    await turn("Heading 2");
    await waitForFile(t.file("a.md"), "# Blocks\n\n## one\n\n## two\n\n## three\n\nfour\n");
    assert.equal(await page.locator(".pm-bsel").count(), 3, "and so are the headings it becomes");
    await page.keyboard.press(`${MOD}+z`);
    await page.keyboard.press(`${MOD}+z`);
    await waitForFile(t.file("a.md"), was);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("]] ends a link in the list, and Esc leaves the words as typed", { skip, timeout: 60_000 }, async () => {
  const t = await setup();
  try {
    fs.writeFileSync(t.file("Target.md"), "# Target\n");
    const page = await t.open("a.md", "# Links\n\nsee\n");
    await at(page, "see");
    await type(page, " [[");
    await list(page).waitFor();
    await type(page, "Target]]");
    await list(page).waitFor({ state: "detached" });
    await type(page, " and [[");
    await list(page).waitFor();
    await type(page, "Not yet|a word]]");
    await type(page, ", [[");
    await list(page).waitFor();
    await type(page, "Tar");
    await page.keyboard.press("Escape");
    await list(page).waitFor({ state: "detached" });
    await type(page, "ragona.");
    await waitForFile(t.file("a.md"), "# Links\n\nsee [[Target]] and [[Not yet|a word]], [[Tarragona.\n");
    assert.equal(await page.locator(".pm-doc .cm-lp-wiki").count(), 2);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a callout typed by hand is one at once", { skip, timeout: 60_000 }, async () => {
  const t = await setup();
  try {
    const page = await t.open("a.md", "start\n"),
      callout = page.locator(".pm-doc blockquote.pm-callout");
    await at(page, "start");
    await page.keyboard.press("Enter");
    await type(page, "> [!tip]");
    await callout.waitFor();
    await type(page, " Warm water");
    await waitForFile(t.file("a.md"), "start\n\n> [!tip] Warm water\n");
    assert.equal(await callout.getAttribute("data-callout"), "tip");
    // in a paragraph the same signs are text
    await at(page, "start");
    await page.keyboard.press("Enter");
    await type(page, "[!tip] no");
    await waitForFile(t.file("a.md"), "start\n\n[!tip] no\n\n> [!tip] Warm water\n");
    assert.equal(await callout.count(), 1);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a language typed right behind the three backticks is the block's", { skip, timeout: 60_000 }, async () => {
  const t = await setup();
  try {
    const page = await t.open("a.md", "start\n"),
      fenced = async (words: string) => {
        await at(page, "start");
        await page.keyboard.press("Enter");
        await type(page, `\`\`\`${words}`);
        await page.keyboard.press("Enter");
      };
    await fenced("toctree");
    await type(page, "[[a]]");
    await waitForFile(t.file("a.md"), "start\n\n```toctree\n[[a]]\n```\n");
    // the first line alone: the same word further down is code
    await fenced("python");
    await type(page, "x");
    await page.keyboard.press("Enter");
    await type(page, "julia");
    await page.keyboard.press("Enter");
    await type(page, "y");
    const python = "```python\nx\njulia\ny\n```\n\n```toctree\n[[a]]\n```\n";
    await waitForFile(t.file("a.md"), `start\n\n${python}`);
    // a word that is no language is code
    await fenced("gain");
    await type(page, "2");
    await waitForFile(t.file("a.md"), `start\n\n\`\`\`\ngain\n2\n\`\`\`\n\n${python}`);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a new diagram has the keyboard, and has it back after a shape's text", { skip, timeout: 60_000 }, async () => {
  const t = await setup();
  try {
    const page = await t.open("a.md", "# Figure\n\nstart\n"),
      surface = page.locator(".dg-surf"),
      drawn = () => surface.evaluate((el) => el === document.activeElement);
    await at(page, "start");
    await page.keyboard.press("Enter");
    await type(page, "/diagram");
    await page.keyboard.press("Enter");
    await surface.waitFor();
    await page.waitForFunction(() => document.activeElement?.classList.contains("dg-surf"));
    await page.keyboard.press("r");
    assert.equal(await surface.locator('.dg-tools [aria-pressed="true"]').innerText(), "Box");
    const box = (await surface.locator(".react-flow__pane").boundingBox())!;
    await page.mouse.click(box.x + 200, box.y + 60);
    await surface.locator("textarea").waitFor();
    await type(page, "Pump");
    await page.keyboard.press(`${MOD}+Enter`);
    await surface.locator("textarea").waitFor({ state: "detached" });
    assert.ok(await drawn(), "after the shape's text the keys are the drawing's");
    assert.equal(fs.readFileSync(t.file("a.md"), "utf8"), "# Figure\n\nstart\n", "nothing was typed into the note");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Ctrl Shift Enter runs the cells once, wherever the keyboard is", { skip, timeout: 90_000 }, async () => {
  const t = await setup();
  try {
    const text = "# Cells\n\nWords.\n\n```python\n1\n```\n",
      page = await t.open("a.md", text);
    let asked = 0;
    await page.route("**/api/run-all", (r) => {
      asked++;
      return r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"no session"}' });
    });
    const once = async (where: string) => {
      await page.waitForTimeout(200);
      asked = 0;
      await page.keyboard.press(`${MOD}+Shift+Enter`);
      for (let i = 0; !asked && i < 50; i++) await page.waitForTimeout(100);
      await page.waitForTimeout(400);
      assert.equal(asked, 1, where);
    };
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await once("nothing has the keyboard, as after the search");
    await at(page, "Words.");
    await once("in the note");
    for (const keymap of ["standard", "vim", "helix"]) {
      await page.evaluate(
        (value) =>
          fetch("/api/settings", {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ "editor.keymap": value }),
          }),
        keymap,
      );
      await page.goto(`${t.url}?open=a.md&mode=source`);
      await page.locator(".cm-line", { hasText: "Words." }).click();
      await once(`in the source, ${keymap}`);
      assert.equal(fs.readFileSync(t.file("a.md"), "utf8"), text, "and writes nothing");
    }
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});
