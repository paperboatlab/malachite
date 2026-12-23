// One rule for where a `[[link]]` goes (malachite#614), the one of Backlinks and the reader: the page's Graph, the
// local graph, a link in a note and Note › Create all missing find the same file. The browser test needs the built
// page (npm run build) and a Chrome or Chromium: set CHROME.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { Hub } from "../server/hub.ts";
import { Index } from "../server/noteIndex.ts";
import { linkResolver, walkOrder } from "../shared/reader/paths.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

/** Malachite#614's hub: a path by its end (`sub/x`), one from the note's folder (`../home`), a name two files have, and
 *  two as near as each other (`x/dup.md` and `x/y/dup.md` from `x/q/`): the index takes the one its walk lists first. */
const FILES: Record<string, string> = {
  "home.md": "# Home\n\n[[sub/x]]\n",
  "a/note.md": "# Note\n\n[[../home]] and [[pump]]\n",
  "a/sub/x.md": "# X\n",
  "a/pump.md": "# Pump A\n",
  "z/pump.md": "# Pump Z\n",
  "x/q/n.md": "# N\n\n[[dup]]\n",
  "x/dup.md": "# Dup near\n",
  "x/y/dup.md": "# Dup deep\n",
};

function write(hub: string) {
  for (const [rel, text] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(hub, rel)), { recursive: true });
    fs.writeFileSync(path.join(hub, rel), text);
  }
}

test("the page's files, in the walk's order, answer every link as the index does", () => {
  const hub = makeHub(path.join(tempDir("mlc-linkrule-ix-"), "hub"), { id: "h_linkrule_ix", name: "lab" });
  write(hub);
  const index = new Index(new Hub(hub));
  index.build();
  // the page is sent the list sorted by path; the order two files as near are taken in is the walk's
  const paths = index
    .list()
    .map((i) => i.path)
    .sort(walkOrder);
  assert.deepEqual(paths, [...index.items.keys()], "the walk's order");
  const resolve = linkResolver(paths);
  for (const [link, from] of [
    ["sub/x", "home.md"],
    ["../home", "a/note.md"],
    ["pump", "a/note.md"],
    ["pump", "home.md"],
    ["dup", "x/q/n.md"],
  ])
    assert.equal(resolve(link, from), index.resolve(link, from), `[[${link}]] in ${from}`);
});

test("in the page: the Graph, a link in a note and Create all missing find the file Backlinks does", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("mlc-linkrule-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_linkrule", name: "lab" });
  write(hub);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
    await page.goto(url);
    const graph = async (p: Page, name: "Hub graph" | "Local graph") => {
      const canvas = p.getByRole("img", { name: new RegExp(`^${name}:`) });
      await canvas.waitFor();
      return canvas.getAttribute("aria-label");
    };
    await page.getByRole("button", { name: "Graph", exact: true }).first().click();
    assert.equal(await graph(page, "Hub graph"), "Hub graph: 8 notes, 4 links");

    const open = async (folder: string, file: string) => {
      await page.getByRole("button", { name: "Files", exact: true }).first().click();
      const dir = page.getByRole("treeitem", { name: folder, exact: true });
      if ((await dir.getAttribute("aria-expanded")) !== "true") await dir.click();
      await page.getByRole("treeitem", { name: new RegExp(`^${file}`) }).click();
    };
    const createMissing = async () => {
      await page.getByRole("menubar").getByRole("menuitem", { name: "Note", exact: true }).click();
      const off = await page.getByRole("menuitem", { name: /^Create all missing/ }).getAttribute("aria-disabled");
      await page.keyboard.press("Escape");
      return off;
    };

    // `[[pump]]` in a/note.md is a/pump.md, the nearest: the other pump has no line
    await open("z", "pump.md");
    await page.locator(".pm-doc h1", { hasText: "Pump Z" }).waitFor();
    assert.equal(await graph(page, "Local graph"), "Local graph: 1 note, 0 links");

    // two as near: the line goes to the one Backlinks counts
    await open("x", "dup.md");
    await page.locator(".pm-doc h1", { hasText: "Dup near" }).waitFor();
    assert.equal(await graph(page, "Local graph"), "Local graph: 1 note, 0 links");

    // a link in a note: written, and it opens what Backlinks counts; nothing to create
    await page.getByRole("treeitem", { name: /^home\.md/ }).click();
    const link = (text: string) => page.locator(".pm-doc .cm-lp-wiki", { hasText: text });
    const sub = link("sub/x");
    await sub.waitFor();
    assert.equal(await sub.getAttribute("title"), null, "not offered as a note to create");
    assert.equal(await createMissing(), "true", "[[sub/x]] is a/sub/x.md");

    await open("a", "note.md");
    await page.locator(".pm-doc h1", { hasText: "Note" }).waitFor();
    assert.equal(await createMissing(), "true", "[[../home]] is home.md");
    assert.equal(await graph(page, "Local graph"), "Local graph: 3 notes, 2 links");
    await link("pump").click();
    await page.locator(".pm-doc h1", { hasText: "Pump A" }).waitFor();
  } finally {
    await close();
  }
});
