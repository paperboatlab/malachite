// A switch of hubs: the window shows and saves only the files of the hub that is open. A page is on one hub: when the
// server has another (or none) it is loaded again, or, with something not saved, waits for its own (client/
// connection.ts), and what a page asks names its hub, so no other hub answers (server/main.ts). Two made-up hubs with
// files of the same name. The browser tests need the build (dist/) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page, Route } from "playwright-core";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { HUB_HEADER, hubTag } from "../shared/hubTag.ts";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

type Name = "alpha" | "beta";
const other = (n: Name): Name => (n === "alpha" ? "beta" : "alpha");
const SAME = "A line both hubs have.\n";
const readme = (n: Name) => `# ${n}\n\nThe readme of ${n}.\n`;

/** Two hubs with a README.md, a same.md (the same text in both) and a note of their own that links to both. */
function hubs(tmp: string) {
  const dir = {
    alpha: makeHub(path.join(tmp, "alpha"), { id: "h_alpha", name: "alpha" }),
    beta: makeHub(path.join(tmp, "beta"), { id: "h_beta", name: "beta" }),
  };
  for (const n of ["alpha", "beta"] as const) {
    fs.writeFileSync(path.join(dir[n], "README.md"), readme(n));
    fs.writeFileSync(path.join(dir[n], "same.md"), SAME);
    fs.writeFileSync(path.join(dir[n], `to-${n}.md`), "See [[README]] and [[same]].\n");
  }
  return dir;
}

/** The app with beta open, both hubs known to it, and alpha last left in this browser on `left`: the same path as the
 *  one then open in beta. */
async function rig(o: { share?: boolean; left?: string } = {}) {
  const tmp = tempDir("mlc-switch-"),
    dir = hubs(tmp);
  const app = await startApp(dir.beta, {
    tmp,
    ...(o.share && { share: { at: [{ ip: "127.0.0.2", name: "hub.test" }], cells: false } }),
  });
  const open = (n: Name) =>
    fetch(`${app.url}api/workspace`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: dir[n] }),
    }).then((r) => assert.equal(r.status, 200));
  const context = await app.browser.newContext({ viewport: { width: 1400, height: 900 } });
  const errors: string[] = [];
  await open("alpha");
  const before = await context.newPage(),
    left = o.left ?? "README.md";
  await before.goto(`${app.url}?open=${left}`);
  await doc(before)
    .getByText(left === "README.md" ? "The readme of alpha." : "A line both hubs have.")
    .waitFor();
  await before.close();
  await open("beta");
  return {
    ...app,
    errors,
    open,
    dir,
    file: (n: Name, f = "README.md") => path.join(dir[n], f),
    read: (n: Name, f = "README.md") => fs.readFileSync(path.join(dir[n], f), "utf8"),
    async window(at = "?open=README.md") {
      const page = await context.newPage();
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.goto(app.url + at);
      return page;
    },
  };
}

const doc = (page: Page) => page.locator(".livecol .pm-doc").first();
const source = (page: Page) => page.locator(".cm-content").first();
const linked = (page: Page, note: string) => page.locator(".bl", { hasText: note });
const asked = (page: Page) => page.getByRole("dialog", { name: /^Save changes to/ });
const waiting = (page: Page) => page.getByRole("dialog", { name: "Your changes to same.md aren't saved" });

// a page in a browser goes to another hub through File (the hub's key opens the Launcher's window, or says the hub)
async function switchTo(page: Page, n: Name) {
  await page.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: "Open recent" }).click();
  await page.getByRole("menuitem", { name: n, exact: true }).click();
}
async function typeAfter(page: Page, line: string, words: string) {
  await doc(page).getByText(line).click();
  await page.keyboard.press(END);
  await page.keyboard.type(words);
}
/** The window is on hub `n`, its README shown, and nothing of the other's anywhere in it. */
async function shows(page: Page, n: Name) {
  await doc(page).getByText(`The readme of ${n}.`).waitFor();
  await linked(page, `to-${n}`).waitFor();
  assert.equal(await page.getByText(`The readme of ${other(n)}.`).count(), 0, "no text of the other hub");
  assert.equal(await linked(page, `to-${other(n)}`).count(), 0, "no link of the other hub");
  assert.equal(await page.locator(".editor-tab-dirty").count(), 0, "no unsaved mark");
}
/** A save held on its way until `go`; one the page gave up by then is gone. */
async function holdSaves(page: Page) {
  const held: Route[] = [];
  const is = (u: URL) => u.pathname === "/api/note";
  await page.route(is, (route) => (route.request().method() === "PUT" ? void held.push(route) : route.continue()));
  return {
    async one() {
      const end = Date.now() + 8000;
      while (!held.length && Date.now() < end) await page.waitForTimeout(50);
      assert.ok(held.length, "a save is on its way");
    },
    async go() {
      await page.unroute(is);
      for (const route of held.splice(0)) await route.continue().catch(() => {});
    },
  };
}

test("after a switch of hubs the window shows the open hub's file, and typing and Ctrl Z stay in it", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  try {
    const page = await t.window();
    await shows(page, "beta");
    await typeAfter(page, "The readme of beta.", " Typed in beta.");
    await waitForFile(t.file("beta"), (s) => s.includes("Typed in beta."));
    const beta = t.read("beta");

    await switchTo(page, "alpha");
    await shows(page, "alpha");
    await doc(page).getByText("The readme of alpha.").click();
    await page.keyboard.press("ControlOrMeta+z"); // nothing of beta's to take back
    await typeAfter(page, "The readme of alpha.", " Typed in alpha.");
    await waitForFile(t.file("alpha"), (s) => s.includes("The readme of alpha. Typed in alpha."));
    assert.doesNotMatch(t.read("alpha"), /beta/);
    assert.equal(t.read("beta"), beta);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Edit source: after a switch of hubs it holds the open hub's text and saves only there", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  try {
    const page = await t.window("?open=README.md&mode=edit");
    await source(page).getByText("The readme of beta.").click();
    await page.keyboard.press(END);
    await page.keyboard.type(" Typed in beta.");
    await waitForFile(t.file("beta"), (s) => s.includes("Typed in beta."));
    const beta = t.read("beta");

    await switchTo(page, "alpha");
    await shows(page, "alpha");
    await page.goto(`${t.url}?open=README.md&mode=edit`);
    await source(page).getByText("The readme of alpha.").click();
    await page.keyboard.press("ControlOrMeta+z");
    await page.keyboard.press(END);
    await page.keyboard.type(" Typed in alpha.");
    await waitForFile(t.file("alpha"), (s) => s.includes("Typed in alpha."));
    assert.doesNotMatch(t.read("alpha"), /beta/);
    assert.equal(t.read("beta"), beta);

    // and back, from Edit source
    await switchTo(page, "beta");
    await shows(page, "beta");
    assert.equal(t.read("beta"), beta);
  } finally {
    await t.close();
  }
});

for (const answer of ["Save", "Don't save"])
  test(`text not saved yet is asked about before a switch: ${answer}`, { skip, timeout: 90_000 }, async () => {
    const t = await rig();
    try {
      const page = await t.window();
      await shows(page, "beta");
      await typeAfter(page, "The readme of beta.", " Not yet saved.");
      await switchTo(page, "alpha"); // before the autosave
      await asked(page)
        .getByRole("button", { name: new RegExp(`^${answer}`) })
        .click();
      await shows(page, "alpha");
      await page.waitForTimeout(1200);
      assert.equal(t.read("alpha"), readme("alpha"));
      assert.equal(/Not yet saved/.test(t.read("beta")), answer === "Save");
    } finally {
      await t.close();
    }
  });

test("nothing is typed into the hub that is left while the switch is on its way", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  try {
    const page = await t.window();
    await shows(page, "beta");
    const held: Route[] = [];
    await page.route(
      (u) => u.pathname === "/api/workspace",
      (route) => (route.request().method() === "POST" ? void held.push(route) : route.continue()),
    );
    await switchTo(page, "alpha");
    await doc(page).evaluate((d) => (d as HTMLElement).focus());
    await page.keyboard.type("Too late.");
    assert.equal(await page.getByText("Too late.").count(), 0);
    assert.equal(held.length, 1);
    await held[0].continue();
    await shows(page, "alpha");
    assert.equal(t.read("beta"), readme("beta"));
    assert.equal(t.read("alpha"), readme("alpha"));
  } finally {
    await t.close();
  }
});

test("a save still on its way when the window switches is not written into the other hub", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig({ left: "same.md" });
  try {
    const page = await t.window("?open=same.md");
    await doc(page).getByText("A line both hubs have.").waitFor();
    const saves = await holdSaves(page);
    await typeAfter(page, "A line both hubs have.", " Typed in beta.");
    await saves.one();
    await switchTo(page, "alpha");
    await asked(page).getByRole("button", { name: "Don't save" }).click();
    await page.getByRole("treeitem", { name: /^to-alpha\.md/ }).waitFor();
    await saves.go();
    await page.waitForTimeout(1500);
    assert.equal(t.read("alpha", "same.md"), SAME);
    assert.equal(t.read("beta", "same.md"), SAME);
    assert.equal(await page.getByText("Typed in beta.").count(), 0);
  } finally {
    await t.close();
  }
});

test("two windows: the other shows the open hub too, and one with text not saved waits for its own hub", {
  skip,
  timeout: 120_000,
}, async () => {
  const t = await rig();
  try {
    const one = await t.window(),
      two = await t.window(),
      three = await t.window("?open=same.md");
    await shows(one, "beta");
    await shows(two, "beta");
    await doc(three).getByText("A line both hubs have.").waitFor();
    const saves = await holdSaves(three);
    await typeAfter(three, "A line both hubs have.", " Typed in the third.");
    await saves.one();

    // a window that switches hears of it, and asks (malachite#541)
    await switchTo(one, "alpha");
    await asked(one)
      .getByRole("button", { name: /^Cancel/ })
      .click();
    // the server taken there by no window's asking
    await t.open("alpha");
    await shows(one, "alpha");
    await shows(two, "alpha");
    await typeAfter(two, "The readme of alpha.", " Typed in the second.");
    await waitForFile(t.file("alpha"), (s) => s.includes("Typed in the second."));
    assert.equal(t.read("beta"), readme("beta"));

    // the third keeps its text, and writes it nowhere
    await waiting(three).waitFor();
    await waiting(three).getByText("Another Malachite window opened the hub alpha").waitFor();
    await saves.go();
    await three.waitForTimeout(2000);
    assert.equal(t.read("alpha", "same.md"), SAME);
    assert.equal(t.read("beta", "same.md"), SAME);

    // its hub open again: it goes on by itself, and saves there
    await switchTo(one, "beta");
    await waiting(three).waitFor({ state: "detached" });
    await waitForFile(t.file("beta", "same.md"), (s) => s.includes("Typed in the third."));
    assert.equal(t.read("alpha", "same.md"), SAME);
    await two.getByRole("treeitem", { name: /^to-beta\.md/ }).waitFor();
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a file of another hub, asked for by its path, opens in that hub", { skip, timeout: 90_000 }, async () => {
  const t = await rig();
  try {
    const page = await t.window();
    await shows(page, "beta");
    await page.keyboard.press("ControlOrMeta+Shift+o");
    const ask = page.getByRole("dialog");
    await ask.getByRole("textbox").fill(t.file("alpha", "to-alpha.md"));
    await ask.getByRole("textbox").press("Enter");
    await doc(page).getByText("See").waitFor();
    await page.getByRole("treeitem", { name: /^to-alpha\.md/ }).waitFor();
    assert.equal(await page.getByRole("treeitem", { name: /^to-beta\.md/ }).count(), 0);
    assert.equal(await page.getByText("The readme of beta.").count(), 0);
  } finally {
    await t.close();
  }
});

test("Close hub, then another opened from the Start page: only its files", { skip, timeout: 90_000 }, async () => {
  const t = await rig();
  try {
    const page = await t.window();
    await shows(page, "beta");
    await page.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
    await page.getByRole("menuitem", { name: /^Close hub/ }).click();
    await page.getByRole("button", { name: /^Open folder/ }).waitFor();
    assert.equal(await page.getByText("The readme of beta.").count(), 0);
    await t.open("alpha");
    await page.getByRole("treeitem", { name: /^README\.md/ }).dblclick();
    await shows(page, "alpha");
  } finally {
    await t.close();
  }
});

/** Beta open in two windows, then alpha by no window's asking: the second window keeps what was typed in beta's
 *  same.md and waits. */
async function waits(t: Awaited<ReturnType<typeof rig>>) {
  const one = await t.window(),
    two = await t.window("?open=same.md");
  await shows(one, "beta");
  await doc(two).getByText("A line both hubs have.").waitFor();
  const saves = await holdSaves(two);
  await typeAfter(two, "A line both hubs have.", " Typed in beta.");
  await saves.one();
  await t.open("alpha");
  await shows(one, "alpha");
  await waiting(two).waitFor();
  return { one, two, saves };
}

test("a window that waits goes back to its hub by its own key, the other hub's windows asked first", {
  skip,
  timeout: 120_000,
}, async () => {
  const t = await rig();
  try {
    const { one, two, saves } = await waits(t);
    await saves.go();
    // the window on the open hub holds words of its own by now
    const theirs = await holdSaves(one);
    await typeAfter(one, "The readme of alpha.", " Typed in alpha.");
    await theirs.one();
    const back = () => waiting(two).getByRole("button", { name: "Go back to beta" }).click();
    await back();
    await asked(two).waitFor();
    assert.equal(await waiting(two).count(), 0, "one question at a time");
    await asked(two)
      .getByRole("button", { name: /^Cancel/ })
      .click();
    await waiting(two).waitFor();
    assert.equal(t.read("beta", "same.md"), SAME);

    await back();
    await asked(two).getByRole("button", { name: "Save", exact: true }).click();
    await theirs.go();
    await waitForFile(t.file("beta", "same.md"), (s) => s.includes("Typed in beta."));
    await waitForFile(t.file("alpha"), (s) => s.includes("Typed in alpha."));
    await waiting(two).waitFor({ state: "detached" });
    // the other window follows, on whichever of the hub's notes was opened last
    await one.getByRole("treeitem", { name: /^to-beta\.md/ }).waitFor();
    assert.equal(await one.getByRole("dialog").count(), 0);
    assert.equal(t.read("alpha", "same.md"), SAME);
    assert.equal(t.read("beta"), readme("beta"));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Discard changes lets a waiting window go to the open hub, without its words and without another question", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  try {
    const { two, saves } = await waits(t);
    let questions = 0;
    two.on("dialog", (d) => {
      questions++;
      void d.accept();
    });
    await waiting(two).getByRole("button", { name: "Discard changes" }).click();
    await two.getByRole("treeitem", { name: /^to-alpha\.md/ }).waitFor();
    await saves.go();
    await two.waitForTimeout(1500);
    assert.equal(await two.getByText("Typed in beta.").count(), 0);
    assert.equal(questions, 0, "the browser asks nothing");
    assert.equal(t.read("alpha", "same.md"), SAME);
    assert.equal(t.read("beta", "same.md"), SAME);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a shared hub's own window switches the same way", {
  skip: skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it"),
  timeout: 90_000,
}, async () => {
  const t = await rig({ share: true });
  try {
    const page = await t.window();
    await shows(page, "beta");
    await typeAfter(page, "The readme of beta.", " Typed in beta.");
    await waitForFile(t.file("beta"), (s) => s.includes("Typed in beta."));
    const beta = t.read("beta");
    await switchTo(page, "alpha");
    await shows(page, "alpha");
    await typeAfter(page, "The readme of alpha.", " Typed in alpha.");
    await waitForFile(t.file("alpha"), (s) => s.includes("Typed in alpha."));
    assert.doesNotMatch(t.read("alpha"), /beta/);
    assert.equal(t.read("beta"), beta);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a request that names another hub than the open one is refused, and writes nothing", {
  skip: process.platform === "win32",
}, async () => {
  const tmp = tempDir("mlc-named-"),
    dir = hubs(tmp),
    home = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  const { server } = serve(dir.beta, 0, new Control(path.join(tmp, "none.sock"), false));
  try {
    await new Promise((r) => server.once("listening", r));
    const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const alpha = hubTag("h_alpha", dir.alpha),
      beta = hubTag("h_beta", dir.beta);
    const ask = async (method: string, route: string, hub: string | undefined, body?: object) => {
      const r = await fetch(url + route, {
        method,
        headers: { "content-type": "application/json", ...(hub && { [HUB_HEADER]: hub }) },
        ...(body && { body: JSON.stringify(body) }),
      });
      return [r.status, ((await r.json()) as { id?: string }).id] as const;
    };
    const no = [409, "malachite.msg.other-hub"] as const;
    assert.deepEqual(await ask("PUT", "/api/note?path=same.md", alpha, { text: "over\n" }), no);
    assert.deepEqual(await ask("POST", "/api/note", alpha, { dir: "", title: "Made" }), no);
    assert.deepEqual(await ask("GET", "/api/note?path=same.md", alpha), no);
    assert.deepEqual(await ask("POST", "/api/upload?path=rig.png", alpha, {}), no);
    assert.deepEqual(await ask("POST", "/api/recent", alpha, { path: "same.md" }), no);
    assert.equal(fs.readFileSync(path.join(dir.beta, "same.md"), "utf8"), SAME);
    for (const f of ["Made.md", "rig.png"]) assert.equal(fs.existsSync(path.join(dir.beta, f)), false, f);
    // its own hub, or none named (another program)
    assert.equal((await ask("PUT", "/api/note?path=same.md", beta, { text: "mine\n" }))[0], 200);
    assert.equal((await ask("PUT", "/api/note?path=same.md", undefined, { text: "theirs\n" }))[0], 200);
    assert.equal(fs.readFileSync(path.join(dir.beta, "same.md"), "utf8"), "theirs\n");
    // a folder copied keeps the hub's id: still another hub
    assert.deepEqual(await ask("GET", "/api/hub", hubTag("h_beta", path.join(tmp, "copy"))), no);
  } finally {
    await new Promise((r) => server.close(r));
    if (home === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = home;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
