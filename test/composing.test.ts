// A word being written with an input method (Japanese, Chinese, Korean): the Enter and Escape that take it or give it
// up do nothing else in Find, in a drawing's text and in Find a template, and do what they say once it is written. A
// real composition in Chromium. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { toSvg } from "../shared/diagram.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

/** An input method at this page: `write` shows the word being written, `its` is a key it takes itself (the page is told
 *  of it with key code 229). */
async function inputMethod(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return {
    write: (text: string) =>
      cdp.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length }),
    written: (text: string) => cdp.send("Input.insertText", { text }),
    async its(key: string) {
      for (const type of ["rawKeyDown", "keyUp"] as const)
        await cdp.send("Input.dispatchKeyEvent", { type, key, code: key, windowsVirtualKeyCode: 229 });
      await page.waitForTimeout(200);
    },
  };
}

test("the keys of a word being written are the input method's: Find, and a drawing's text", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-composing-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_composing", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "tank.md"), "# Tank\n\nA tank, a tank.\n");
  fs.writeFileSync(
    path.join(hub, "flow.diagram.svg"),
    toSvg({ shapes: [{ id: "n1", kind: "box", x: 0, y: 0, w: 120, h: 44, text: "Fill" }], arrows: [] }),
  );
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    await page.goto(`${url}?open=tank.md`);
    await page.locator(".pm-doc h1").waitFor();
    const { write, written, its } = await inputMethod(page);

    await page.locator(".pm-doc p").click();
    await page.keyboard.press("ControlOrMeta+f");
    const bar = page.getByRole("search", { name: "Find in the note" }),
      count = bar.locator(".pm-find-count");
    await bar.waitFor();
    await page.keyboard.type("ta");
    await write("n");
    await its("Enter");
    await its("Escape");
    assert.equal(await count.innerText(), "3", "no match gone to, the bar still there");
    await written("nk");
    await page.keyboard.press("Enter");
    await count.getByText("1 of 3").waitFor();
    await page.keyboard.press("Escape");
    await bar.waitFor({ state: "detached" });

    await page.goto(`${url}?open=flow.diagram.svg`);
    await page.locator(".react-flow__node").dblclick();
    const text = page.locator(".react-flow__node textarea");
    await text.waitFor();
    await write("みず");
    await its("Escape");
    assert.equal(await text.count(), 1, "the shape's text is still being written");
    await written("水");
    await page.keyboard.press("Escape");
    await text.waitFor({ state: "detached" });
  } finally {
    await close();
  }
});

test("Find a template: the Enter that takes a word stays in the field", { skip, timeout: 60_000 }, async () => {
  const tmp = tempDir("malachite-composing-"),
    home = path.join(tmp, "home");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_composing", name: "Furuta Lab" });
  fs.mkdirSync(path.join(home, "templates", "labnotes"), { recursive: true });
  fs.writeFileSync(path.join(home, "templates", "labnotes", "run.md"), "# すいいの記録\n");
  const { browser, url, close } = await startApp(hub, { tmp, home });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    await page.goto(url);
    await page.getByRole("button", { name: "New note: more" }).click();
    await page
      .getByRole("menu", { name: "New note" })
      .getByRole("menuitem", { name: /From a template…/ })
      .click();
    const picker = page.getByRole("dialog", { name: "New note from a template" }),
      find = picker.getByRole("searchbox", { name: "Find a template" });
    await find.waitFor();
    const { write, written, its } = await inputMethod(page);

    await write("すいい"); // the list already has its template
    await picker.getByText("すいいの記録").first().waitFor();
    await its("Enter");
    assert.equal(await picker.count(), 1, "the picker stays: the word is being written");
    await written("すいい");
    await page.keyboard.press("Enter");
    await picker.waitFor({ state: "detached" });
  } finally {
    await close();
  }
});
