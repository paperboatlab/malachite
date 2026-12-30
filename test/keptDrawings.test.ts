// A drawing not yet saved (client/keptDrawings.ts), drawn in a note or in the file's own tab: it stays while other files
// show, is there again with its tab marked, and is asked about before the tab or the window goes. Nothing writes it by
// itself. Needs the build (dist/) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Locator, Page } from "playwright-core";
import { toSvg } from "../shared/diagram.ts";
import { CTRL, makeHub, skip, startApp, tempDir, TOLD, waitForFile } from "./browser.ts";

const MOD = CTRL === "⌘" ? "Meta" : "Control";
const drawing = (text: string) =>
  toSvg({ shapes: [{ id: "n1", kind: "box", x: 0, y: 0, w: 120, h: 44, text }], arrows: [] });

async function rig(init?: string) {
  const tmp = tempDir("mlc-kept-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_kept", name: "Furuta Lab" });
  const note = path.join(hub, "a.md"),
    d = path.join(hub, "d.diagram.svg");
  fs.writeFileSync(note, "# Balance\n\n![Diagram](d.diagram.svg)\n\nbeta line\n");
  fs.writeFileSync(path.join(hub, "b.md"), "# Other\n\ngamma line\n");
  fs.writeFileSync(d, drawing("Tank"));
  const app = await startApp(hub, { tmp });
  const page = await (await app.browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  if (init) await page.addInitScript(init);
  await page.goto(`${app.url}?open=a.md`);
  await page.locator(".pm-doc .dg-fig").waitFor();
  return { ...app, hub, note, d, page, errors, read: () => fs.readFileSync(d, "utf8") };
}

const row = (page: Page, name: string) =>
  page.getByRole("treeitem", { name: new RegExp(`^${name.replaceAll(".", "\\.")}`) });
/** In a kept tab. */
const open = (page: Page, name: string) => row(page, name).dblclick();
const toB = async (page: Page) => {
  await open(page, "b.md");
  await page.locator(".pm-doc").getByText("gamma line").waitFor();
};
const tab = (page: Page, file: string) =>
  page.locator(`[role="tablist"][aria-label="Open notes"] [role="tab"][title="${file}"]`);
const marked = (page: Page, file: string) => tab(page, file).locator(".editor-tab-dirty").count();
const closeTab = (page: Page, file: string) =>
  tab(page, file)
    .getByRole("button", { name: /^Close/ })
    .click();
const question = (page: Page) => page.getByRole("dialog", { name: "Save changes to d.diagram.svg?" });
const answer = (page: Page, key: string) =>
  question(page)
    .getByRole("button", { name: new RegExp(`^${key}( Esc)?$`) })
    .click();
const inNote = (page: Page) => page.locator(".pm-doc .dg-surf");
const inTab = (page: Page) => page.locator(".dg-file .dg-surf");
const shapes = (surf: Locator) => surf.locator(".dg-t");
const asks = (page: Page) =>
  page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
const done = (page: Page) => page.getByRole("button", { name: /^Done\s*Esc$/ }).click();
const edit = async (page: Page) => {
  await page.locator(".pm-doc .dg-fig").getByRole("button", { name: "Edit" }).click();
  await inNote(page).locator(".react-flow__node").first().waitFor();
};
async function rewrite(page: Page, surf: Locator, text: string) {
  await surf.locator(".react-flow__node").first().waitFor();
  await page.waitForTimeout(400); // a user's pace: the kit's undo takes a step once the canvas has settled
  await surf.locator(".react-flow__node").first().dblclick();
  await page.keyboard.press(`${MOD}+a`);
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
  await surf.getByText(text).waitFor();
  await page.waitForTimeout(400);
}
const says = async (surf: Locator, text: string) => {
  await surf.getByText(text).waitFor({ timeout: 10_000 });
  assert.deepEqual(await shapes(surf).allTextContents(), [text]);
};
/** The server asked from the page. */
const post = (page: Page, url: string, body: object) =>
  page.evaluate(
    async ([url, body]) => {
      const headers = { "content-type": "application/json" };
      return (await fetch(url, { method: "POST", headers, body })).status;
    },
    [url, JSON.stringify(body)],
  );

test("a drawing drawn on in a note is there when the note shows again, its tab marked, until Done", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  const { page } = t;
  try {
    await edit(page);
    assert.equal(await marked(page, "a.md"), 0, "opened, nothing drawn");
    await rewrite(page, inNote(page), "Pump");
    await tab(page, "a.md").locator(".editor-tab-dirty").waitFor();
    await page.locator(".crumb .row-end > span").getByText("not saved", { exact: true }).waitFor();
    await toB(page);
    assert.equal(await marked(page, "a.md"), 1);
    assert.equal(await marked(page, "b.md"), 0);
    await page.waitForTimeout(1200); // past any autosave
    assert.equal(t.read(), drawing("Tank"), "not written by itself");
    await tab(page, "a.md").click();
    await says(inNote(page), "Pump");
    // Undo goes on from there, and back at the file's drawing there is nothing left to save
    await inNote(page).focus();
    await page.keyboard.press(`${MOD}+z`);
    await says(inNote(page), "Tank");
    await tab(page, "a.md").locator(".editor-tab-dirty").waitFor({ state: "detached" });
    await page.keyboard.press(`${MOD}+Shift+z`);
    await says(inNote(page), "Pump");
    await tab(page, "a.md").locator(".editor-tab-dirty").waitFor();
    await done(page);
    await waitForFile(t.d, (s) => s.includes(">Pump<"), 10_000);
    await tab(page, "a.md").locator(".editor-tab-dirty").waitFor({ state: "detached" });
    assert.equal(await asks(page), false);
    // Cancel drops it
    await edit(page);
    await rewrite(page, inNote(page), "Valve");
    await inNote(page).getByRole("button", { name: "Cancel", exact: true }).click();
    await page.locator(".pm-doc .dg-fig").waitFor();
    assert.equal(await marked(page, "a.md"), 0);
    await edit(page);
    await says(inNote(page), "Pump");
    assert.equal(await inNote(page).getByRole("button", { name: "Undo" }).isDisabled(), true, "nor does Undo have it");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("closing the tab of a note with a drawing not saved asks: Cancel, Don't save, Save", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  const { page } = t;
  try {
    await edit(page);
    await rewrite(page, inNote(page), "Pump");
    await toB(page);
    await closeTab(page, "a.md");
    await answer(page, "Cancel");
    await tab(page, "a.md").waitFor();
    await closeTab(page, "a.md");
    await answer(page, "Don't save");
    await tab(page, "a.md").waitFor({ state: "detached" });
    assert.equal(t.read(), drawing("Tank"));
    await open(page, "a.md");
    await page.locator(".pm-doc .dg-fig").waitFor();
    assert.equal(await inNote(page).count(), 0, "dropped: the picture again");
    await edit(page);
    await rewrite(page, inNote(page), "Valve");
    await closeTab(page, "a.md"); // the shown one
    await answer(page, "Save");
    await waitForFile(t.d, (s) => s.includes(">Valve<"), 10_000);
    await tab(page, "a.md").waitFor({ state: "detached" });
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("closing the window asks while a drawing isn't saved; a Paperboat window names it and saves it", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig(TOLD);
  const { page } = t;
  const named = () => page.evaluate(() => (window as unknown as { named?: string[] }).named);
  try {
    await edit(page);
    assert.equal(await asks(page), false);
    await rewrite(page, inNote(page), "Pump");
    await toB(page);
    assert.equal(await asks(page), true);
    assert.deepEqual(await named(), ["d.diagram.svg"]);
    await page.evaluate(() => (window as unknown as { saveNamed: () => Promise<unknown> }).saveNamed());
    await waitForFile(t.d, (s) => s.includes(">Pump<"), 10_000);
    await page.waitForFunction(() => (window as unknown as { named: string[] }).named.length === 0);
    assert.equal(await asks(page), false);
    assert.equal(await marked(page, "a.md"), 0);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Close hub asks of a drawing not saved; saved from a question, its open editor goes on from there", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig(TOLD);
  const { page } = t;
  try {
    await edit(page);
    await rewrite(page, inNote(page), "Pump");
    // saved by a Paperboat window's question while the editor shows: Done later writes over that, not refused
    await page.evaluate(() => (window as unknown as { saveNamed: () => Promise<unknown> }).saveNamed());
    await waitForFile(t.d, (s) => s.includes(">Pump<"), 10_000);
    await rewrite(page, inNote(page), "Valve");
    await done(page);
    await waitForFile(t.d, (s) => s.includes(">Valve<"), 10_000);
    await edit(page);
    await rewrite(page, inNote(page), "Motor");
    await toB(page);
    await page.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
    await page.getByRole("menuitem", { name: /^Close hub/ }).click();
    await answer(page, "Cancel");
    await tab(page, "a.md").waitFor();
    assert.equal(t.read().includes(">Valve<"), true);
    await page.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
    await page.getByRole("menuitem", { name: /^Close hub/ }).click();
    await answer(page, "Save");
    await waitForFile(t.d, (s) => s.includes(">Motor<"), 10_000);
    await tab(page, "a.md").waitFor({ state: "detached" });
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a drawing's own tab keeps what isn't saved too, marks it and asks; a note that shows the file goes on with it", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  const { page } = t;
  try {
    // in the preview tab, which the next look would take
    await row(page, "d.diagram.svg").click();
    await rewrite(page, inTab(page), "Pump");
    await tab(page, "d.diagram.svg").locator(".editor-tab-dirty").waitFor();
    await row(page, "b.md").click();
    await page.locator(".pm-doc").getByText("gamma line").waitFor();
    assert.equal(await marked(page, "d.diagram.svg"), 1, "its tab stays");
    await tab(page, "d.diagram.svg").click();
    await says(inTab(page), "Pump");
    // the note shows the picture as the file has it; Edit there goes on with what was drawn
    await tab(page, "a.md").click();
    await edit(page);
    await says(inNote(page), "Pump");
    // one of the two tabs holds it still: no question for the other
    await rewrite(page, inNote(page), "Valve");
    await closeTab(page, "d.diagram.svg");
    await tab(page, "d.diagram.svg").waitFor({ state: "detached" });
    assert.equal(await question(page).count(), 0);
    await open(page, "d.diagram.svg");
    await says(inTab(page), "Valve");
    await rewrite(page, inTab(page), "Motor");
    await open(page, "b.md");
    await closeTab(page, "d.diagram.svg");
    await answer(page, "Cancel");
    await tab(page, "d.diagram.svg").click();
    await says(inTab(page), "Motor");
    await inTab(page).getByRole("button", { name: /^Save/ }).click();
    await waitForFile(t.d, (s) => s.includes(">Motor<"), 10_000);
    await tab(page, "d.diagram.svg").locator(".editor-tab-dirty").waitFor({ state: "detached" });
    assert.equal(await asks(page), false);
    await closeTab(page, "d.diagram.svg");
    await tab(page, "d.diagram.svg").waitFor({ state: "detached" });
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a kept drawing goes on under its file's new name; trashed meanwhile, Save asks for a name", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  const { page, hub } = t;
  try {
    await edit(page);
    await rewrite(page, inNote(page), "Pump");
    await toB(page);
    assert.equal(await post(page, "/api/move", { from: "d.diagram.svg", to: "e.diagram.svg" }), 200);
    await row(page, "e.diagram.svg").waitFor();
    await waitForFile(t.note, (s) => s.includes("e.diagram.svg"), 10_000); // the note's link follows
    await tab(page, "a.md").click();
    await says(inNote(page), "Pump");
    await inNote(page).getByText("e.diagram.svg").waitFor();
    await toB(page);
    assert.equal(await post(page, "/api/trash", { path: "e.diagram.svg" }), 200);
    await row(page, "e.diagram.svg").waitFor({ state: "detached" });
    await closeTab(page, "a.md");
    const asked = page.getByRole("dialog", { name: "Save changes to e.diagram.svg?" });
    await asked.getByRole("button", { name: "Save", exact: true }).click();
    const name = page.getByRole("dialog", { name: "Save as" });
    await name.getByRole("textbox").fill("f.diagram.svg");
    await name.getByRole("button", { name: "Save", exact: true }).click();
    await waitForFile(path.join(hub, "f.diagram.svg"), (s) => s.includes(">Pump<"), 10_000);
    await tab(page, "a.md").waitFor({ state: "detached" });
    assert.ok(!fs.existsSync(path.join(hub, "e.diagram.svg")), "what is in the trash isn't made again");
    assert.equal(await asks(page), false);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a new drawing not written yet is kept too", { skip, timeout: 90_000 }, async () => {
  const t = await rig();
  const { page, hub } = t;
  const made = path.join(hub, "diagrams", "a-1.diagram.svg");
  try {
    await page.locator(".pm-doc").getByText("beta line").click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("/");
    await page.locator(".search.line").waitFor();
    await page.keyboard.type("diagram");
    await page.keyboard.press("Enter");
    const surf = page.locator(".pm-doc .dg-surf");
    await surf.getByRole("button", { name: "Three steps" }).click();
    await surf.locator(".dg-n").nth(2).waitFor();
    await toB(page);
    assert.equal(await marked(page, "a.md"), 1);
    assert.ok(!fs.existsSync(made), "not written by itself");
    await tab(page, "a.md").click();
    await surf.locator(".dg-n").nth(2).waitFor();
    await toB(page);
    await closeTab(page, "a.md");
    await page
      .getByRole("dialog", { name: "Save changes to a-1.diagram.svg?" })
      .getByRole("button", { name: "Save", exact: true })
      .click();
    await waitForFile(made, (s) => s.includes(">Check<"), 10_000);
    await tab(page, "a.md").waitFor({ state: "detached" });
    await open(page, "a.md");
    await page.locator(".pm-doc .dg-fig img").nth(1).waitFor();
    assert.equal(await surf.count(), 0, "written: its picture");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

const changed = (page: Page, file = "d.diagram.svg") => page.getByRole("dialog", { name: `${file} changed on disk` });
const pick = (page: Page, key: string, file?: string) =>
  changed(page, file)
    .getByRole("button", { name: new RegExp(`^${key}( Esc)?$`) })
    .click();
/** What each version of the drawing holds. */
const versions = (page: Page) =>
  page.evaluate(async () => {
    const get = async (url: string) => (await fetch(url)).json();
    const { versions } = await get("/api/versions?path=d.diagram.svg");
    return Promise.all(
      (versions as { id: string }[]).map(
        async (v) => (await get(`/api/version-diff?path=d.diagram.svg&id=${v.id}`)).before as string,
      ),
    );
  });

test("a file somebody else changed is asked about at Done, as a note's: Not now, Keep mine, theirs in versions", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  const { page } = t;
  try {
    await edit(page);
    await rewrite(page, inNote(page), "Pump");
    fs.writeFileSync(t.d, drawing("Fan"));
    await done(page);
    await changed(page).waitFor();
    await pick(page, "Not now");
    await changed(page).waitFor({ state: "detached" });
    assert.equal(t.read(), drawing("Fan"), "nothing written");
    await says(inNote(page), "Pump");
    assert.equal(await marked(page, "a.md"), 1);
    await done(page);
    await pick(page, "Keep mine");
    await waitForFile(t.d, (s) => s.includes(">Pump<"), 10_000);
    await page.locator(".pm-doc .dg-fig").waitFor();
    await tab(page, "a.md").locator(".editor-tab-dirty").waitFor({ state: "detached" });
    assert.ok((await versions(page)).includes(drawing("Fan")), "theirs is a version");
    assert.equal(await asks(page), false);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Keep mine over a drawing: the window that drew it is told", { skip, timeout: 90_000 }, async () => {
  const t = await rig();
  const { page } = t;
  try {
    const other = await (await t.browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    other.on("pageerror", (e) => t.errors.push(String(e)));
    await other.goto(`${t.url}?open=a.md`);
    await other.locator(".pm-doc .dg-fig").waitFor();
    await edit(page);
    await rewrite(page, inNote(page), "Pump");
    await edit(other);
    await rewrite(other, inNote(other), "Fan");
    await done(other);
    await waitForFile(t.d, (s) => s.includes(">Fan<"), 10_000);
    await done(page);
    await pick(page, "Keep mine");
    await waitForFile(t.d, (s) => s.includes(">Pump<"), 10_000);
    const toast = other.locator(".toast", { hasText: "Your changes to d.diagram.svg were replaced" });
    await toast.getByRole("button", { name: "Show them" }).click();
    await other.getByRole("dialog", { name: /^Restore d\.diagram\.svg as it was/ }).waitFor();
    assert.equal(await page.locator(".toast", { hasText: "were replaced" }).count(), 0);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Load from disk takes their drawing, yours one Undo back; with nothing drawn, Done just takes theirs", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig();
  const { page } = t;
  try {
    await edit(page);
    await rewrite(page, inNote(page), "Pump");
    fs.writeFileSync(t.d, drawing("Fan"));
    await done(page);
    await pick(page, "Load from disk");
    await page.locator(".pm-doc .dg-fig").waitFor();
    await tab(page, "a.md").locator(".editor-tab-dirty").waitFor({ state: "detached" });
    assert.equal(t.read(), drawing("Fan"));
    await edit(page);
    await says(inNote(page), "Fan");
    await page.waitForTimeout(400);
    await inNote(page).getByRole("button", { name: "Undo" }).click();
    await says(inNote(page), "Pump");
    await tab(page, "a.md").locator(".editor-tab-dirty").waitFor();
    await inNote(page).getByRole("button", { name: "Cancel", exact: true }).click();
    await edit(page);
    await says(inNote(page), "Fan");
    // nothing drawn: a question about nothing is none
    fs.writeFileSync(t.d, drawing("Belt"));
    await done(page);
    await page.locator(".pm-doc .dg-fig").waitFor();
    assert.equal(await changed(page).count(), 0);
    assert.equal(t.read(), drawing("Belt"));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("the drawing's own tab asks at Save, and so does Save in the window's question", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await rig(TOLD);
  const { page } = t;
  const save = () => inTab(page).getByRole("button", { name: /^Save/ }).click();
  try {
    await open(page, "d.diagram.svg");
    await rewrite(page, inTab(page), "Pump");
    fs.writeFileSync(t.d, drawing("Fan"));
    await save();
    await pick(page, "Load from disk");
    await says(inTab(page), "Fan");
    await tab(page, "d.diagram.svg").locator(".editor-tab-dirty").waitFor({ state: "detached" });
    await page.waitForTimeout(400);
    await inTab(page).getByRole("button", { name: "Undo" }).click();
    await says(inTab(page), "Pump");
    await tab(page, "d.diagram.svg").locator(".editor-tab-dirty").waitFor();
    await save();
    await waitForFile(t.d, (s) => s.includes(">Pump<"), 10_000);
    await tab(page, "d.diagram.svg").locator(".editor-tab-dirty").waitFor({ state: "detached" });
    assert.equal(await changed(page).count(), 0, "theirs was taken: no question of it again");

    // closing the tab: Save, and the question of the file; nothing closes until both are answered
    await rewrite(page, inTab(page), "Motor");
    fs.writeFileSync(t.d, drawing("Belt"));
    await closeTab(page, "d.diagram.svg");
    await answer(page, "Save");
    await pick(page, "Not now");
    assert.equal(await marked(page, "d.diagram.svg"), 1);
    assert.equal(t.read(), drawing("Belt"));
    // a Paperboat window is told why it isn't saved
    const why = await page.evaluate(() =>
      (window as unknown as { saveNamed: () => Promise<unknown> }).saveNamed().then(
        () => "saved",
        (e: Error) => e.message,
      ),
    );
    assert.equal(why, "d.diagram.svg changed on disk");
    await pick(page, "Keep mine");
    await waitForFile(t.d, (s) => s.includes(">Motor<"), 10_000);
    await tab(page, "d.diagram.svg").locator(".editor-tab-dirty").waitFor({ state: "detached" });
    await says(inTab(page), "Motor");
    assert.ok((await versions(page)).includes(drawing("Belt")));
    await closeTab(page, "d.diagram.svg");
    await tab(page, "d.diagram.svg").waitFor({ state: "detached" });
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a new drawing whose file was made meanwhile is asked about too", { skip, timeout: 90_000 }, async () => {
  const t = await rig();
  const { page, hub } = t;
  const made = path.join(hub, "diagrams", "a-1.diagram.svg");
  try {
    await page.locator(".pm-doc").getByText("beta line").click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("/");
    await page.locator(".search.line").waitFor();
    await page.keyboard.type("diagram");
    await page.keyboard.press("Enter");
    const surf = page.locator(".pm-doc .dg-surf");
    await surf.getByRole("button", { name: "Three steps" }).click();
    await surf.locator(".dg-n").nth(2).waitFor();
    fs.mkdirSync(path.dirname(made), { recursive: true });
    fs.writeFileSync(made, drawing("Fan"));
    await done(page);
    await changed(page, "a-1.diagram.svg").waitFor();
    assert.equal(fs.readFileSync(made, "utf8"), drawing("Fan"), "nothing written");
    await pick(page, "Load from disk", "a-1.diagram.svg");
    await page.locator(".pm-doc .dg-fig img").nth(1).waitFor();
    assert.equal(await surf.count(), 0);
    assert.equal(fs.readFileSync(made, "utf8"), drawing("Fan"));
    await tab(page, "a.md").locator(".editor-tab-dirty").waitFor({ state: "detached" }); // the note's own line saved
    assert.equal(await asks(page), false);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});
