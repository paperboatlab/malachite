// A window that closes or switches the hub closes it for every window of it (malachite#541): it hears what the others
// hold unsaved and asks "Save changes?" with those names, saves or drops them as answered, and keeps the hub open
// where one can't be saved. What is typed after the question is asked about too. A window that doesn't answer is not
// waited for, and the question says so. The failing write is a real one: a folder of a hub of the test's own made
// read-only. Needs the build (dist/) and a Chrome; not as root (a read-only folder stops nothing), not on Windows.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { makeHub, PAPERBOAT_WINDOW, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const cannot =
  skip || (process.platform === "win32" || process.getuid?.() === 0 ? "a read-only folder can't be made here" : false);

async function rig() {
  const tmp = tempDir("mlc-closehub-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_furuta", name: "Furuta Lab" }),
    other = makeHub(path.join(tmp, "other"), { id: "h_other", name: "Other hub" });
  fs.writeFileSync(path.join(hub, "index.md"), "# Home\n");
  for (const n of ["one", "two", "three"]) {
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
  /** A window of the hub; `before` runs on its page before the page is loaded. */
  const open = async (before?: (page: Page) => Promise<unknown>) => {
    const page = await (await app.browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await before?.(page);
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
      for (const n of ["one", "two", "three"]) readOnly(n, false);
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
const asks = (page: Page, names: string) => page.getByRole("dialog", { name: `Save changes to ${names}?` });
const press = (page: Page, key: RegExp) => question(page).getByRole("button", { name: key }).click();
const DONT = /^Don.t save/;
const start = (page: Page) => page.getByRole("button", { name: /^Open folder/ });
const SILENT = /Another window of this hub didn't answer/;
/** Holds the requests of `page` that `which` picks from now on: `came` settles with the first, `go` lets them all on. */
async function held(page: Page, pathname: string, method: string) {
  let go!: () => void, first!: () => void;
  const gate = new Promise<void>((r) => (go = r)),
    came = new Promise<void>((r) => (first = r));
  await page.route(
    (url) => url.pathname === pathname,
    async (route) => {
      if (route.request().method() !== method) return route.fallback();
      first();
      await gate;
      await route.continue();
    },
  );
  return { came, go };
}
/** Types `words` at the end of the shown note's text. */
async function more(page: Page, n: string, words: string) {
  await doc(page).getByText(`Text of ${n}.`).click();
  await page.keyboard.press("End");
  await page.keyboard.type(words);
}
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
    const refused = b.locator(".toast", { hasText: "one.md isn't saved" });
    await refused.waitFor();
    assert.match(
      await refused.innerText(),
      /It is open in another window of this hub and couldn't be saved: permission is denied\. The hub stays open\./,
    );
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

test("Close hub pressed before the window's event stream is open closes the hub once it is", {
  skip,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, close } = r;
  try {
    const other = await open();
    let go!: () => void;
    const gate = new Promise<void>((r) => (go = r));
    const page = await open((p) =>
      p.routeWebSocket(
        (url) => url.pathname === "/events",
        async (ws) => {
          await gate;
          ws.connectToServer();
        },
      ),
    );
    const answered = other.waitForResponse((res) => res.url().endsWith("/api/windows/answer"));
    await menu(page, /^Close hub/);
    await answered; // the round is over now, and the page that asked has had no stream to hear it on
    go();
    await start(page).waitFor({ timeout: 8000 });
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
    await hang(a, 30_000);
    await b.waitForTimeout(100);
    const from = Date.now();
    await menu(b, /^Close hub/);
    // nothing to name, so nothing to save: it says who didn't answer, and asks whether to go on
    const q = b.getByRole("dialog", { name: "Leave the hub?" });
    await q.getByText(SILENT).waitFor({ timeout: 8000 });
    assert.ok(Date.now() - from < 8000);
    await q.getByRole("button", { name: /^Cancel/ }).click();
    await b.waitForTimeout(500);
    assert.equal(await start(b).count(), 0);

    // a switch is asked about in the same words
    await menu(b, /^Open recent/);
    await b.getByRole("menuitem", { name: "other", exact: true }).click();
    await q.getByText(SILENT).waitFor({ timeout: 8000 });
    await q.getByRole("button", { name: /^Cancel/ }).click();

    await menu(b, /^Close hub/);
    await q.getByRole("button", { name: "Leave" }).click({ timeout: 8000 });
    await start(b).waitFor({ timeout: 8000 });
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
    // the second window has nothing to keep, so it is loaded again on the other hub (which has an index.md too). What
    // the windows hold is said on the asking one's event stream, so it closes the hub once its new page's is open
    const streamed = b
      .waitForEvent("websocket", (s) => new URL(s.url()).pathname === "/events")
      .then((s) => s.waitForEvent("framereceived"));
    await enter(other);
    await a.getByRole("dialog", { name: /aren't saved$/ }).waitFor();
    await streamed;
    await b.waitForFunction(() => document.title === "Other hub · Malachite");
    const from = Date.now();
    await menu(b, /^Close hub/);
    await start(b).waitFor();
    assert.ok(Date.now() - from < 2500, "not asked, nor waited for");
    await a.getByRole("dialog", { name: /aren't saved$/ }).waitFor();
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

test("what the autosave writes while another window answers leaves nothing to ask: the hub closes", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, file, read, close } = r;
  try {
    const a = await open(),
      b = await open();
    await show(b, "one");
    await hang(a, 2000);
    await more(b, "one", " First words.");
    await menu(b, /^Close hub/);
    await start(b).waitFor({ timeout: 8000 });
    assert.equal(await question(b).count(), 0);
    await waitForFile(file("one"), (t) => t.includes("First words."));
    assert.match(read("one"), /First words/);
  } finally {
    await close();
  }
});

test("a save still on its way when the question is drawn: the hub closes once it is done", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, file, close } = r;
  try {
    const page = await open();
    await show(page, "one");
    const save = await held(page, "/api/note", "PUT");
    await more(page, "one", " First words.");
    await save.came;
    await menu(page, /^Close hub/);
    await asks(page, "one.md").waitFor({ timeout: 8000 });
    save.go();
    await start(page).waitFor({ timeout: 8000 });
    await waitForFile(file("one"), (t) => t.includes("First words."));
  } finally {
    await close();
  }
});

test("five tabs of one browser are all heard, though their event streams leave one connection", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, close } = r;
  try {
    const first = await open(),
      tabs = [first];
    for (let i = 1; i < 5; i++) {
      const page = await first.context().newPage();
      await page.goto(first.url());
      await page.getByRole("treeitem", { name: /^index\.md/ }).waitFor();
      tabs.push(page);
    }
    const last = tabs.at(-1)!;
    await unsavable(r, first, "one", " Kept words.");
    const from = Date.now();
    await menu(last, /^Close hub/);
    await asks(last, "one.md").waitFor({ timeout: 8000 });
    assert.ok(Date.now() - from < 2500, "nobody is waited for");
    assert.equal(await question(last).getByText(SILENT).count(), 0);
    await press(last, DONT);
    for (const page of tabs) await start(page).waitFor({ timeout: 8000 });
  } finally {
    await close();
  }
});

test("what is typed while the question stands, or in a window opened meanwhile, brings the question again", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, file, read, readOnly, close } = r;
  try {
    const a = await open(),
      b = await open();
    await unsavable(r, a, "one", " First words.");
    await unsavable(r, b, "two", " Second words.");
    await menu(b, /^Close hub/);
    await asks(b, "two.md and 1 more").waitFor({ timeout: 8000 });

    const c = await open();
    await unsavable(r, c, "three", " Third words.");
    await press(b, DONT);
    await asks(b, "two.md and 2 more").waitFor({ timeout: 8000 });
    assert.equal(await start(b).count(), 0, "nothing has gone");

    // Cancel: each window still holds its own, this one's too, and saves it once it can
    await press(b, /^Cancel/);
    await doc(a).getByText("Text of one. First words.").waitFor({ timeout: 3000 });
    await doc(c).getByText("Text of three. Third words.").waitFor({ timeout: 3000 });
    readOnly("two", false);
    await doc(b).getByText("Second words.").click();
    await b.keyboard.press("ControlOrMeta+s");
    await waitForFile(file("two"), (t) => t.includes("Second words."));
    assert.doesNotMatch(read("one"), /First words/);
  } finally {
    await close();
  }
});

test("Don't save writes and drops nothing before the hub goes, this window's own text too", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, read, readOnly, close } = r;
  try {
    const a = await open(),
      b = await open();
    await unsavable(r, a, "one", " First words.");
    await unsavable(r, b, "two", " Second words.");
    await menu(b, /^Close hub/);
    await asks(b, "two.md and 1 more").waitFor({ timeout: 8000 });
    // it could be written now, and the other window takes a while to say again what it holds
    readOnly("two", false);
    const answer = await held(a, "/api/windows/answer", "POST");
    await press(b, DONT);
    await answer.came;
    await b.waitForTimeout(1500);
    assert.doesNotMatch(read("two"), /Second words/, "the autosave waits for the hub to go, or to stay");
    await doc(b).getByText("Text of two. Second words.").waitFor({ timeout: 1000 });
    answer.go();
    await start(b).waitFor({ timeout: 8000 });
    await start(a).waitFor({ timeout: 8000 });
    assert.doesNotMatch(read("one"), /First words/);
    assert.doesNotMatch(read("two"), /Second words/);
  } finally {
    await close();
  }
});

test("Don't save drops the text that was named: words typed after it are asked about, or stay", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, read, close } = r;
  try {
    const a = await open(),
      b = await open();
    await unsavable(r, a, "one", " First words.");
    await menu(b, /^Open recent/);
    await b.getByRole("menuitem", { name: "other", exact: true }).click();
    await asks(b, "one.md").waitFor({ timeout: 8000 });

    // typed after the question: it is asked again
    await more(a, "one", " Later.");
    await press(b, DONT);
    await b.waitForTimeout(1000);
    await asks(b, "one.md").waitFor({ timeout: 8000 });
    await doc(a).getByText("Text of one. First words. Later.").waitFor({ timeout: 3000 });

    // typed after the window said what it holds, before the hub went: it stays, unsaved
    const answer = await held(a, "/api/windows/answer", "POST");
    await press(b, DONT);
    await answer.came;
    await more(a, "one", " Last.");
    answer.go();
    await b.getByRole("dialog", { name: /^Save changes/ }).waitFor({ state: "detached" });
    await a.getByRole("dialog", { name: /aren't saved$/ }).waitFor({ timeout: 8000 });
    await doc(a).getByText("Text of one. First words. Later. Last.").waitFor({ timeout: 3000 });
    assert.doesNotMatch(read("one"), /First words/);
  } finally {
    await close();
  }
});

/** The hub the server has open, by name; null on the Start page. */
const openHub = (page: Page) =>
  page.evaluate(async () => ((await (await fetch("/api/workspace")).json()).workspace?.name ?? null) as string | null);

for (const [answer, key] of [
  ["Save", /^Save/],
  ["Don't save", DONT],
] as const)
  test(`a switch left waiting doesn't run once another window closed the hub with ${answer}`, {
    skip: cannot,
    timeout: 90_000,
  }, async () => {
    const r = await rig(),
      { open, readOnly, close } = r;
    try {
      const a = await open();
      await unsavable(r, a, "one", " First words.");
      await menu(a, /^Open recent/);
      await a.getByRole("menuitem", { name: "other", exact: true }).click();
      await asks(a, "one.md").waitFor({ timeout: 8000 });

      // nobody answers it: another window closes the hub
      const b = await open();
      readOnly("one", false);
      await menu(b, /^Close hub/);
      await asks(b, "one.md").waitFor({ timeout: 8000 });
      await press(b, key);
      await start(b).waitFor({ timeout: 8000 });
      await start(a).waitFor({ timeout: 8000 });
      await b.waitForTimeout(1500);
      assert.equal(await openHub(b), null, "the hub stays closed");
    } finally {
      await close();
    }
  });

test("a switch of the Launcher left waiting doesn't run once another window saved the note", {
  skip: cannot,
  timeout: 90_000,
}, async () => {
  const r = await rig(),
    { open, file, readOnly, close } = r;
  try {
    const a = await open();
    let taken = 0;
    await a.exposeFunction("toLauncher", () => taken++);
    // a Paperboat window, whose Launcher asks the page before it takes the window to another hub
    await a.addInitScript(
      `${PAPERBOAT_WINDOW} window.paperboatWindow.onLeave = (ask) => { window.leave = () => ask(() => window.toLauncher()); return () => {}; };`,
    );
    await a.reload();
    await a.getByRole("treeitem", { name: /^index\.md/ }).waitFor();
    await unsavable(r, a, "one", " First words.");
    await a.evaluate(() => (window as unknown as { leave: () => void }).leave());
    await asks(a, "one.md").waitFor({ timeout: 8000 });

    const b = await open();
    readOnly("one", false);
    await menu(b, /^Close hub/);
    await asks(b, "one.md").waitFor({ timeout: 8000 });
    await press(b, /^Save/);
    await start(b).waitFor({ timeout: 8000 });
    await waitForFile(file("one"), (t) => t.includes("First words."));
    await b.waitForTimeout(1500);
    assert.equal(taken, 0, "the Launcher doesn't take the window");
  } finally {
    await close();
  }
});
