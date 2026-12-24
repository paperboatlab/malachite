// What is typed right after New note's Enter is kept until the new note is ready, however late it comes (malachite#272):
// the kit's holdKeys let go after 3 s, and what was typed was lost. Here the note's creation, or its reading, takes 4.5 s.
// Text from an input method too, which comes as a composition and not as keys (#537).
// Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp, tempDir } from "./browser.ts";

const write = (root: string, files: Record<string, string>) => {
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), text);
  }
};
async function waitFor(f: () => boolean, ms = 8000) {
  const end = Date.now() + ms;
  while (!f()) {
    if (Date.now() > end) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 50));
  }
}

for (const [slow, keyed] of [
  ["create", true],
  ["create", false],
  ["note", true],
  ["note", false],
] as const)
  test(`New note: what is typed after Enter is kept when the ${slow === "create" ? "note is made" : "new note is read"} 4.5 s late (#272), ${keyed ? "an input method's key first" : "words composed with no key"}`, {
    skip,
    timeout: 120_000,
  }, async () => {
    const dir = tempDir("mlc-nnload-"),
      hub = path.join(dir, "hub"),
      bin = path.join(dir, "paperboat");
    write(hub, {
      ".paperboat/hub.toml": 'id = "h_nnload"\nname = "nnload"\nschema = 3\n',
      "motor.md": "# Motor notes\n\nThe rack.\n",
    });
    fs.writeFileSync(bin, "#!/bin/sh\necho '[]'\n", { mode: 0o755 });
    const { browser, url, close } = await startApp(hub, { tmp: dir, bin });
    try {
      const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
      const page = await ctx.newPage();
      let late = false;
      await page.route("**/api/note*", async (route) => {
        const q = route.request();
        const mine = slow === "create" ? q.method() === "POST" : q.method() === "GET" && q.url().includes("fast.md");
        if (mine) {
          late = true;
          await new Promise((r) => setTimeout(r, 4500));
        }
        await route.continue();
      });
      await page.goto(url);
      await page.getByRole("treeitem", { name: /^motor\.md/ }).click();
      await page.locator(".pm-doc p", { hasText: "The rack." }).click();
      await page.locator(".pm-doc.ProseMirror-focused").waitFor({ timeout: 5000 });
      await page.keyboard.press("ControlOrMeta+n");
      await page.getByRole("dialog", { name: "New file" }).waitFor();
      await page.keyboard.type("Fast");
      const input = await ctx.newCDPSession(page);
      const compose = (text: string) =>
        input.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
      if (keyed) {
        await page.keyboard.press("Enter");
        await page.keyboard.type(" typed-at-once");
        for (const text of ["に", "にほ", "日本"]) {
          // its key comes first and says only that an input method has it
          await input.send("Input.dispatchKeyEvent", {
            type: "rawKeyDown",
            key: "Process",
            windowsVirtualKeyCode: 229,
          });
          await compose(text);
        }
      } else {
        // the words are there before the page is done with Enter
        await page.evaluate(() =>
          addEventListener(
            "keydown",
            () => {
              for (const end = Date.now() + 200; Date.now() < end; );
            },
            { capture: true, once: true },
          ),
        );
        const enter = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 };
        await Promise.all([
          input.send("Input.dispatchKeyEvent", { type: "keyDown", text: "\r", ...enter }),
          ...["に", "にほ", "日本"].map(compose),
        ]);
      }
      await input.send("Input.insertText", { text: "日本語" });
      await page.keyboard.type(" after");
      const fast = path.join(hub, "fast.md"),
        title = keyed ? /^# Fast typed-at-once日本語 after$/m : /^# Fast日本語 after$/m;
      await waitFor(() => fs.existsSync(fast) && title.test(fs.readFileSync(fast, "utf8")), 20_000).catch(() =>
        assert.fail(
          `the new note: ${fs.existsSync(fast) ? JSON.stringify(fs.readFileSync(fast, "utf8")) : "not made"}`,
        ),
      );
      assert.ok(late, "the request was made late");
      await new Promise((r) => setTimeout(r, 1500));
      assert.equal(fs.readFileSync(path.join(hub, "motor.md"), "utf8"), "# Motor notes\n\nThe rack.\n");
    } finally {
      await close();
    }
  });
