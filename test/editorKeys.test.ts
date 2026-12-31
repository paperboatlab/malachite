// What is typed and pressed in a note does what it says, end to end in a browser: Turn into on several blocks, ]] and
// Esc in the link list, the keyboard in a new drawing, a callout and a language typed by hand, and the two keys an
// editor and the window share (Ctrl Shift Enter, Ctrl /). Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { readCode, spoken } from "../server/shareCode.ts";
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
/** A slow computer from here on: whatever waits for a timer, or for React's own turn to draw (it takes it by a
 *  MessagePort), comes late, behind the keys that follow. */
const slow = (page: Page) =>
  page.evaluate(() => {
    const soon = window.setTimeout.bind(window),
      post = MessagePort.prototype.postMessage;
    window.setTimeout = ((run: TimerHandler, ms = 0, ...args: unknown[]) =>
      soon(run, ms + 500, ...args)) as typeof window.setTimeout;
    MessagePort.prototype.postMessage = function (this: MessagePort, ...args: [unknown]) {
      soon(() => post.apply(this, args), 500);
    };
  });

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

test("what is typed right behind Esc in the link list goes in after the words", {
  skip,
  timeout: 60_000,
}, async () => {
  const t = await setup();
  try {
    const page = await t.open("a.md", "# Links\n\nsee\n");
    await at(page, "see");
    await type(page, " [[");
    await list(page).waitFor();
    await type(page, "Tar");
    await slow(page);
    await page.keyboard.press("Escape");
    await type(page, "r");
    await page.locator(".pm-doc p", { hasText: "[[Tar" }).waitFor();
    await type(page, "agona.");
    await waitForFile(t.file("a.md"), "# Links\n\nsee [[Tarragona.\n");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("what is typed without a pause behind /, [[ and $ goes into what they open", {
  skip,
  timeout: 60_000,
}, async () => {
  const t = await setup();
  try {
    fs.writeFileSync(t.file("Target.md"), "# Target\n");
    const page = await t.open("a.md", "# Menus\n\nsee\n");
    await at(page, "see");
    await slow(page);
    // no pause between the keys
    await page.keyboard.type(" [[Target]] and $x^2");
    const latex = page.getByRole("textbox", { name: "LaTeX" });
    await latex.waitFor();
    assert.equal(await latex.inputValue(), "x^2");
    await page.keyboard.press("Enter");
    await latex.waitFor({ state: "detached" });
    await page.keyboard.press("Enter");
    await page.keyboard.type("/diagram");
    const filter = page.getByPlaceholder("Type to filter blocks");
    await filter.waitFor();
    assert.equal(await filter.inputValue(), "diagram");
    await page.keyboard.press("Escape");
    await filter.waitFor({ state: "detached" });
    await waitForFile(t.file("a.md"), "# Menus\n\nsee [[Target]] and $x^2$\n\n/\n");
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
    // in a sentence the same signs are text (calloutList.test.ts has a line's start)
    await at(page, "start");
    await page.keyboard.press("Enter");
    await type(page, "no [!tip]");
    await waitForFile(t.file("a.md"), "start\n\nno [!tip]\n\n> [!tip] Warm water\n");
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
    await fenced("algorithm");
    await type(page, "Fit");
    await waitForFile(t.file("a.md"), "start\n\n```algorithm\nFit\n```\n\n```toctree\n[[a]]\n```\n");
    // the first line alone: the same word further down is code
    await fenced("python");
    await type(page, "x");
    await page.keyboard.press("Enter");
    await type(page, "julia");
    await page.keyboard.press("Enter");
    await type(page, "y");
    const python = "```python\nx\njulia\ny\n```\n\n```algorithm\nFit\n```\n\n```toctree\n[[a]]\n```\n";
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

test("Ctrl / comments a line where code is written, and lists the shortcuts elsewhere", {
  skip,
  timeout: 60_000,
}, async () => {
  const t = await setup();
  try {
    const page = await t.open("fit.py", "a = 1\nb = 2\n"),
      settings = page.getByRole("dialog", { name: "Settings" });
    await page.locator(".cm-line").first().click();
    await page.keyboard.press(`${MOD}+/`);
    await page.locator(".cm-line").first().getByText("# a = 1").waitFor();
    await page.waitForTimeout(400);
    assert.equal(await settings.count(), 0);
    await page.keyboard.press(`${MOD}+/`);
    await page.locator(".cm-line").first().getByText("a = 1", { exact: true }).waitFor();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press(`${MOD}+/`);
    await settings.waitFor();
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("another person's window keeps its caret while someone draws, turns blocks and types a callout", {
  skip: skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it"),
  timeout: 60_000,
}, async () => {
  const t = await setup(true);
  try {
    const own = await t.open("a.md", "# Shared\n\none\n\ntwo\n\nlast\n"),
      url = t.share!.urls()[0],
      ada = await (await t.browser.newContext()).newPage();
    ada.on("pageerror", (e) => t.errors.push(String(e)));
    await ada.goto(url);
    await ada.getByLabel("Your name").fill("Ada");
    await ada.getByLabel("Code").fill(spoken(readCode(t.hub)!));
    await ada.getByRole("button", { name: "Open the hub" }).click();
    await ada.locator("header.bar").waitFor();
    await ada.goto(`${url}?open=a.md`);
    await at(ada, "last");
    await at(own, "one");
    await own.keyboard.press("Escape");
    await own.keyboard.press("Shift+ArrowDown");
    await own.locator(".pm-handle").click();
    await own.getByRole("menuitem", { name: "Turn into" }).hover();
    await own.locator(".pm-bmenu .menu").last().getByText("To-do", { exact: true }).click();
    await ada.locator(".pm-doc input.pm-check").nth(1).waitFor();
    await type(ada, " words");
    await at(own, "two");
    await own.keyboard.press("Enter");
    await own.keyboard.press("Enter");
    await type(own, "> [!tip] Hot");
    await ada.locator(".pm-doc .pm-callout").waitFor();
    await own.keyboard.press("Enter");
    await own.keyboard.press("Enter");
    await type(own, "/diagram");
    await own.keyboard.press("Enter");
    await own.locator(".dg-surf").waitFor();
    await ada.waitForTimeout(600);
    await type(ada, " more");
    await ada.locator(".pm-doc p").getByText("last words more", { exact: true }).waitFor();
    await waitForFile(t.file("a.md"), "# Shared\n\n- [ ] one\n- [ ] two\n\n> [!tip] Hot\n\nlast words more\n");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});
