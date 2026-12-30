// What is wrong with a note's slides: a number on the Slides key and its list, the same in the note and on the slides,
// a click to the block, the block marked, and the line gone once repaired. Needs the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const PART =
  "solid p\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 9 0 0\nvertex 0 9 0\nendloop\nendfacet\nendsolid p\n";
const LONG = Array.from({ length: 14 }, (_, i) => `Point ${i + 1} about the grip.`).join("\n\n");
// one paragraph taller than a slide, which stands on it and is cut
const TALL = `The grip holds while the current stays under the limit. `.repeat(40);
const talk = (long: string, rest: string) => `# Grip\n\n---\n\n## Points\n\n${long}\n\n---\n\n${rest}`;
const BROKEN = talk(LONG, `---\n\n## The part\n\n![[gripper.stl]]\n\n---\n\n## Tall\n\n${TALL}\n`);

const key = (page: Page) => page.locator(".crumb").getByRole("button", { name: /^Slides/ });
const number = (page: Page) => key(page).locator(".badge");
const list = (page: Page) => page.getByRole("group", { name: "Problems on the slides" });
/** Waits until the key's number is this; none: null. */
async function counted(page: Page, n: number | null) {
  if (n === null) await number(page).waitFor({ state: "detached" });
  else
    await number(page)
      .filter({ hasText: String(n) })
      .waitFor();
}
const lines = async (page: Page) => {
  await page.mouse.move(5, 5);
  await list(page).waitFor({ state: "detached" });
  await key(page).hover();
  await list(page).waitFor();
  return (await list(page).locator("button").allInnerTexts()).map((t) => t.trim());
};
const EXPECTED = [
  "Slide 2: text doesn't fit",
  "Slide 3 is empty",
  "Slide 4: gripper.stl isn't there",
  "Slide 5: text doesn't fit",
];

test("the Slides key counts what is wrong, lists it, goes there, and lets go once repaired", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-slide-checks-"),
    hub = path.join(tmp, "hub"),
    note = path.join(hub, "Talk.md");
  makeHub(hub, { id: "h_slidechecks", name: "Slide checks" });
  fs.writeFileSync(note, BROKEN);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    const doc = page.locator(".note .edit.blocks .pm-doc");
    await doc.waitFor();

    // counted while the note shows, and listed under the key; a number doesn't grey it
    await counted(page, 4);
    assert.ok(await key(page).isEnabled());
    assert.deepEqual(await lines(page), EXPECTED);
    assert.equal(await page.locator(".slide-measure").count(), 0, "what it measured is taken away");

    // a line goes to its block in the note
    await list(page).getByRole("button", { name: EXPECTED[0] }).click();
    await page.waitForFunction(() => /^Point \d+ about/.test(getSelection()?.anchorNode?.textContent ?? ""));

    // the same on the slides: a paragraph that is cut is marked, blocks left out are said at the foot
    await key(page).click();
    const slide = (n: number) => page.locator(".slide").nth(n - 1);
    await slide(5).locator(".slide-block.short").waitFor();
    await slide(2).getByRole("status").filter({ hasText: "not shown" }).waitFor();
    await counted(page, 4);
    assert.deepEqual(await lines(page), EXPECTED);
    assert.equal(await page.locator(".slide-block.short").count(), 1);

    // a line goes to its slide, the block marked for a moment (the foot's line for one left out)
    await list(page).getByRole("button", { name: EXPECTED[3] }).click();
    await slide(5).locator(".slide-block.text[data-found]").waitFor();
    await slide(5).locator("[data-found]").waitFor({ state: "detached" });
    await key(page).hover();
    await list(page).getByRole("button", { name: EXPECTED[0] }).click();
    await slide(2).locator(".slide-short[data-found]").waitFor();

    // the keyboard: the focus on the key shows the list, Tab goes into it, Escape closes it
    await page.mouse.move(5, 5);
    await list(page).waitFor({ state: "detached" });
    await key(page).focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await list(page).waitFor();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => (document.activeElement as HTMLElement).innerText.trim()), EXPECTED[0]);
    await page.keyboard.press("Escape");
    await list(page).waitFor({ state: "detached" });

    // repaired one by one, the lines go: the file written, then the note rewritten
    fs.writeFileSync(path.join(hub, "gripper.stl"), PART);
    await counted(page, 3);
    assert.deepEqual(await lines(page), [EXPECTED[0], EXPECTED[1], EXPECTED[3]]);
    fs.writeFileSync(note, talk("Points.", "## The part\n\n![[gripper.stl]]\n\n---\n\n## Tall\n\nDone.\n"));
    await counted(page, null);
    assert.equal(await page.locator(".slide-block.short").count(), 0);
    assert.equal(await key(page).getAttribute("title"), "Back to the note");

    // and counted again in the note
    await key(page).click();
    await doc.waitFor();
    fs.writeFileSync(note, BROKEN);
    await counted(page, 3);
    assert.deepEqual(await lines(page), [EXPECTED[0], EXPECTED[1], EXPECTED[3]]);

    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

/** How many sheets and blocks the count has put in the page to measure, from now on. */
const watchMeasuring = (page: Page) =>
  page.evaluate(() => {
    const seen = { sheets: 0, blocks: 0 };
    Object.assign(window, { seen });
    new MutationObserver((all) => {
      for (const m of all)
        for (const n of m.addedNodes as NodeListOf<HTMLElement>) {
          if (n.classList?.contains("slide-measure")) seen.sheets++;
          else if ((m.target as HTMLElement).classList?.contains("slide-measure")) seen.blocks++;
        }
    }).observe(document.body, { childList: true, subtree: true });
  });
const measuringSeen = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: { sheets: number; blocks: number } }).seen);

test("the count measures what changed only, and nothing for a note without a separator", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-slide-count-work-"),
    hub = path.join(tmp, "hub"),
    long = Array.from({ length: 40 }, (_, i) => `Point ${i + 1} about the grip.`);
  makeHub(hub, { id: "h_slidework", name: "Slide work" });
  const parts = [0, 1, 2, 3].map((i) => long.slice(i * 10, i * 10 + 10).join("\n\n"));
  fs.writeFileSync(path.join(hub, "Talk.md"), `${parts.join("\n\n---\n\n")}\n`);
  fs.writeFileSync(path.join(hub, "Plain.md"), `${parts.join("\n\n")}\n`);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const type = async (file: string) => {
      await page.locator(".note .pm-doc").getByText("Point 3 about").click();
      await page.keyboard.press(END);
      await page.keyboard.type(" typed");
      await waitForFile(path.join(hub, file), (s) => s.includes("Point 3 about the grip. typed"));
      // the save has been read again, and the page has stood still long enough for a count
      await page.waitForTimeout(1500);
    };
    await page.goto(`${url}?open=Plain.md`);
    await page.locator(".note .pm-doc").getByText("Point 40 about").waitFor();
    await watchMeasuring(page);
    await type("Plain.md");
    assert.deepEqual(await measuringSeen(page), { sheets: 0, blocks: 0 });

    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .pm-doc").getByText("Point 40 about").waitFor();
    await counted(page, 4);
    await watchMeasuring(page);
    await type("Talk.md");
    const after = await measuringSeen(page);
    assert.ok(after.sheets > 0, "counted again");
    assert.ok(after.blocks <= 3, `${after.blocks} blocks measured for one typed in`);
  } finally {
    await close();
  }
});
