// One note typed in from two places at once (malachite#523): two windows, two tabs, two servers on one hub, a slow
// server, another program. A save names the text it was made on; one made on a text the file no longer holds is
// refused, merged in the note's lines, and saved again. The same lines changed on both sides: the window asks.
import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { test } from "node:test";
import type { Locator, Page } from "playwright-core";
import { toSvg } from "../shared/diagram.ts";
import { CTRL, END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";
import { png } from "./png.ts";
import { fullGit } from "./standIn.ts";

const NOTE = "# Shared\n\nalpha line\n\nmiddle line\n\nbeta line\n";
const MOD = CTRL === "⌘" ? "Meta" : "Control";

async function setup() {
  const tmp = tempDir("mlc-two-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_two", name: "two" });
  const file = path.join(hub, "a.md");
  fs.writeFileSync(file, NOTE);
  const app = await startApp(hub, { tmp });
  const errors: string[] = [];
  /** A window (its own context) or a tab (`beside` another page) with the note open. */
  const open = async (url = app.url, beside?: Page) => {
    const page = await (beside ? beside.context() : await app.browser.newContext()).newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${url}?open=a.md`);
    await page.locator(".pm-doc").getByText("beta line").waitFor();
    return page;
  };
  return { ...app, hub, file, errors, open };
}

/** The caret at the end of the line that reads `line`. */
async function at(page: Page, line: string) {
  await page.locator(".pm-doc").getByText(line).click();
  await page.keyboard.press(END);
}
const type = (page: Page, text: string) => page.keyboard.type(text, { delay: 10 });
const shows = (page: Page, text: string) => page.locator(".pm-doc").getByText(text).waitFor({ timeout: 10_000 });
const question = (page: Page) => page.getByRole("dialog", { name: "a.md changed on disk" });
const read = (file: string) => fs.readFileSync(file, "utf8");
const file = (page: Page, name: string) =>
  page.getByRole("treeitem", { name: new RegExp(`^${name.replace(".", "\\.")}`) });

for (const way of ["two windows", "two tabs on one server"] as const) {
  test(`${way} typing in different places keep both, and ask nothing`, { skip, timeout: 90_000 }, async () => {
    const t = await setup();
    try {
      const a = await t.open(),
        b = await t.open(t.url, way === "two tabs on one server" ? a : undefined);
      await at(a, "alpha line");
      await at(b, "beta line");
      await Promise.all([type(a, " from A"), type(b, " from B")]);
      await waitForFile(t.file, (s) => s.includes("alpha line from A") && s.includes("beta line from B"), 10_000);
      for (const p of [a, b]) {
        await shows(p, "alpha line from A");
        await shows(p, "beta line from B");
      }
      assert.equal(await question(a).count(), 0);
      assert.equal(await question(b).count(), 0);
      // the caret is where it was, in both
      await type(a, " and on");
      await waitForFile(t.file, (s) => s.includes("alpha line from A and on"), 10_000);
      await type(b, " too");
      await waitForFile(t.file, (s) => s.includes("beta line from B too"), 10_000);
      assert.equal(read(t.file), "# Shared\n\nalpha line from A and on\n\nmiddle line\n\nbeta line from B too\n");
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  });
}

test("undo after a merge takes back what was typed here, never the other window's words", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const a = await t.open();
    await at(a, "alpha line");
    // the other side's save lands while this one has unsaved typing
    await type(a, " mine");
    fs.writeFileSync(t.file, NOTE.replace("beta line", "beta line theirs"));
    await waitForFile(t.file, (s) => s.includes("alpha line mine") && s.includes("beta line theirs"), 10_000);
    await shows(a, "beta line theirs");
    await a.keyboard.press(`${MOD}+z`);
    await waitForFile(t.file, (s) => s.includes("beta line theirs") && !s.includes("mine"), 10_000);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a table put in above another one, undone and done again: the other window shows it too, and no empty one", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const old = "| a | b |\n| - | - |\n| 1 | 2 |\n",
      note = NOTE.replace("beta line", `${old}\nbeta line`),
      table = `| Column 1 | Column 2 | Column 3 |\n${"| -------- ".repeat(3)}|\n${`${"|          ".repeat(3)}|\n`.repeat(2)}`,
      both = note.replace(old, `${table}\n${old}`);
    fs.writeFileSync(t.file, note);
    const a = await t.open(),
      b = await t.open();
    /** The file holds `text`, and each window has as many tables as it. */
    const all = async (text: string, tables: number) => {
      await waitForFile(t.file, text, 10_000);
      const n = (p: Page) => p.locator(".pm-doc table").count();
      for (let i = 0; i < 50 && ((await n(a)) !== tables || (await n(b)) !== tables); i++) await b.waitForTimeout(100);
      assert.deepEqual([await n(a), await n(b)], [tables, tables]);
    };
    await at(a, "middle line");
    await a.keyboard.press("Enter");
    await a.keyboard.type("/");
    await a.locator(".search.line .search-box").waitFor();
    await a.keyboard.type("table");
    await a.keyboard.press("Enter");
    await all(both, 2);
    await a.keyboard.press(`${MOD}+z`);
    await waitForFile(t.file, (s) => !s.includes("Column"), 10_000);
    await all(read(t.file), 1);
    await a.keyboard.press(`${MOD}+Shift+z`);
    await all(both, 2);
    // nor in what the other window writes next
    await at(b, "beta line");
    await type(b, " too");
    await all(both.replace("beta line", "beta line too"), 2);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

for (const pick of ["Keep mine", "Load from disk"] as const) {
  test(`the same line typed in two windows: both kept until picked; ${pick}`, {
    skip,
    timeout: 90_000,
  }, async () => {
    const t = await setup();
    try {
      const a = await t.open(),
        b = await t.open();
      await at(a, "middle line");
      await at(b, "middle line");
      await Promise.all([type(a, " from A"), type(b, " from B")]);
      // one window's save lands; the other one is asked
      const asked = await Promise.any(
        [a, b].map((p) =>
          question(p)
            .waitFor({ timeout: 10_000 })
            .then(() => p),
        ),
      );
      const [mine, theirs] = asked === a ? ["from A", "from B"] : ["from B", "from A"];
      // nothing is gone: theirs is in the file, mine in the editor
      await waitForFile(t.file, (s) => s.includes(`middle line ${theirs}`), 10_000);
      await shows(asked, `middle line ${mine}`);
      await question(asked).getByRole("button", { name: pick }).click();
      const won = pick === "Keep mine" ? mine : theirs;
      await waitForFile(t.file, NOTE.replace("middle line", `middle line ${won}`), 10_000);
      for (const p of [a, b]) await shows(p, `middle line ${won}`);
      if (pick === "Load from disk") {
        // mine is one Ctrl Z away
        await asked.locator(".pm-doc").getByText(`middle line ${won}`).click();
        await asked.keyboard.press(`${MOD}+z`);
        await shows(asked, `middle line ${mine}`);
      }
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  });
}

const told = (page: Page, name: string) => page.locator(".toast", { hasText: `Your changes to ${name} were replaced` });

test("Keep mine: the window whose line it replaced is told, and Show them opens Versions at it", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const a = await t.open(),
      b = await t.open();
    await at(a, "middle line");
    await at(b, "middle line");
    await Promise.all([type(a, " from A"), type(b, " from B")]);
    const asked = await Promise.any(
      [a, b].map((p) =>
        question(p)
          .waitFor({ timeout: 10_000 })
          .then(() => p),
      ),
    );
    const [other, mine, theirs] = asked === a ? [b, "from A", "from B"] : [a, "from B", "from A"];
    await waitForFile(t.file, (s) => s.includes(`middle line ${theirs}`), 10_000);
    assert.equal(await told(other, "a.md").count(), 0, "nothing is replaced yet");
    await question(asked).getByRole("button", { name: "Keep mine" }).click();
    await waitForFile(t.file, NOTE.replace("middle line", `middle line ${mine}`), 10_000);
    const toast = told(other, "a.md");
    await toast.getByText("Keep mine was pressed in another window. Yours are in Versions.").waitFor();
    assert.equal(await toast.count(), 1);
    assert.equal(await told(asked, "a.md").count(), 0, "not the window that pressed it");
    await toast.getByRole("button", { name: "Show them" }).click();
    const version = other.locator('.panel[aria-label="Links"] .ver[aria-current]');
    await version.getByRole("button", { name: "Restore" }).click();
    const restore = other.getByRole("dialog", { name: /^Restore a\.md as it was/ });
    await restore.getByText(`middle line ${theirs}`).waitFor();
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Keep mine in a file that is no note: the other window sees what its version would bring back", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const code = path.join(t.hub, "m.py"),
      CODE = "a = 1\nb = 2\n";
    fs.writeFileSync(code, CODE);
    const open = async () => {
      const page = await (await t.browser.newContext()).newPage();
      page.on("pageerror", (e) => t.errors.push(String(e)));
      await page.goto(`${t.url}?open=m.py`);
      await page.locator(".cm-content").getByText("b = 2").waitFor();
      await page.locator(".cm-content").getByText("b = 2").click();
      await page.keyboard.press(END);
      return page;
    };
    const a = await open(),
      b = await open();
    await Promise.all([type(a, " # A"), type(b, " # B")]);
    const ask = (p: Page) => p.getByRole("dialog", { name: "m.py changed on disk" });
    const asked = await Promise.any(
      [a, b].map((p) =>
        ask(p)
          .waitFor({ timeout: 10_000 })
          .then(() => p),
      ),
    );
    const [other, mine, theirs] = asked === a ? [b, "# A", "# B"] : [a, "# B", "# A"];
    await waitForFile(code, (s) => s.includes(`b = 2 ${theirs}`), 10_000);
    await ask(asked).getByRole("button", { name: "Keep mine" }).click();
    await waitForFile(code, CODE.replace("b = 2", `b = 2 ${mine}`), 10_000);
    await told(other, "m.py").getByRole("button", { name: "Show them" }).click();
    const restore = other.getByRole("dialog", { name: /^Restore m\.py as it was/ });
    await restore.getByText(`b = 2 ${theirs}`).waitFor();
    assert.equal(await told(asked, "m.py").count(), 0);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Load from disk replaces nobody's line: nobody is told", { skip, timeout: 90_000 }, async () => {
  const t = await setup();
  try {
    const a = await t.open(),
      b = await t.open();
    await at(a, "middle line");
    await at(b, "middle line");
    await Promise.all([type(a, " from A"), type(b, " from B")]);
    const asked = await Promise.any(
      [a, b].map((p) =>
        question(p)
          .waitFor({ timeout: 10_000 })
          .then(() => p),
      ),
    );
    const theirs = asked === a ? "from B" : "from A";
    await question(asked).getByRole("button", { name: "Load from disk" }).click();
    await waitForFile(t.file, NOTE.replace("middle line", `middle line ${theirs}`), 10_000);
    await a.waitForTimeout(1500);
    for (const page of [a, b]) assert.equal(await told(page, "a.md").count(), 0);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Keep mine while no version can be made writes nothing and says why; with room again it works", {
  skip: skip || (process.platform === "win32" && "a shell script stands in for Git"),
  timeout: 90_000,
}, async () => {
  const bin = tempDir("mlc-twofull-"),
    disk = fullGit(bin),
    t = await setup();
  try {
    const a = await t.open();
    const checkpoint = () =>
      a.evaluate(async () =>
        (
          await fetch("/api/versions/checkpoint", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: "{}",
          })
        ).json(),
      );
    await at(a, "middle line");
    disk.fill();
    await type(a, " mine");
    const theirs = NOTE.replace("middle line", "middle line theirs");
    fs.writeFileSync(t.file, theirs);
    await question(a).getByRole("button", { name: "Keep mine" }).click();
    await question(a)
      .getByRole("alert")
      .getByText(/the disk of your settings is full/)
      .waitFor({ timeout: 10_000 });
    assert.equal(read(t.file), theirs, "the other words are still there");
    await shows(a, "middle line mine");
    // Not now, typed on, asked again: still nothing written
    await question(a)
      .getByRole("button", { name: /^Not now/ })
      .click();
    await type(a, " too");
    await question(a).waitFor({ timeout: 10_000 });
    assert.equal(read(t.file), theirs);
    disk.room();
    // typed while the version is made: not asked again, and saved with it
    let go = () => {};
    const made = new Promise<void>((r) => (go = r));
    await a.route("**/api/versions/keep", async (r) => {
      await made;
      await r.continue();
    });
    await question(a).getByRole("button", { name: "Keep mine" }).click();
    await question(a).waitFor({ state: "detached" });
    await at(a, "middle line mine too");
    await type(a, " and on");
    await a.waitForTimeout(1500);
    assert.equal(await question(a).count(), 0, "no question while the answer is carried out");
    go();
    await waitForFile(t.file, NOTE.replace("middle line", "middle line mine too and on"), 10_000);
    await checkpoint();
    const { versions } = await a.evaluate(async () => (await fetch("/api/versions?path=a.md")).json());
    const texts = await a.evaluate(
      (ids) =>
        Promise.all(
          ids.map(async (id: string) => (await (await fetch(`/api/version-diff?id=${id}&path=a.md`)).json()).before),
        ),
      versions.map((v: { id: string }) => v.id),
    );
    assert.ok(texts.includes(theirs), "the other words are in a version");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
    disk.close();
    fs.rmSync(bin, { recursive: true, force: true });
  }
});

test("Load from disk for a file that isn't shown: what was typed in it comes back with Ctrl Z", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    fs.writeFileSync(path.join(t.hub, "b.md"), "# Other\n\nsomething\n");
    const a = await t.open();
    await at(a, "middle line");
    await type(a, " mine");
    const theirs = NOTE.replace("middle line", "middle line theirs");
    fs.writeFileSync(t.file, theirs);
    await question(a)
      .getByRole("button", { name: /^Not now/ })
      .click();
    await file(a, "b.md").click();
    await question(a).getByRole("button", { name: "Load from disk" }).click();
    await question(a).waitFor({ state: "detached" });
    await file(a, "a.md").click();
    await shows(a, "middle line theirs");
    await at(a, "middle line theirs");
    await a.keyboard.press(`${MOD}+z`);
    await shows(a, "middle line mine");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Not now saves neither and asks again on Ctrl S; another file in between keeps what was typed", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    fs.writeFileSync(path.join(t.hub, "b.md"), "# Other\n\nsomething\n");
    const a = await t.open();
    await at(a, "middle line");
    await type(a, " mine");
    const theirs = NOTE.replace("middle line", "middle line theirs");
    fs.writeFileSync(t.file, theirs);
    await question(a).waitFor({ timeout: 10_000 });
    await question(a)
      .getByRole("button", { name: /^Not now/ })
      .click();
    await question(a).waitFor({ state: "detached" });
    await a.waitForTimeout(1500);
    assert.equal(read(t.file), theirs);
    await a.keyboard.press(`${MOD}+s`);
    await question(a).waitFor({ timeout: 10_000 });
    await question(a)
      .getByRole("button", { name: /^Not now/ })
      .click();
    await question(a).waitFor({ state: "detached" });
    // another file, typed in, and back: what was typed here is still there, and still not written over theirs
    await file(a, "b.md").click();
    await question(a).waitFor({ timeout: 10_000 }); // leaving it saves: asked again
    await question(a)
      .getByRole("button", { name: /^Not now/ })
      .click();
    await at(a, "something");
    await type(a, " else");
    await waitForFile(path.join(t.hub, "b.md"), (s) => s.includes("something else"), 10_000);
    await file(a, "a.md").click();
    await shows(a, "middle line mine");
    assert.equal(read(t.file), theirs);
    await a.keyboard.press(`${MOD}+s`);
    await question(a).getByRole("button", { name: "Keep mine" }).click();
    await waitForFile(t.file, theirs.replace("theirs", "mine"), 10_000);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a slow server: another file shown while a save is out loses nothing and asks nothing", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    fs.writeFileSync(path.join(t.hub, "b.md"), "# Other\n\nsomething\n");
    const a = await t.open();
    await a.route("**/api/note?path=*", async (r) => {
      if (r.request().method() === "PUT") await new Promise((done) => setTimeout(done, 1500));
      await r.continue();
    });
    await at(a, "alpha line");
    await type(a, " one");
    await a.waitForTimeout(900); // the save is out
    await type(a, " two");
    await file(a, "b.md").click(); // its save waits behind the first
    await shows(a, "something");
    await file(a, "a.md").click();
    await shows(a, "alpha line one two");
    await at(a, "alpha line one two");
    await type(a, " three");
    await waitForFile(t.file, NOTE.replace("alpha line", "alpha line one two three"), 15_000);
    await a.waitForTimeout(3500); // no save still to come writes an older text back
    assert.equal(read(t.file), NOTE.replace("alpha line", "alpha line one two three"));
    assert.equal(await question(a).count(), 0);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a slow server: typing on while a save is out is never taken for another's change", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const a = await t.open();
    await a.route("**/api/note?path=*", async (r) => {
      if (r.request().method() === "PUT") await new Promise((done) => setTimeout(done, 1500));
      await r.continue();
    });
    await at(a, "alpha line");
    await type(a, " one");
    await a.waitForTimeout(900); // the save is out
    await type(a, " two");
    await a.waitForTimeout(900);
    await type(a, " three");
    await waitForFile(t.file, (s) => s.includes("alpha line one two three"), 15_000);
    assert.equal(await question(a).count(), 0);
    // and another's change while a save is out is merged
    await type(a, " four");
    await a.waitForTimeout(900);
    fs.writeFileSync(t.file, read(t.file).replace("beta line", "beta line theirs"));
    await type(a, " five");
    await waitForFile(
      t.file,
      (s) => s.includes("alpha line one two three four five") && s.includes("beta line theirs"),
      15_000,
    );
    await shows(a, "beta line theirs");
    assert.equal(await question(a).count(), 0);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a slow server: a merge while a newer text waits its turn keeps both sides", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    fs.writeFileSync(path.join(t.hub, "b.md"), "# Other\n\nsomething\n");
    const a = await t.open();
    await a.route("**/api/note?path=*", async (r) => {
      if (r.request().method() === "PUT") await new Promise((done) => setTimeout(done, 1500));
      await r.continue();
    });
    await at(a, "alpha line");
    await type(a, " one");
    await a.waitForTimeout(900); // the save is out, and will be refused
    fs.writeFileSync(t.file, NOTE.replace("beta line", "beta line theirs"));
    await type(a, " two");
    await file(a, "b.md").click(); // its save waits behind the first
    const both = NOTE.replace("alpha line", "alpha line one two").replace("beta line", "beta line theirs");
    await waitForFile(t.file, both, 15_000);
    await a.waitForTimeout(3500);
    assert.equal(read(t.file), both);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

const freePort = () =>
  new Promise<number>((r) => {
    const s = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => r(port));
    });
  });

/** A second server on the same hub, at `port`. */
async function serveToo(hub: string, port: number) {
  const other = spawn(process.execPath, ["server/main.ts", hub, "--port", String(port)], {
    cwd: path.join(import.meta.dirname, ".."),
    // the first server's home and settings (startApp sets them), so both share the hub's lock
    env: process.env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise<void>((resolve, reject) => {
    other.stdout!.on("data", (d) => String(d).includes("Malachite:") && resolve());
    other.on("exit", (code) => reject(new Error(`the second server exited: ${code}`)));
  });
  return other;
}

test("two servers on one hub: different places merge, the same place asks", { skip, timeout: 120_000 }, async () => {
  const t = await setup();
  let other: ChildProcess | undefined;
  try {
    const port = await freePort();
    other = await serveToo(t.hub, port);
    const a = await t.open(),
      b = await t.open(`http://127.0.0.1:${port}/`);
    await at(a, "alpha line");
    await at(b, "beta line");
    await Promise.all([type(a, " from A"), type(b, " from B")]);
    await waitForFile(t.file, (s) => s.includes("alpha line from A") && s.includes("beta line from B"), 10_000);
    for (const p of [a, b]) {
      await shows(p, "alpha line from A");
      await shows(p, "beta line from B");
    }
    await at(a, "middle line");
    await at(b, "middle line");
    await Promise.all([type(a, " A2"), type(b, " B2")]);
    const asked = await Promise.any(
      [a, b].map((p) =>
        question(p)
          .waitFor({ timeout: 10_000 })
          .then(() => p),
      ),
    );
    await shows(asked, asked === a ? "middle line A2" : "middle line B2");
    assert.ok(read(t.file).includes(asked === a ? "middle line B2" : "middle line A2"));
    assert.deepEqual(t.errors, []);
  } finally {
    other?.kill();
    await t.close();
  }
});

test("Edit source and a text file merge another program's change too", { skip, timeout: 90_000 }, async () => {
  const t = await setup();
  try {
    const csv = path.join(t.hub, "d.csv");
    fs.writeFileSync(csv, "a,b\n1,2\n3,4\n5,6\n");
    const a = await t.open();
    for (const [name, file, mine, theirs] of [
      ["a.md", t.file, "alpha line", "beta line"],
      ["d.csv", csv, "1,2", "5,6"],
    ] as const) {
      await a.goto(`${t.url}?open=${name}&mode=edit`);
      const src = a.locator(".cm-content").first();
      await src.getByText(mine).click();
      await a.keyboard.press(END);
      await type(a, "XY");
      fs.writeFileSync(file, read(file).replace(theirs, `${theirs}Z`));
      await waitForFile(file, (s) => s.includes(`${mine}XY`) && s.includes(`${theirs}Z`), 10_000);
      await src.getByText(`${theirs}Z`).waitFor();
      await type(a, "W"); // the caret stayed
      await waitForFile(file, (s) => s.includes(`${mine}XYW`) && s.includes(`${theirs}Z`), 10_000);
    }
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("without crypto.subtle (plain http from another computer) a save works, and merges", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const context = await t.browser.newContext();
    await context.addInitScript(() => Object.defineProperty(crypto, "subtle", { value: undefined }));
    const a = await context.newPage();
    a.on("pageerror", (e) => t.errors.push(String(e)));
    await a.goto(`${t.url}?open=a.md`);
    await shows(a, "beta line");
    assert.equal(await a.evaluate(() => typeof crypto.subtle), "undefined");
    await at(a, "alpha line");
    await type(a, " typed");
    await waitForFile(t.file, NOTE.replace("alpha line", "alpha line typed"), 10_000);
    // the file written by another: the hub takes the page's hash of the text for its own
    fs.writeFileSync(t.file, read(t.file).replace("beta line", "beta line theirs"));
    await type(a, " more");
    await waitForFile(t.file, (s) => s.includes("alpha line typed more") && s.includes("beta line theirs"), 10_000);
    assert.equal(await question(a).count(), 0);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

/** The app behind a proxy that holds the first save 3 s on its way; every other request passes at once. `arrived`: the
 *  proxy has that save; `answered`: what the hub said to it, when it got there. */
async function holdingProxy(url: string) {
  const to = new URL(url);
  let first = true;
  let arrived!: () => void;
  let answered!: (status: number) => void;
  const got = {
    arrived: new Promise<void>((done) => (arrived = done)),
    answered: new Promise<number>((done) => (answered = done)),
  };
  const server = http.createServer((req, res) => {
    const held = first && req.method === "PUT" && !!req.url?.startsWith("/api/note?");
    if (held) first = false;
    const chunks: Buffer[] = [];
    req.on("data", (d) => chunks.push(d));
    req.on("end", () => {
      const pass = () => {
        const headers = { ...req.headers, host: to.host, ...(req.headers.origin ? { origin: to.origin } : {}) };
        const out = http.request(
          { host: to.hostname, port: to.port, method: req.method, path: req.url, headers },
          (r) => {
            if (held) answered(r.statusCode!);
            res.writeHead(r.statusCode!, r.headers);
            r.pipe(res);
          },
        );
        out.on("error", () => res.destroy());
        out.end(Buffer.concat(chunks));
      };
      if (!held) return pass();
      arrived();
      setTimeout(pass, 3000);
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return {
    ...got,
    url: `http://127.0.0.1:${(server.address() as net.AddressInfo).port}/`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

for (const gone of [false, true]) {
  const name = gone ? "its window closed meanwhile" : "its window still there";
  test(`a save held 3 s on its way and overtaken by a later one is refused, ${name}`, {
    skip,
    timeout: 90_000,
  }, async () => {
    const t = await setup();
    const proxy = await holdingProxy(t.url);
    try {
      const a = await t.open(proxy.url),
        b = await t.open();
      await at(a, "alpha line");
      await at(b, "alpha line");
      await type(a, " older");
      await proxy.arrived;
      if (gone) await a.close();
      await type(b, " newest");
      const newest = NOTE.replace("alpha line", "alpha line newest");
      await waitForFile(t.file, newest, 2500);
      assert.equal(await proxy.answered, 409, "the text it was made on is gone");
      await b.waitForTimeout(1500);
      assert.equal(read(t.file), newest);
      // the window that sent it still holds its words, and asks
      if (!gone) await question(a).waitFor();
      assert.deepEqual(t.errors, []);
    } finally {
      proxy.close();
      await t.close();
    }
  });
}

/** Renames or moves in the hub from `page`'s window, as its Files panel does. */
const move = (page: Page, from: string, to: string) =>
  page.evaluate(
    async (body) => {
      const headers = { "content-type": "application/json" };
      return (await fetch("/api/move", { method: "POST", headers, body: JSON.stringify(body) })).status;
    },
    { from, to },
  );

test("a note renamed, moved or its folder renamed in another window goes on under the new name, as it is typed", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const a = await t.open(),
      b = await t.open();
    await at(a, "alpha line");
    // renamed while the words go in
    const typing = a.keyboard.type(" one two three four five six", { delay: 80 });
    await a.waitForTimeout(400);
    assert.equal(await move(b, "a.md", "notes/b.md"), 200);
    await typing;
    const moved = path.join(t.hub, "notes/b.md");
    await waitForFile(moved, (s) => s.includes("alpha line one two three four five six\n"), 10_000);
    assert.ok(!fs.existsSync(t.file), "the old name isn't made again");
    // and its folder: the caret is where it was, with no click
    assert.equal(await move(b, "notes", "lab"), 200);
    await type(a, " and on");
    const there = path.join(t.hub, "lab/b.md");
    await waitForFile(there, (s) => s.includes("five six and on\n"), 10_000);
    assert.ok(!fs.existsSync(path.join(t.hub, "notes")));
    assert.equal(read(there), NOTE.replace("alpha line", "alpha line one two three four five six and on"));
    await a.getByRole("tab", { name: "b" }).waitFor();
    // its history came along
    await a.keyboard.press(`${MOD}+z`);
    await waitForFile(there, (s) => !s.includes("and on"), 10_000);
    assert.ok(!fs.existsSync(t.file));
    assert.equal(await a.getByRole("dialog").count(), 0);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a note trashed or deleted while a window has typing in it isn't made again; it stays on screen till Restore", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const a = await t.open(),
      b = await t.open();
    await at(a, "alpha line");
    await type(a, " one two");
    await waitForFile(t.file, (s) => s.includes("alpha line one two"), 10_000);
    const trash = () =>
      b.evaluate(async () => {
        const headers = { "content-type": "application/json" };
        return (await fetch("/api/trash", { method: "POST", headers, body: '{"path":"a.md"}' })).status;
      });
    await type(a, " three"); // not saved yet
    assert.equal(await trash(), 200);
    const strip = a.locator(".note .file-strip");
    await strip.filter({ hasText: "Moved to the trash" }).waitFor();
    await a.waitForTimeout(1500); // a save would have come
    assert.ok(!fs.existsSync(t.file), "it isn't made again");
    await shows(a, "alpha line one two three");
    await strip.getByRole("button", { name: "Restore" }).click();
    await waitForFile(t.file, (s) => s.includes("alpha line one two three\n"), 10_000);
    await strip.waitFor({ state: "detached" });
    // and one that another program deletes: said the same way, with nothing to restore
    fs.rmSync(t.file);
    await at(a, "beta line");
    await type(a, " four");
    await strip.filter({ hasText: "This file is no longer there" }).waitFor();
    assert.equal(await strip.getByRole("button", { name: "Restore" }).count(), 0);
    await a.waitForTimeout(1500);
    assert.ok(!fs.existsSync(t.file), "what was deleted isn't made again either");
    await shows(a, "beta line four");
    assert.equal(await question(a).count(), 0);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

/** What the page's own window can ask of the server: a file to the trash. */
const toTrash = (page: Page, path: string) =>
  page.evaluate(async (body) => {
    const headers = { "content-type": "application/json" };
    return (await fetch("/api/trash", { method: "POST", headers, body })).status;
  }, JSON.stringify({ path }));
const tab = (page: Page, name: string) =>
  page.getByRole("tablist", { name: "Open notes" }).getByRole("tab", { name: new RegExp(`^${name}`) });
const strip = (page: Page) => page.locator(".note .file-strip");
async function downloaded(page: Page) {
  const [d] = await Promise.all([
    page.waitForEvent("download"),
    strip(page).getByRole("button", { name: "Download copy" }).click(),
  ]);
  return read((await d.path())!);
}

test("a note trashed while its save is on the way and another shows: its words stay under its own tab", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const bee = "# B\n\nbee line\n\nbeta line\n";
    fs.writeFileSync(t.file, `---\nid: n_aaaa\n---\n${NOTE}`);
    fs.writeFileSync(path.join(t.hub, "b.md"), bee);
    const a = await t.open();
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    await a.route("**/api/note?*", async (route) => {
      if (route.request().method() === "PUT") await gate;
      await route.continue();
    });
    await at(a, "alpha line");
    await type(a, " TYPED");
    await file(a, "b.md").dblclick();
    await shows(a, "bee line");
    assert.equal(await toTrash(a, "a.md"), 200);
    release();
    await a.waitForTimeout(2000);
    await tab(a, "a").click();
    await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
    await shows(a, "alpha line TYPED");
    assert.equal(await a.locator(".pm-doc").getByText("bee line").count(), 0);
    await at(a, "beta line");
    await type(a, " MORE");
    await a.waitForTimeout(1500);
    assert.equal(read(path.join(t.hub, "b.md")), bee, "nothing of it goes into the note that showed before");
    const copy = await downloaded(a);
    assert.ok(copy.includes("alpha line TYPED") && copy.includes("beta line MORE"), copy);
    // Save as makes another note of it: not one with the id of what is in the trash
    await strip(a).getByRole("button", { name: "Save as…" }).click();
    await a.getByRole("dialog").getByRole("textbox").fill("copy.md");
    await a.keyboard.press("Enter");
    const saved = path.join(t.hub, "copy.md");
    await waitForFile(saved, (s) => s.includes("beta line MORE"), 10_000);
    assert.ok(!read(saved).includes("n_aaaa"), read(saved));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a trashed folder says so at once; nothing is made under its name, and Restore opens the note again", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    fs.mkdirSync(path.join(t.hub, "lab"));
    const c = path.join(t.hub, "lab/c.md");
    fs.writeFileSync(c, NOTE);
    fs.writeFileSync(path.join(t.hub, "lab/d.md"), "# D\n\ndee line\n");
    const a = await t.open();
    await file(a, "a.md").click();
    await a.getByRole("treeitem", { name: /^lab/ }).first().click();
    await file(a, "c.md").dblclick();
    await shows(a, "beta line");
    await at(a, "alpha line");
    await type(a, " one");
    await waitForFile(c, (s) => s.includes("alpha line one"), 10_000);
    assert.equal(await toTrash(a, "lab"), 200);
    await strip(a).filter({ hasText: "Moved to the trash" }).waitFor({ timeout: 10_000 }); // with no key
    await at(a, "beta line");
    await type(a, " TYPED");
    await a.waitForTimeout(1500);
    assert.ok(!fs.existsSync(path.join(t.hub, "lab")), "the folder isn't made again");
    await strip(a).getByRole("button", { name: "Restore" }).click();
    await waitForFile(c, (s) => s.includes("beta line TYPED"), 10_000);
    await strip(a).waitFor({ state: "detached" });
    await shows(a, "beta line TYPED");
    assert.ok(!fs.existsSync(path.join(t.hub, "lab (restored)")));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a file another program writes anew is not taken for one in the trash, whatever older one the trash holds", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const b = path.join(t.hub, "b.md"),
      again = "# B\n\nalpha line\n\nbeta line\n";
    fs.writeFileSync(b, "# Old B\n\nold line\n");
    const a = await t.open();
    assert.equal(await toTrash(a, "b.md"), 200); // weeks ago, as far as the window goes: before it had this b.md
    fs.writeFileSync(b, again);
    await file(a, "b.md").dblclick();
    await shows(a, "beta line");
    fs.rmSync(b);
    await a.waitForTimeout(500); // away for a moment, as git or a synced drive leaves it
    fs.writeFileSync(b, again);
    await a.waitForTimeout(2500);
    assert.equal(await strip(a).count(), 0);
    await at(a, "alpha line");
    await type(a, " TYPED");
    await waitForFile(b, (s) => s.includes("alpha line TYPED"), 10_000);
    // and one that is deleted for good: said after that moment, with nothing to restore
    fs.rmSync(b);
    await strip(a).filter({ hasText: "This file is no longer there" }).waitFor({ timeout: 10_000 });
    assert.equal(await strip(a).getByRole("button", { name: "Restore" }).count(), 0);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a gone note's tab stays when the next look would take it", { skip, timeout: 90_000 }, async () => {
  const t = await setup();
  try {
    for (const n of ["b", "c"]) fs.writeFileSync(path.join(t.hub, `${n}.md`), `# ${n}\n\n${n} line\n`);
    const a = await t.open();
    await file(a, "b.md").click(); // in the preview tab
    await shows(a, "b line");
    assert.equal(await toTrash(a, "b.md"), 200);
    await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
    await file(a, "c.md").click();
    await shows(a, "c line");
    await tab(a, "b").click();
    await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
    await shows(a, "b line");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

/** Another window restores what is newest in the trash. */
const restoreNewest = (page: Page) =>
  page.evaluate(async () => {
    const [{ id }] = await (await fetch("/api/trash")).json();
    const headers = { "content-type": "application/json" };
    return (await fetch("/api/trash/restore", { method: "POST", headers, body: JSON.stringify({ id }) })).status;
  });

test("a folder renamed after its note was trashed: the note stays on screen, and Restore finds it", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    fs.mkdirSync(path.join(t.hub, "lab"));
    const c = path.join(t.hub, "lab/c.md");
    fs.writeFileSync(c, NOTE);
    const a = await t.open(),
      b = await t.open();
    await a.getByRole("treeitem", { name: /^lab/ }).first().click();
    await file(a, "c.md").dblclick();
    await shows(a, "beta line");
    // Restore puts the note back where it was, in a folder of the old name: the window follows
    for (const [how, renamed, typed, line] of [
      ["here", "lab2", " HELD", "beta line HELD"],
      ["elsewhere", "lab3", " AGAIN", "beta line HELD AGAIN"],
    ]) {
      assert.equal(await toTrash(a, "lab/c.md"), 200);
      await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
      await at(a, "beta line");
      await type(a, typed);
      assert.equal(await move(b, "lab", renamed), 200);
      await a.waitForTimeout(3000);
      await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
      await shows(a, line);
      if (how === "here") await strip(a).getByRole("button", { name: "Restore" }).click();
      else assert.equal(await restoreNewest(b), 200);
      await strip(a).waitFor({ state: "detached", timeout: 10_000 });
      await waitForFile(c, (s) => s.includes(`${line}\n`), 10_000);
      await shows(a, line);
    }
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("closing a gone note's tab or the hub with words held asks: Save is Save as…, Don't save drops them", {
  skip,
  timeout: 120_000,
}, async () => {
  const t = await setup();
  try {
    const a = await t.open(),
      ask = a.getByRole("dialog", { name: "Save changes to a.md?" }),
      saveAs = a.getByRole("dialog", { name: "Save as" });
    /** a.md trashed with `words` typed after. */
    const hold = async (words: string) => {
      assert.equal(await toTrash(a, "a.md"), 200);
      await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
      await at(a, "beta line");
      await type(a, words);
    };
    await hold(" HELD");
    await tab(a, "a").click({ button: "middle" });
    await ask.getByRole("button", { name: "Cancel" }).click();
    await shows(a, "beta line HELD");
    await tab(a, "a").click({ button: "middle" });
    await ask.getByRole("button", { name: "Save", exact: true }).click();
    await saveAs.getByRole("textbox").fill("kept.md");
    await saveAs.getByRole("button", { name: "Save" }).click();
    await waitForFile(path.join(t.hub, "kept.md"), (s) => s.includes("beta line HELD"), 10_000);
    await tab(a, "a").waitFor({ state: "detached" });
    assert.ok(!fs.existsSync(t.file));

    // Don't save closes it
    fs.writeFileSync(t.file, NOTE);
    await file(a, "a.md").dblclick();
    await shows(a, "beta line");
    await hold(" GONE");
    await tab(a, "a").click({ button: "middle" });
    await ask.getByRole("button", { name: "Don't save" }).click();
    await tab(a, "a").waitFor({ state: "detached" });
    assert.ok(!fs.existsSync(t.file));

    // and the same before the hub closes: Cancel stays, Save asks for the name, then the hub closes
    fs.writeFileSync(t.file, NOTE);
    await file(a, "a.md").dblclick();
    await shows(a, "beta line");
    await hold(" LAST");
    const closeHub = async () => {
      await a.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
      await a.getByRole("menuitem", { name: /^Close hub/ }).click();
    };
    await closeHub();
    await ask.getByRole("button", { name: "Cancel" }).click();
    await shows(a, "beta line LAST");
    await closeHub();
    await ask.getByRole("button", { name: "Save", exact: true }).click();
    await saveAs.getByRole("textbox").fill("last.md");
    await saveAs.getByRole("button", { name: "Save" }).click();
    await a.getByRole("button", { name: /^Open folder/ }).waitFor();
    assert.ok(read(path.join(t.hub, "last.md")).includes("beta line LAST"));
    assert.ok(!fs.existsSync(t.file));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("another file that takes a gone note's name opens from Files, once the words held for the old one are settled", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const a = await t.open(),
      ask = a.getByRole("dialog", { name: "Save changes to a.md?" }),
      other = "# Other\n\nother words\n";
    assert.equal(await toTrash(a, "a.md"), 200);
    await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
    await at(a, "beta line");
    await type(a, " HELD");
    fs.writeFileSync(t.file, other);
    await file(a, "a.md").click();
    await ask.getByRole("button", { name: "Cancel" }).click();
    await shows(a, "beta line HELD");
    await file(a, "a.md").click();
    await ask.getByRole("button", { name: "Don't save" }).click();
    await shows(a, "other words");
    await strip(a).waitFor({ state: "detached" });
    await at(a, "other words");
    await a.keyboard.press(`${MOD}+z`); // nothing of the old note is there to take back
    await a.waitForTimeout(1500);
    assert.equal(await a.locator(".pm-doc").getByText("beta line").count(), 0);
    assert.equal(read(t.file), other);
    // with nothing held: shown at once, and typed in like any note
    assert.equal(await toTrash(a, "a.md"), 200);
    await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
    fs.writeFileSync(t.file, "# Third\n\nthird words\n");
    await a.waitForTimeout(500);
    await file(a, "a.md").click();
    await shows(a, "third words");
    assert.equal(await strip(a).count(), 0);
    assert.equal(await a.getByRole("dialog").count(), 0);
    await at(a, "third words");
    await type(a, " TYPED");
    await waitForFile(t.file, (s) => s.includes("third words TYPED"), 10_000);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("after the trash is emptied, a new file of the name is not taken for the note that was in it", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const a = await t.open(),
      other = "# Unrelated\n\nsomebody else's words\n";
    assert.equal(await toTrash(a, "a.md"), 200);
    await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
    await at(a, "beta line");
    await type(a, " HELD");
    await a.evaluate(() =>
      fetch("/api/trash/empty", { method: "POST", headers: { "content-type": "application/json" } }).then(
        (r) => r.status,
      ),
    );
    fs.writeFileSync(t.file, other);
    await a.waitForTimeout(3000);
    await strip(a).waitFor();
    await shows(a, "beta line HELD");
    assert.equal(read(t.file), other);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a note trashed and another renamed to its name: a window with both open has one tab of it", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    fs.writeFileSync(path.join(t.hub, "new.md"), "# New\n\nnew line\n");
    const a = await t.open(),
      b = await t.open(),
      tabs = a.getByRole("tablist", { name: "Open notes" }).getByRole("tab");
    await file(a, "a.md").dblclick(); // a kept tab
    await file(a, "new.md").dblclick();
    await shows(a, "new line");
    assert.equal(await tabs.count(), 2);
    await b.evaluate(async () => {
      const headers = { "content-type": "application/json" };
      await fetch("/api/trash", { method: "POST", headers, body: '{"path":"a.md"}' });
    });
    assert.equal(await move(b, "new.md", "a.md"), 200);
    await a.getByRole("tab", { name: "new" }).waitFor({ state: "detached" });
    assert.equal(await tabs.count(), 1);
    await at(a, "new line");
    await type(a, " typed");
    await waitForFile(t.file, "# New\n\nnew line typed\n", 10_000);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

// this window hears nothing of the other server's move: its save does
test("a note renamed by a second server on the hub: the save goes to the new name", {
  skip,
  timeout: 120_000,
}, async () => {
  const t = await setup();
  let other: ChildProcess | undefined;
  try {
    const port = await freePort();
    other = await serveToo(t.hub, port);
    const a = await t.open(),
      b = await t.open(`http://127.0.0.1:${port}/`);
    await at(a, "alpha line");
    assert.equal(await move(b, "a.md", "b.md"), 200);
    await type(a, " from A");
    const moved = path.join(t.hub, "b.md");
    await waitForFile(moved, (s) => s.includes("alpha line from A\n"), 10_000);
    await type(a, " and on");
    await waitForFile(moved, (s) => s.includes("alpha line from A and on\n"), 10_000);
    assert.ok(!fs.existsSync(t.file), "the old name isn't made again");
    await a.getByRole("tab", { name: "b" }).waitFor();
    // renamed again, and the hub closed with words not saved yet: Save has them in the file before the hub goes
    assert.equal(await move(b, "b.md", "c.md"), 200);
    await a.keyboard.type(", the last");
    await a.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
    await a.getByRole("menuitem", { name: /^Close hub/ }).click();
    await a
      .getByRole("dialog", { name: /^Save changes to/ })
      .getByRole("button", { name: /^Save/ })
      .click();
    await a.getByRole("button", { name: /^Open folder/ }).waitFor();
    assert.match(read(path.join(t.hub, "c.md")), /alpha line from A and on, the last\n/);
    assert.ok(!fs.existsSync(moved));
    assert.deepEqual(t.errors, []);
  } finally {
    other?.kill();
    await t.close();
  }
});

const DRAWING = toSvg({ shapes: [{ id: "n1", kind: "box", x: 0, y: 0, w: 120, h: 44, text: "Tank" }], arrows: [] });

test("a drawing open while another window renames or trashes it: what isn't saved stays, no old file is made", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const d = path.join(t.hub, "d.diagram.svg"),
      e = path.join(t.hub, "e.diagram.svg");
    fs.writeFileSync(d, DRAWING);
    const a = await t.open(),
      b = await t.open();
    await file(a, "d.diagram.svg").dblclick();
    const surf = a.locator(".dg-surf"),
      save = a.getByRole("button", { name: /^Save\s*Esc$/ });
    /** The drawing's one shape, its text written anew and not saved. */
    const rewrite = async (text: string) => {
      await surf.locator(".react-flow__node").first().dblclick();
      await a.keyboard.press(`${MOD}+a`);
      await a.keyboard.type(text);
      await a.keyboard.press("Enter");
      await surf.getByText(text).waitFor();
    };
    await rewrite("Pump");
    assert.equal(await move(b, "d.diagram.svg", "e.diagram.svg"), 200);
    await tab(a, "e.diagram.svg").waitFor();
    await surf.getByText("Pump").waitFor({ timeout: 4000 }); // not drawn anew from the file
    await save.click();
    await waitForFile(e, (s) => s.includes(">Pump<"), 10_000);
    assert.ok(!fs.existsSync(d), "the old name isn't made again");
    // trashed: what isn't saved stays on screen, and Save writes nothing till it is back
    await rewrite("Valve");
    assert.equal(await toTrash(b, "e.diagram.svg"), 200);
    await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
    await save.click();
    await a.getByText("e.diagram.svg not found").first().waitFor();
    assert.ok(!fs.existsSync(e), "what is in the trash isn't made again");
    await strip(a).getByRole("button", { name: "Restore" }).click();
    await strip(a).waitFor({ state: "detached" });
    await surf.getByText("Valve").waitFor({ timeout: 4000 });
    await save.click();
    await waitForFile(e, (s) => s.includes(">Valve<"), 10_000);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

/** A drawing's one shape on `surf`, its text written anew and not saved. */
async function rewrite(page: Page, surf: Locator, text: string) {
  await surf.locator(".react-flow__node").first().dblclick();
  await page.keyboard.press(`${MOD}+a`);
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
  await surf.getByText(text).waitFor();
}
/** To the trash from `page`'s window; the answer brings it back (`restore`). */
const bin = (page: Page, path: string) =>
  page.evaluate(async (body) => {
    const headers = { "content-type": "application/json" };
    return (await (await fetch("/api/trash", { method: "POST", headers, body })).json()).id as string;
  }, JSON.stringify({ path }));
const restore = (page: Page, id: string) =>
  page.evaluate(async (body) => {
    const headers = { "content-type": "application/json" };
    return (await fetch("/api/trash/restore", { method: "POST", headers, body })).status;
  }, JSON.stringify({ id }));

test("a drawing edited inside a note stays through another window's rename and trash, and Done writes it", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const d = path.join(t.hub, "d.diagram.svg"),
      e = path.join(t.hub, "e.diagram.svg");
    fs.writeFileSync(d, DRAWING);
    fs.writeFileSync(t.file, "# Shared\n\n![Diagram](d.diagram.svg)\n\nbeta line\n");
    const a = await t.open(),
      b = await t.open();
    const figure = a.locator(".pm-doc .dg-fig"),
      surf = a.locator(".pm-doc .dg-surf"),
      done = a.getByRole("button", { name: /^Done\s*Esc$/ });
    const edit = () => figure.getByRole("button", { name: "Edit" }).click();
    await edit();
    await rewrite(a, surf, "Pump");
    assert.equal(await move(b, "d.diagram.svg", "e.diagram.svg"), 200);
    await waitForFile(t.file, (s) => s.includes("e.diagram.svg"), 10_000); // the note's link follows
    await surf.getByText("e.diagram.svg").waitFor({ timeout: 10_000 });
    await surf.getByText("Pump").waitFor({ timeout: 4000 });
    await done.click();
    await waitForFile(e, (s) => s.includes(">Pump<"), 10_000);
    assert.ok(!fs.existsSync(d), "the old name isn't made again");
    // trashed: the note has no such file now, and the drawing stays open
    await edit();
    await rewrite(a, surf, "Valve");
    const id = await bin(b, "e.diagram.svg");
    await file(a, "e.diagram.svg").waitFor({ state: "detached" }); // this window has heard
    await done.click();
    await a.getByText("e.diagram.svg not found").first().waitFor();
    await surf.getByText("Valve").waitFor({ timeout: 4000 });
    assert.ok(!fs.existsSync(e), "what is in the trash isn't made again");
    assert.equal(await restore(b, id), 200);
    await file(a, "e.diagram.svg").waitFor();
    await done.click();
    await waitForFile(e, (s) => s.includes(">Valve<"), 10_000);
    await figure.waitFor();
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a picture edited inside a note stays through another window's rename and trash, and Save writes it", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const p = path.join(t.hub, "p.png"),
      q = path.join(t.hub, "q.png");
    /** A PNG's width and height, as its header says them. */
    const size = (f: string) => [16, 20].map((at) => fs.readFileSync(f).readUInt32BE(at));
    fs.writeFileSync(p, png(60, 40, [204, 51, 51]));
    fs.writeFileSync(t.file, "# Shared\n\n![The rig](p.png)\n\nbeta line\n");
    const a = await t.open(),
      b = await t.open();
    const figure = a.locator(".pm-doc figure.media"),
      editor = a.locator(".dialog.workbench"),
      save = a.locator(".dialog.workbench .dialog-head button", { hasText: /^Save$/ });
    const rotate = async () => {
      await figure.hover();
      await figure.getByRole("button", { name: "Edit (crop, rotate)" }).click();
      await a.locator(".shot-image svg image").first().waitFor({ state: "attached" });
      await a.getByRole("button", { name: "Rotate right" }).click();
    };
    await rotate();
    assert.equal(await move(b, "p.png", "q.png"), 200);
    await waitForFile(t.file, (s) => s.includes("q.png"), 10_000);
    await a.locator('.dialog.workbench[aria-label="Edit q.png"]').waitFor({ timeout: 10_000 });
    await save.click(); // still to be saved: the turn is kept
    await editor.waitFor({ state: "detached", timeout: 15_000 });
    assert.deepEqual(size(q), [40, 60]);
    // and the note draws it as it is now
    const picture = figure.locator("img");
    for (let i = 0; (await picture.evaluate((el: HTMLImageElement) => el.naturalWidth)) !== 40; i++) {
      assert.ok(i < 100, "the note still draws the old picture");
      await a.waitForTimeout(100);
    }
    assert.ok(!fs.existsSync(p), "the old name isn't made again");
    await rotate();
    const id = await bin(b, "q.png");
    await file(a, "q.png").waitFor({ state: "detached" });
    await save.click();
    await a.getByText("q.png not found").first().waitFor();
    await editor.waitFor();
    assert.ok(!fs.existsSync(q), "what is in the trash isn't made again");
    assert.equal(await restore(b, id), 200);
    await file(a, "q.png").waitFor();
    await save.click();
    await editor.waitFor({ state: "detached", timeout: 15_000 });
    assert.deepEqual(size(q), [60, 40]); // turned twice from the first
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Save as and Download copy of a trashed drawing write what is on screen", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const d = path.join(t.hub, "d.diagram.svg"),
      f = path.join(t.hub, "f.diagram.svg");
    fs.writeFileSync(d, DRAWING);
    const a = await t.open(),
      b = await t.open();
    await file(a, "d.diagram.svg").dblclick();
    const surf = a.locator(".dg-surf");
    await rewrite(a, surf, "Pump");
    assert.equal(await toTrash(b, "d.diagram.svg"), 200);
    await strip(a).filter({ hasText: "Moved to the trash" }).waitFor();
    assert.match(await downloaded(a), />Pump</);
    await strip(a).getByRole("button", { name: "Save as…" }).click();
    const dialog = a.getByRole("dialog", { name: "Save as" });
    await dialog.getByRole("textbox").fill("f.diagram.svg");
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await waitForFile(f, (s) => s.includes(">Pump<"), 10_000);
    assert.ok(!fs.existsSync(d), "the trashed one stays in the trash");
    await tab(a, "f.diagram.svg").waitFor();
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});
