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
      ["run.md", true],
    ],
  );
  assert.throws(() => history.restore(before, "run.md"), { id: "malachite.msg.note-sealed" });
  assert.equal(hub.read("run.md"), changed);
  // the whole hub: the other files as they were, the sealed note stays
  history.restore(before);
  assert.deepEqual([hub.read("log.md"), hub.read("run.md")], ["one\n", changed]);
  // what was sealed, over the change; then no older one over that either
  assert.equal((await history.diffSummary(after, "run.md"))[0].sealed, undefined);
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
    // the version from before the seal: this note alone, then the hub
    const panel = page.locator('.panel[aria-label="Links"]'),
      dialog = page.getByRole("dialog"),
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
    assert.match(await dialog.getByRole("listitem").filter({ hasText: "run.md" }).innerText(), /sealed/);
    await restore.click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(fs.readFileSync(path.join(hub.root, "log.md"), "utf8"), "one\n");
    assert.equal(fs.readFileSync(path.join(hub.root, "run.md"), "utf8"), sealed.replace("178", "181"));
  } finally {
    await close();
  }
});
