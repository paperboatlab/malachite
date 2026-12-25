// A sealed note that another program changed says so on its page, and Restore leaves a sealed note as it is: asked for
// by its name it is refused, of a folder or the hub it stays. Only the text that was sealed comes back over a change.
// The browser part needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { History } from "../server/history.ts";
import { Hub } from "../server/hub.ts";
import { intact, parse } from "../server/note.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

const NOTE = "---\nid: n_1\n---\n# Run 4\n\nThe arm reached 178°.\n";

/** A hub with a version before the seal of run.md, one after it, and one with run.md and log.md changed since by
 *  another program. Returns the versions' ids and the text that was sealed. */
function sealedHub(tmp: string) {
  const root = makeHub(path.join(tmp, "hub"), { id: "h_sealed", name: "Furuta Lab" }),
    was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  try {
    const hub = new Hub(root),
      history = new History(hub),
      put = (f: string, text: string) => fs.writeFileSync(path.join(root, f), text);
    put("run.md", NOTE);
    put("log.md", "one\n");
    const before = history.save()!;
    hub.seal("run.md");
    const sealed = hub.read("run.md"),
      after = history.save()!;
    put("run.md", sealed.replace("178", "181"));
    put("log.md", "two\n");
    history.save();
    return { hub, history, before, after, sealed, put };
  } finally {
    if (was === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = was;
  }
}

test("a note is the one that was sealed until its body changes, however its lines end", () => {
  const { hub, put } = sealedHub(tempDir("mlc-intact-"));
  assert.equal(intact(parse(hub.read("run.md"))), false, "another program changed it");
  for (const text of [NOTE.replaceAll("\n", "\r\n"), `\uFEFF${NOTE}`, "# No end", "words\n---\nmore\n", ""]) {
    put("t.md", text);
    hub.seal("t.md");
    assert.equal(intact(parse(hub.read("t.md"))), true, JSON.stringify(text));
  }
});

test("Restore leaves a sealed note as it is, and brings back only the text that was sealed", async () => {
  const { hub, history, before, after, sealed } = sealedHub(tempDir("mlc-sealed-")),
    changed = sealed.replace("178", "181");
  assert.deepEqual(
    (await history.diffSummary(before)).map((f) => [f.path, f.sealed]),
    [
      ["log.md", undefined],
      ["run.md", "stays"],
    ],
  );
  assert.throws(() => history.restore(before, "run.md"), { id: "malachite.msg.note-sealed" });
  assert.equal(hub.read("run.md"), changed);
  // the whole hub: the other files as they were, the sealed note stays
  history.restore(before);
  assert.deepEqual([hub.read("log.md"), hub.read("run.md")], ["one\n", changed]);
  // what was sealed, over the change; then no older one over that either
  assert.equal((await history.diffSummary(after, "run.md"))[0].sealed, "back");
  history.restore(after, "run.md");
  assert.equal(hub.read("run.md"), sealed);
  assert.throws(() => history.restore(before, "run.md"), { id: "malachite.msg.note-sealed" });
});

test("in the page: a sealed note changed by another program says so, and Restore says what stays", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mlc-sealedui-"),
    { hub, sealed, put } = sealedHub(tmp),
    { browser, url, close } = await startApp(hub.root, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1300, height: 900 } })).newPage(),
      notice = page.getByText("This note changed after it was sealed.");
    await page.goto(`${url}?open=run.md`);
    await notice.waitFor();
    put("run.md", sealed); // the sealed text again: nothing to say
    await notice.waitFor({ state: "detached" });
    put("run.md", sealed.replace("178", "181"));
    await notice.waitFor();
    const panel = page.locator('.panel[aria-label="Links"]');
    // its link shows the versions of this note, in a window too narrow for the panel beside the note as well
    await panel.getByRole("radio", { name: "Whole hub" }).click();
    await page.setViewportSize({ width: 640, height: 900 });
    await page.locator('.panel.hidden[aria-label="Links"]').waitFor();
    await page.getByRole("button", { name: "Versions", exact: true }).click();
    await page.locator('.panel.overlay[aria-label="Links"]').waitFor();
    await panel.getByText("Versions", { exact: true }).waitFor();
    assert.equal(await panel.getByRole("radio", { name: "This note" }).isChecked(), true);
    await page.setViewportSize({ width: 1300, height: 900 });
    // the version from before the seal: this note alone, then the hub
    const dialog = page.getByRole("dialog"),
      restore = dialog.getByRole("button", { name: "Restore this version" }),
      oldest = async () => {
        const more = panel.getByRole("button", { name: /rapid edits/ });
        if ((await more.count()) && (await more.getAttribute("aria-expanded")) === "false") await more.click();
        await panel
          .locator(".ver")
          .last()
          .getByRole("button", { name: /^Restore/ })
          .click();
      };
    await oldest();
    await dialog.getByText("This note is sealed. It stays as it is.").waitFor();
    assert.equal(await restore.isDisabled(), true);
    await page.keyboard.press("Escape");
    await panel.getByRole("radio", { name: "Whole hub" }).click();
    await oldest();
    await dialog.getByText("1 sealed note stays as it is.").waitFor();
    const rows = dialog.getByRole("listitem");
    assert.deepEqual(
      (await rows.allInnerTexts()).map((t) => t.split(/\s+/)),
      [
        ["log.md", "modified", "+1", "-1"],
        ["run.md", "sealed"],
      ],
    );
    await rows.filter({ hasText: "run.md" }).click(); // its difference is still there to read
    await dialog.locator(".restore-diff").getByText("181").waitFor();
    await restore.click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(fs.readFileSync(path.join(hub.root, "log.md"), "utf8"), "one\n");
    assert.equal(fs.readFileSync(path.join(hub.root, "run.md"), "utf8"), sealed.replace("178", "181"));
    // the text that was sealed: the dialog says what it is, and Restore brings it back
    await panel.getByRole("radio", { name: "This note" }).click();
    // the panel draws nothing until this note's list is read: the switch stands on it once the rows are there
    await panel.getByRole("radio", { name: "This note", checked: true }).waitFor();
    const more = panel.getByRole("button", { name: /rapid edits/ });
    if ((await more.count()) && (await more.getAttribute("aria-expanded")) === "false") await more.click();
    const count = await panel.locator(".ver").count();
    for (let i = 0; i < count; i++) {
      const key = panel.locator(".ver").nth(i).getByRole("button", { name: "Restore", exact: true });
      if (!(await key.count())) continue;
      await key.click();
      // the note under the difference is there before the version's answer is: wait for the answer
      await dialog.locator(".restore-diff-note").waitFor();
      await dialog.getByText("Looking at what changed…").waitFor({ state: "detached" });
      if (await dialog.getByText("This is the text that was sealed.").count()) break;
      await page.keyboard.press("Escape");
    }
    await restore.click();
    await notice.waitFor({ state: "detached" });
    assert.equal(fs.readFileSync(path.join(hub.root, "run.md"), "utf8"), sealed);
  } finally {
    await close();
  }
});

test("in the page: a sealed note changed by another program has its version at once, so Restore is there", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mlc-sealednow-"),
    { hub, history, sealed, put } = sealedHub(tmp);
  put("run.md", sealed); // as it was sealed, and in a version so
  history.save();
  const { browser, url, close } = await startApp(hub.root, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1300, height: 900 } })).newPage(),
      doc = page.locator(".pm-doc"),
      panel = page.locator('.panel[aria-label="Links"]'),
      dialog = page.getByRole("dialog");
    await page.goto(`${url}?open=run.md`);
    await doc.getByRole("heading", { name: "Run 4" }).waitFor();
    put("run.md", sealed.replace("178", "181"));
    // the notice leads to Versions right away: no waiting for the files to be still
    await page.getByRole("status").getByRole("button", { name: "Versions" }).click();
    const more = panel.getByRole("button", { name: /rapid edits/ }); // versions made close together fold into one row
    await more.click();
    await panel.getByRole("button", { name: "Restore", exact: true }).first().click({ timeout: 10_000 });
    await dialog.getByText("This is the text that was sealed.").waitFor();
    await dialog.getByRole("button", { name: "Restore this version" }).click();
    await page.getByText("This note changed after it was sealed.").waitFor({ state: "detached" });
    assert.equal(fs.readFileSync(path.join(hub.root, "run.md"), "utf8"), sealed);
  } finally {
    await close();
  }
});

test("in the page: a hub without history says that the note changed, and names no versions", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mlc-sealednogit-"),
    { hub } = sealedHub(tmp),
    PATH = process.env.PATH;
  process.env.PATH = tmp; // no Git here
  const { browser, url, close } = await startApp(hub.root, { tmp }).finally(() => {
    process.env.PATH = PATH;
  });
  try {
    const page = await browser.newPage();
    await page.goto(`${url}?open=run.md`);
    const notice = page.getByRole("status").filter({ hasText: "changed after" });
    await notice.waitFor();
    assert.equal((await notice.innerText()).trim(), "This note changed after it was sealed.");
  } finally {
    await close();
  }
});
