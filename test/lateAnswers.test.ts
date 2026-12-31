// A late answer never replaces newer counts or rows (malachite#566): the whole index arriving after a file's change,
// a note's links arriving after another note is open, and links from before a refresh. Nor is an older text left to
// come back: a file returned to before the one asked for meanwhile has come shows the disk's text, not the one it showed
// before, which the next edit saved over another program's writing. Needs the built page (npm run build) and a Chrome
// (set CHROME).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Browser } from "playwright-core";
import { makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

/** A page on which the answer to `window.hold` (a path and query, `first` at its load) waits for `release`, and which
 *  says in data-files that a file event has come. */
async function holding(browser: Browser, first: string) {
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  await page.addInitScript((first) => {
    const w = window as { hold?: string };
    w.hold = first || undefined;
    const request = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const reply = await request(...args),
        at = new URL(String(args[0]), location.href);
      if (w.hold !== at.pathname + at.search) return reply;
      w.hold = undefined;
      document.body.dataset.held = "yes";
      await new Promise<void>((done) => window.addEventListener("release", () => done(), { once: true }));
      return reply;
    };
    window.WebSocket = class extends WebSocket {
      constructor(at: string | URL, protocols?: string | string[]) {
        super(at, protocols);
        if (!new URL(at, location.href).pathname.endsWith("/events")) return; // the event streams only
        this.addEventListener("message", (e) => {
          if (String(e.data).includes('"type":"files"')) document.documentElement.dataset.files = "yes";
        });
      }
    };
  }, first);
  return {
    page,
    hold: (path: string) =>
      page.evaluate((path) => {
        document.body.dataset.held = "";
        (window as { hold?: string }).hold = path;
      }, path),
    held: () => page.waitForFunction(() => document.body.dataset.held === "yes"),
    // released, and two frames on: what the answer would draw is drawn
    release: () =>
      page.evaluate(async () => {
        window.dispatchEvent(new Event("release"));
        await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
      }),
    open: (name: RegExp) => page.getByRole("treeitem", { name }).first().click(),
  };
}

test("a late index answer keeps a newer file change, and another note's late links stay out", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mlc-late-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_late", name: "lab" });
  const write = (file: string, text: string) => fs.writeFileSync(path.join(hub, file), text);
  write("a.md", "# A\n\n[[b]]\n");
  write("b.md", "# B\n");
  write("c.md", "# C\n");
  write("d.md", "# D\n\n[[c]] [[c]]\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const { page, hold, held, release, open } = await holding(browser, "/api/index");
    const rail = (name: string) => page.getByRole("button", { name, exact: true }).first().click();

    // the index as it was is on its way; meanwhile c links to a three times
    await page.goto(url);
    await held();
    write("c.md", "# C\n\n[[a]] [[a]] [[a]]\n");
    await page.waitForFunction(() => document.documentElement.dataset.files === "yes");
    await release();
    await rail("Graph");
    const graph = page.getByRole("img", { name: /^Hub graph: 4 notes/ });
    await graph.waitFor();
    assert.equal(await graph.getAttribute("aria-label"), "Hub graph: 4 notes, 3 links", "the older index is not newer");

    // c's links are on their way when a opens; they arrive after a's
    await rail("Notes");
    await hold("/api/links?path=c.md");
    await open(/c\.md/);
    await held();
    await open(/a\.md/);
    const rows = page.locator(".bl small");
    await page.waitForFunction(() => document.querySelector(".bl small")?.textContent === "3");
    await release();
    assert.deepEqual(await rows.allInnerTexts(), ["3"], "a keeps its own row, not c's d with 2");
    assert.equal(await rows.getAttribute("aria-label"), "3 links");
  } finally {
    await close();
  }
});

test("after a refresh the open note's Backlinks are asked again, and links from before it stay out", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mlc-refresh-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_refresh", name: "lab" });
  const write = (file: string, text: string) => fs.writeFileSync(path.join(hub, file), text);
  write("a.md", "# A\n");
  write("b.md", "# B\n\n[[a]] [[a]]\n");
  write("c.md", "# C\n\n[[a]]\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const { page, hold, held, release, open } = await holding(browser, "");
    await page.goto(url);
    await open(/a\.md/);
    const rows = page.locator(".bl small");
    await page.waitForFunction(() => document.querySelectorAll(".bl small").length === 2);

    // b's third link: the links with it are on their way when the hub starts to leave b out, which refreshes the page
    await hold("/api/links?path=a.md");
    write("b.md", "# B\n\n[[a]] [[a]] [[a]]\n");
    await held();
    await page.evaluate(() =>
      fetch("/api/hub/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "ignore", value: "b.md" }),
      }),
    );
    await page.waitForFunction(() => document.querySelectorAll(".bl small").length === 1);
    await release();
    assert.deepEqual(await rows.allInnerTexts(), ["1"], "c's row alone: b is left out now");
  } finally {
    await close();
  }
});

test("back on a file before the one asked for has come, the disk's text shows and typing keeps it", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mlc-back-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_back", name: "lab" });
  const write = (file: string, text: string) => fs.writeFileSync(path.join(hub, file), text);
  const texts: Record<string, string> = { "a.md": "# A\n\nold words\n", "b.txt": "old words\n" };
  for (const [file, text] of Object.entries({ ...texts, "c.txt": "c\n", "m.md": "# M\n" })) write(file, text);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    // the file shown, and the one asked for after it, whose answer is late: a text or a note, each after either
    for (const [shown, late] of [
      ["b.txt", "c.txt"],
      ["b.txt", "m.md"],
      ["a.md", "m.md"],
    ]) {
      write(shown, texts[shown]);
      const { page, hold, held, release, open } = await holding(browser, "");
      await page.goto(url);
      const note = shown.endsWith(".md");
      const view = page.locator(note ? ".pm-doc" : ".fedit .cm-content");
      const shows = (words: string) => view.filter({ hasText: words }).waitFor({ timeout: 8000 });
      const row = (file: string) => open(new RegExp(`^${file.replace(/\.md$/, "").replace(".", "\\.")}\\b`));
      await row(shown);
      await shows("old words");
      await hold(`/api/${late.endsWith(".md") ? "note" : "raw"}?path=${late}`);
      await row(late);
      await held();
      // another program writes the file not shown (a note's stays on screen until the other one comes)
      const theirs = texts[shown].replace("old words", "words of another program");
      write(shown, theirs);
      await page.waitForFunction(() => document.documentElement.dataset.files === "yes");
      await row(shown);
      await shows("words of another program");
      await release();
      await view.click();
      await page.keyboard.press("ControlOrMeta+End");
      await page.keyboard.type(" typed");
      // a note's typing goes at the end of its last line, a text file's after it
      await waitForFile(path.join(hub, shown), note ? `${theirs.trimEnd()} typed\n` : `${theirs} typed`);
      await page.context().close();
    }
  } finally {
    await close();
  }
});
