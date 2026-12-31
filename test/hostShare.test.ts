// A hub that `paperboat share` shares, in the window of the user who shares it and in those of two guests: all of them
// edit one live copy of a note, whichever was there first, and when the share ends the user's window goes on alone. The
// share is a process of its own (standShare.ts). Needs the built page (npm run build) and a Chrome.
import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { Page } from "playwright-core";
import { CTRL, END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";
import type { Place, Shares } from "./standShare.ts";

const NOTE = "# Shared\n\nalpha line\n\nmiddle line\n\nbeta line\n\nlast line\n";
const MOD = CTRL === "⌘" ? "Meta" : "Control";
const only = skip || (process.platform === "win32" && "a share's door is a Unix socket");

async function setup() {
  const tmp = tempDir("mlc-host-"),
    before = process.env.PAPERBOAT_RUNTIME_DIR;
  process.env.PAPERBOAT_RUNTIME_DIR = path.join(tmp, "run");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_shared", name: "lab" }),
    file = path.join(hub, "a.md");
  fs.writeFileSync(file, NOTE);
  fs.writeFileSync(path.join(hub, "b.md"), "# Other\n\nother line\n");
  const app = await startApp(hub, { tmp });
  const errors: string[] = [],
    refused: string[] = [],
    running = new Set<ChildProcess>();
  const open = async (url: string, at = "?open=a.md", line = "beta line", doc = ".pm-doc") => {
    const page = await (await app.browser.newContext()).newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("response", (r) => {
      const { pathname } = new URL(r.url());
      if (r.status() >= 400 && r.status() !== 409 && pathname.includes("/api/live/"))
        refused.push(`${r.status()} ${pathname}`);
    });
    await page.goto(url + at);
    await page.locator(doc).getByText(line).waitFor();
    return page;
  };
  return {
    hub,
    file,
    errors,
    refused,
    open,
    /** Where that window is. */
    url: app.url,
    /** The window of the user who shares. */
    own: () => open(app.url),
    /** Shares the hub; `end` with SIGTERM or SIGKILL. */
    async share(...names: string[]) {
      const child = spawn(process.execPath, [fileURLToPath(new URL("standShare.ts", import.meta.url)), hub, ...names], {
        stdio: ["ignore", "pipe", "inherit"],
      });
      running.add(child);
      const lines = createInterface(child.stdout),
        places: Place["place"][] = [];
      const [first] = await once(lines, "line", { signal: AbortSignal.timeout(20_000) });
      lines.on("line", (l) => places.push((JSON.parse(l) as Place).place));
      const { guests } = JSON.parse(first) as Shares;
      return {
        guests,
        places,
        /** The user who shares opens their link and joins (standShare.ts). */
        join: () => void child.kill("SIGUSR2"),
        async end(how: "SIGTERM" | "SIGKILL" = "SIGTERM") {
          const gone = once(child, "exit");
          child.kill(how);
          await gone;
          running.delete(child);
        },
      };
    },
    async close() {
      for (const child of running) child.kill("SIGKILL");
      await app.close();
      if (before === undefined) delete process.env.PAPERBOAT_RUNTIME_DIR;
      else process.env.PAPERBOAT_RUNTIME_DIR = before;
    },
  };
}

async function at(page: Page, line: string) {
  await page.locator(".pm-doc").getByText(line).click();
  await page.keyboard.press(END);
}
const type = (page: Page, text: string, delay = 15) => page.keyboard.type(text, { delay });
/** What the page shows of the note, a block a line. */
const text = (page: Page) =>
  page.locator(".pm-doc").evaluate((d) =>
    [...d.children]
      .map((c) => c.textContent)
      .filter((t) => t)
      .join("\n"),
  );
/** Waits until every page shows the note as its file has it, with each of `words` once. */
async function same(file: string, pages: Page[], words: string[], ms = 15_000) {
  const end = Date.now() + ms;
  for (;;) {
    const disk = fs.readFileSync(file, "utf8"),
      want = disk.replace(/^# /, "").split("\n").filter(Boolean).join("\n"),
      seen = await Promise.all(pages.map(text)),
      ok = seen.every((s) => s === want) && words.every((w) => disk.split(w).length === 2);
    if (ok) return disk;
    if (Date.now() > end) assert.fail(JSON.stringify({ words, want, seen }, null, 1));
    await new Promise((r) => setTimeout(r, 100));
  }
}
const caretOf = (page: Page, name: string) =>
  page.locator(`.peer-caret[data-name="${name}"]`).waitFor({ state: "attached", timeout: 10_000 });
const joined = (page: Page) => page.waitForResponse((r) => r.url().endsWith("/api/live/join") && r.status() === 200);
/** `n` words of `who`, no two alike. */
const wordsOf = (who: string, n: number) => Array.from({ length: n }, (_, i) => `${who}${String(i).padStart(2, "0")}`);

test("a shared hub's own window and two guests write in one note at once, each with their name", {
  skip: only,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const share = await t.share("Ada", "Bo"),
      own = await t.own(),
      [ada, bo] = await Promise.all(share.guests.map((g) => t.open(g)));
    const [m, a, b] = ["m", "a", "b"].map((who) => wordsOf(who, 12));
    await at(own, "middle line");
    await at(ada, "beta line");
    await at(bo, "middle line");
    await Promise.all([type(own, ` ${m.join(" ")}`), type(ada, ` ${a.join(" ")}`), type(bo, ` ${b.join(" ")}`)]);
    // the two in one line may stand between each other's letters: Ada's words are whole in any case
    await same(t.file, [own, ada, bo], a);
    for (const page of [ada, bo]) await caretOf(page, "Mara Lind");
    for (const name of ["Ada", "Bo"]) await caretOf(own, name);

    // Ctrl Z in the own window takes back its own words, no guest's
    await at(own, "alpha line");
    await type(own, " mine");
    await same(t.file, [own, ada, bo], ["alpha line mine", ...a]);
    await own.keyboard.press(`${MOD}+z`);
    await waitForFile(t.file, (s) => !s.includes("mine"));
    await same(t.file, [own, ada, bo], a);

    assert.deepEqual(t.refused, []);
    // the hub's list of people: which file shows, and that the window has gone
    assert.deepEqual({ ...share.places.at(-1), window: "" }, { app: "malachite", window: "", path: "a.md" });
    await own.goto("about:blank");
    for (let i = 0; i < 50 && !share.places.at(-1)!.leave; i++) await ada.waitForTimeout(100);
    assert.equal(share.places.at(-1)!.leave, "1");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a hub shared while its own window is open: what is typed there goes on in the same editor, and the guests have it", {
  skip: only,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const own = await t.own(),
      words = wordsOf("m", 150);
    await own.locator(".pm-doc").evaluate((d) => ((d as HTMLElement & { first?: boolean }).first = true));
    await at(own, "middle line");
    const live = joined(own),
      typed = type(own, ` ${words.join(" ")}`, 12);
    const share = await t.share("Ada"),
      ada = await t.open(share.guests[0]);
    await live;
    await at(ada, "beta line");
    await type(ada, " from Ada");
    await typed;
    await same(t.file, [own, ada], [` ${words.join(" ")}\n`, "beta line from Ada"]);
    assert.ok(await own.locator(".pm-doc").evaluate((d) => (d as HTMLElement & { first?: boolean }).first));
    assert.equal(await own.getByRole("dialog").count(), 0);
    // another note, opened while the hub is shared
    await own.goto(`${new URL(own.url()).origin}/?open=b.md`);
    await at(own, "other line");
    await type(own, " too");
    await waitForFile(path.join(t.hub, "b.md"), "# Other\n\nother line too\n");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

// The share calls the sharing user's windows "Host" until their link makes them a person of the hub.
test("the window of the user who shares goes on in the note when they join the hub by their link", {
  skip: only,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const share = await t.share("Ada"),
      own = await t.own(),
      ada = await t.open(share.guests[0]!);
    await at(own, "middle line");
    await type(own, " before");
    await same(t.file, [own, ada], ["middle line before"]);
    await caretOf(ada, "Mara Lind");
    share.join();
    // the window answers each sign of life of the share: by the second, it has been asked as who it is now
    for (let i = 0; i < 2; i++)
      assert.equal((await own.waitForResponse((r) => r.url().endsWith("/api/live/here"))).status(), 200);
    await type(own, " after");
    await own.keyboard.press(`${MOD}+s`);
    await same(t.file, [own, ada], ["middle line before after"]);
    await caretOf(ada, "Mara");
    assert.deepEqual(t.refused, []);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

for (const how of ["SIGTERM", "SIGKILL"] as const)
  test(`in Edit source no letter is lost as the share begins and ${how === "SIGTERM" ? "stops" : "is killed"}`, {
    skip: only,
    timeout: 90_000,
  }, async () => {
    const t = await setup();
    try {
      const own = await t.own(),
        words = wordsOf("m", 250),
        source = own.locator(".note .cm-content");
      await own.keyboard.press(`${MOD}+k`);
      await own.keyboard.type("Edit source");
      await own.keyboard.press("Enter");
      await source.getByText("middle line").click();
      await own.keyboard.press(END);
      const live = joined(own),
        typed = type(own, ` ${words.join(" ")}`, 12),
        share = await t.share("Ada");
      await live;
      await t.open(share.guests[0], "?open=b.md", "other line");
      await share.end(how);
      await typed;
      await waitForFile(t.file, NOTE.replace("middle line", `middle line ${words.join(" ")}`));
      assert.equal(await own.getByRole("dialog").count(), 0);

      // read-only while a guest has the note open, and only then
      const again = joined(own),
        second = await t.share("Bo");
      await again;
      await t.open(second.guests[0], "?open=a.md", "beta line");
      await own.locator('.note .cm-content[aria-readonly="true"]').waitFor();
      await second.end(how);
      await own.locator('.note .cm-content:not([aria-readonly="true"])').waitFor();
      await own.keyboard.type(" free");
      await waitForFile(t.file, (s) => s.includes(`${words.at(-1)} free\n`));
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  });

for (const how of ["SIGTERM", "SIGKILL"] as const)
  test(`the share ${how === "SIGTERM" ? "stops" : "is killed"} while its user types: no word is lost, and the window goes on alone`, {
    skip: only,
    timeout: 120_000,
  }, async () => {
    const t = await setup();
    try {
      const first = await t.share("Ada"),
        own = await t.own(),
        ada = await t.open(first.guests[0]),
        words = wordsOf("m", 200);
      await at(ada, "beta line");
      await type(ada, " from Ada");
      await same(t.file, [own, ada], ["beta line from Ada"]);
      await at(own, "middle line");
      const typed = type(own, ` ${words.join(" ")}`, 12);
      await own.waitForTimeout(2500);
      await first.end(how);
      await typed;
      await same(t.file, [own], [` ${words.join(" ")}\n`, "beta line from Ada"]);
      assert.equal(await own.getByRole("dialog").count(), 0);
      // alone, as in any hub: Ctrl Z and a program's change
      await at(own, "alpha line");
      await type(own, " alone");
      await waitForFile(t.file, (s) => s.includes("alpha line alone"));
      await own.keyboard.press(`${MOD}+z`);
      await waitForFile(t.file, (s) => !s.includes("alone"));
      fs.writeFileSync(t.file, fs.readFileSync(t.file, "utf8").replace("last line", "last line changed"));
      await own.locator(".pm-doc").getByText("last line changed").waitFor();

      // and with others again, the caret on a new line that no file has yet
      await at(own, "alpha line");
      await own.keyboard.press("Enter");
      const live = joined(own),
        second = await t.share("Bo"),
        bo = await t.open(second.guests[0]);
      await live;
      await at(bo, "last line changed");
      await Promise.all([type(own, "a new line"), type(bo, " by Bo")]);
      await same(t.file, [own, bo], ["alpha line\n\na new line\n\n", "last line changed by Bo"]);
      assert.deepEqual(t.errors, []);
    } finally {
      await t.close();
    }
  });

test("Keep mine in a shared hub: whoever's line it replaced is told, the owner's window and a guest's", {
  skip: only,
  timeout: 120_000,
}, async () => {
  const t = await setup();
  try {
    const code = path.join(t.hub, "fit.py");
    fs.writeFileSync(code, "a = 1\nb = 2\nc = 3\n");
    const share = await t.share("Ada", "Bo"),
      file = (url: string) => t.open(url, "?open=fit.py", "c = 3", ".cm-content"),
      own = await file(t.url),
      [ada, bo] = await Promise.all(share.guests.map(file));
    const told = (page: Page) => page.locator(".toast", { hasText: "Your changes to fit.py were replaced" });
    /** `asks` and `loses` type at the end of `line`; `asks`, whose save waits, is asked and keeps theirs. */
    const keepMine = async (asks: Page, loses: Page, line: string, word: string) => {
      for (const page of [asks, loses]) {
        await page.locator(".cm-content").getByText(line).click();
        await page.keyboard.press(END);
      }
      let waits = true;
      await asks.route("**/api/note?path=*", async (r) => {
        if (waits && r.request().method() === "PUT") await new Promise((done) => setTimeout(done, 2500));
        await r.continue();
      });
      await Promise.all([type(asks, ` # ${word} kept`), type(loses, ` # ${word} lost`)]);
      await asks
        .getByRole("dialog", { name: "fit.py changed on disk" })
        .getByRole("button", { name: "Keep mine" })
        .click();
      waits = false;
      await waitForFile(code, (s) => s.includes(`# ${word} kept`) && !s.includes(`# ${word} lost`), 10_000);
      await told(loses).waitFor();
      assert.equal(await told(asks).count(), 0, "not the one who pressed it");
      await told(loses).getByRole("button", { name: "Show them" }).click();
      const restore = loses.getByRole("dialog", { name: /^Restore fit\.py as it was/ });
      await restore.getByText(`# ${word} lost`).waitFor();
      await loses.keyboard.press("Escape");
      await restore.waitFor({ state: "detached" });
      for (const page of [asks, loses]) await page.locator(".cm-content").getByText(`# ${word} kept`).waitFor();
    };
    await keepMine(ada, bo, "b = 2", "guest");
    assert.equal(await told(own).count(), 0, "the owner wrote nothing there");
    await keepMine(ada, own, "c = 3", "owner");
    await keepMine(own, ada, "a = 1", "shared");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a note renamed in the shared hub's own window: what a guest types next is in the renamed one", {
  skip: only,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const share = await t.share("Ada"),
      own = await t.own(),
      ada = await t.open(share.guests[0]),
      to = path.join(t.hub, "Tank.md");
    await at(ada, "beta line");
    await type(ada, " before");
    await same(t.file, [own, ada], ["beta line before"]);
    const r = await own.evaluate(async () => {
      const headers = { "content-type": "application/json" };
      return (await fetch("/api/move", { method: "POST", headers, body: '{"from":"a.md","to":"Tank.md"}' })).status;
    });
    assert.equal(r, 200);
    await type(ada, " and after");
    await at(own, "alpha line");
    await type(own, " mine");
    await waitForFile(to, (s) => s.includes("beta line before and after") && s.includes("alpha line mine"), 15_000);
    await same(to, [own, ada], ["beta line before and after", "alpha line mine"]);
    assert.equal(fs.existsSync(t.file), false);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});
