// A window that closes or switches the hub closes it for every window of it (malachite#541): it hears what the others
// hold unsaved and asks "Save changes?" with those names, saves or drops them as answered, and keeps the hub open
// where one can't be saved. A window that doesn't answer is not waited for, and the question says so. The failing write
// is a real one: a folder of a hub of the test's own made read-only. Needs the build (dist/) and a Chrome; not as root
// (a read-only folder stops nothing), not on Windows.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const cannot =
  skip || (process.platform === "win32" || process.getuid?.() === 0 ? "a read-only folder can't be made here" : false);

async function rig() {
  const tmp = tempDir("mlc-closehub-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_furuta", name: "Furuta Lab" }),
    other = makeHub(path.join(tmp, "other"), { id: "h_other", name: "Other hub" });
  fs.writeFileSync(path.join(hub, "index.md"), "# Home\n");
  for (const n of ["one", "two"]) {
    fs.mkdirSync(path.join(hub, n));
    fs.writeFileSync(path.join(hub, n, `${n}.md`), `# ${n}\n\nText of ${n}.\n`);
  }
  fs.writeFileSync(path.join(other, "index.md"), "# Other\n");
  const app = await startApp(hub, { tmp });
  /** The server taken to a hub by no window's asking; both are then on the list of recent ones. */
  const enter = (dir: string) =>
    fetch(`${app.url}api/workspace`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: dir }),
    }).then((r) => assert.equal(r.status, 200));
  await enter(other);
  await enter(hub);
  const open = async () => {
    const page = await (await app.browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await page.goto(app.url);
    await page.getByRole("treeitem", { name: /^index\.md/ }).waitFor();
    return page;
  };
  const file = (n: string) => path.join(hub, n, `${n}.md`);
  const readOnly = (n: string, on: boolean) => fs.chmodSync(path.join(hub, n), on ? 0o555 : 0o755);
  return {
    enter,
    open,
    other,
    file,
    readOnly,
    read: (n: string) => fs.readFileSync(file(n), "utf8"),
    async close() {
      for (const n of ["one", "two"]) readOnly(n, false);
      await app.close();
    },
  };
}

const doc = (page: Page) => page.locator(".livecol .pm-doc").first();
async function show(page: Page, n: string) {
  const file = page.getByRole("treeitem", { name: new RegExp(`^${n}\\.md`) });
  if (!(await file.isVisible())) await page.getByRole("treeitem", { name: new RegExp(`^${n}( |$)`) }).click();
  await file.dblclick();
  await doc(page).getByText(`Text of ${n}.`).waitFor();
}
/** Types `words` at the end of <n>/<n>.md, whose folder can't be written: the save fails, and the page holds them. */
async function unsavable(r: Awaited<ReturnType<typeof rig>>, page: Page, n: string, words: string) {
  await show(page, n);
  r.readOnly(n, true);
  await doc(page).getByText(`Text of ${n}.`).click();
  await page.keyboard.press("End");
  await page.keyboard.type(words);
  await page
    .locator(".toast", { hasText: `${n}.md` })
    .filter({ hasText: /permission|EACCES/i })
    .first()
    .waitFor();
}
const menu = async (page: Page, item: RegExp) => {
  await page.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: item }).click();
};
const question = (page: Page) => page.getByRole("dialog", { name: /^Save changes/ });
const start = (page: Page) => page.getByRole("button", { name: /^Open folder/ });
const SILENT = /Another window of this hub didn't answer/;
/** The page's script does nothing for `ms`, as a window that hangs: it hears nothing and answers nothing. */
const hang = (page: Page, ms: number) =>
  page.evaluate((for_) => {
    setTimeout(() => {
      const end = Date.now() + for_;
      while (Date.now() < end);
    });
  }, ms);

test("Close hub in a second window asks about the first one's unsaved note; Save refuses while it can't be written", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, file, read, readOnly, close } = r;
  try {
    const a = await open(),
      b = await open();
    await unsavable(r, a, "one", " Kept words.");
    await b.getByRole("treeitem", { name: /^index\.md/ }).dblclick();
    await doc(b).getByText("Home").waitFor();

    await menu(b, /^Close hub/);
    await b.getByRole("dialog", { name: "Save changes to one.md?" }).waitFor({ timeout: 8000 });
    assert.equal(await question(b).getByText(SILENT).count(), 0);
    // the question is about the other window's note: this one's head doesn't say its own isn't saved
    await b.locator(".crumb .row-end > span").getByText("saved", { exact: true }).waitFor({ timeout: 3000 });
    await question(b).getByRole("button", { name: /^Save/ }).click();
    await b
      .locator(".toast", { hasText: "one.md" })
      .filter({ hasText: /another window/ })
      .waitFor();
    await b.waitForTimeout(500);
    assert.equal(await start(b).count(), 0, "the hub stays open");
    await b.getByRole("treeitem", { name: /^index\.md/ }).waitFor();
    await doc(a).getByText("Text of one. Kept words.").waitFor({ timeout: 3000 });
    assert.doesNotMatch(read("one"), /Kept words/);

    // Cancel: nothing happens
    await menu(b, /^Close hub/);
    await question(b)
      .getByRole("button", { name: /^Cancel/ })
      .click();
    await b.waitForTimeout(500);
    assert.equal(await start(b).count(), 0);

    // it can be written: Save writes the other window's note, then the hub closes
    readOnly("one", false);
    await menu(b, /^Close hub/);
    await question(b).getByRole("button", { name: /^Save/ }).click();
    await start(b).waitFor();
    await waitForFile(file("one"), (t) => t.includes("Kept words."));
    await start(a).waitFor();
  } finally {
    await close();
  }
});

test("both windows hold one: the question names both, and Don't save drops both", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, read, close } = r;
  try {
    const a = await open(),
      b = await open();
    await unsavable(r, a, "one", " First words.");
    await unsavable(r, b, "two", " Second words.");

    await menu(b, /^Close hub/);
    await b.getByRole("dialog", { name: "Save changes to two.md and 1 more?" }).waitFor({ timeout: 8000 });
    await question(b)
      .getByRole("button", { name: /^Don.t save/ })
      .click();
    await start(b).waitFor();
    // the other one goes on to the Start page too: it holds nothing to wait with
    await start(a).waitFor();
    assert.doesNotMatch(read("one"), /First words/);
    assert.doesNotMatch(read("two"), /Second words/);
  } finally {
    await close();
  }
});

test("switching the hub and opening another folder ask too", { skip: cannot, timeout: 90_000 }, async () => {
  const r = await rig(),
    { open, other, close } = r;
  try {
    const a = await open(),
      b = await open();
    await unsavable(r, a, "one", " Kept words.");
    // another hub, as a page in a browser goes to one: File, Open recent
    await menu(b, /^Open recent/);
    await b.getByRole("menuitem", { name: "other", exact: true }).click();
    await b.getByRole("dialog", { name: "Save changes to one.md?" }).waitFor({ timeout: 8000 });
    await question(b)
      .getByRole("button", { name: /^Cancel/ })
      .click();
    await b.waitForTimeout(500);
    await b.getByRole("treeitem", { name: /^one( |$)/ }).waitFor();

    // Open folder…, its path typed
    await menu(b, /^Open folder/);
    const typed = b.getByRole("dialog").getByRole("textbox");
    await typed.fill(other);
    await typed.press("Enter");
    await b.getByRole("dialog", { name: "Save changes to one.md?" }).waitFor({ timeout: 8000 });
    await question(b)
      .getByRole("button", { name: /^Cancel/ })
      .click();
    await doc(a).getByText("Text of one. Kept words.").waitFor({ timeout: 3000 });
  } finally {
    await close();
  }
});

test("a window that hangs holds nobody up for long, and the question says it didn't answer", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, close } = r;
  try {
    const a = await open(),
      b = await open();
    await hang(a, 12_000);
    await b.waitForTimeout(100);
    const from = Date.now();
    await menu(b, /^Close hub/);
    // nothing to name, so nothing to save: it says who didn't answer, and asks whether to go on
    const q = b.getByRole("dialog", { name: "Close the hub?" });
    await q.getByText(SILENT).waitFor({ timeout: 8000 });
    assert.ok(Date.now() - from < 8000);
    await q.getByRole("button", { name: /^Cancel/ }).click();
    await b.waitForTimeout(500);
    assert.equal(await start(b).count(), 0);

    await menu(b, /^Close hub/);
    await q.getByRole("button", { name: "Close hub" }).click({ timeout: 8000 });
    await start(b).waitFor();
  } finally {
    await close();
  }
});

test("a window that hangs beside an unsaved note: the names, and that one didn't answer", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, read, close } = r;
  try {
    const a = await open(),
      b = await open();
    await unsavable(r, b, "two", " Second words.");
    await hang(a, 12_000);
    await b.waitForTimeout(100);
    await menu(b, /^Close hub/);
    const q = b.getByRole("dialog", { name: "Save changes to two.md?" });
    await q.getByText(SILENT).waitFor({ timeout: 8000 });
    await q.getByRole("button", { name: /^Don.t save/ }).click();
    await start(b).waitFor();
    assert.doesNotMatch(read("two"), /Second words/);
  } finally {
    await close();
  }
});

test("a window with nothing left unsaved, or one that waits for another hub, is not asked about", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { enter, open, other, file, close } = r;
  try {
    const a = await open(),
      b = await open();
    await show(a, "one");
    await doc(a).getByText("Text of one.").click();
    await a.keyboard.press("End");
    await a.keyboard.type(" Saved words.");
    await waitForFile(file("one"), (t) => t.includes("Saved words."));
    await unsavable(r, a, "two", " Kept words.");

    // the server is taken to another hub by no window's asking: the first window waits for its own with the note
    await enter(other);
    await a.getByRole("dialog", { name: "Another hub is open" }).waitFor();
    await b.getByRole("treeitem", { name: /^index\.md/ }).waitFor();
    await b.waitForTimeout(800);
    const from = Date.now();
    await menu(b, /^Close hub/);
    await start(b).waitFor();
    assert.ok(Date.now() - from < 2500, "not asked, nor waited for");
    await a.getByRole("dialog", { name: "Another hub is open" }).waitFor();
  } finally {
    await close();
  }
});

test("a window that was closed is not asked about, nor waited for", { skip: cannot, timeout: 90_000 }, async () => {
  const r = await rig(),
    { open, close } = r;
  try {
    const a = await open(),
      b = await open();
    await unsavable(r, a, "one", " Kept words.");
    await a.close();
    await b.waitForTimeout(500);
    const from = Date.now();
    await menu(b, /^Close hub/);
    await start(b).waitFor();
    assert.ok(Date.now() - from < 2500);
    assert.equal(await question(b).count(), 0);
  } finally {
    await close();
  }
});
