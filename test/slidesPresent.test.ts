// Present: the note's slides one at a time on the whole screen. What is on them is live, ←, →, Space, Page Up and Page
// Down move, Esc and leaving full screen end it, and the app's own keys wait meanwhile. Nothing that speaks to the author
// shows, and the pointer and the bar go while nothing moves. A fake paperboatd and runtime (fakes.ts) run the
// cell: they print it. Needs the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Locator, Page } from "playwright-core";
import { makeHub, openNotch, skip, startApp, tempDir } from "./browser.ts";
import { fakeDaemon, fakeRuntime } from "./fakes.ts";

const PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#3e7a64"/></svg>';
const SWING = `t,angle\n${Array.from({ length: 101 }, (_, i) => `${i / 50},${Math.cos(i / 8).toFixed(4)}`).join("\n")}\n`;
const TALK = `${[
  "# The talk",
  "## Rig\n\nA motor and an arm.\n\n![the rig](rig.svg)",
  "## Fit\n\n```python\nfit_one\n```",
  "## Logged\n\n![[swing.csv]]",
].join("\n\n---\n\n")}\n`;

const key = (page: Page) => page.locator(".crumb").getByRole("button", { name: /^Slides/ });
const window_ = (page: Page) => page.getByRole("dialog", { name: "Presentation" });
/** The slide on the screen, once it is the `n`th of 4. */
async function shows(page: Page, n: number) {
  await window_(page).locator(`.slide[data-slide="${n}"]`).waitFor();
  assert.equal(await window_(page).locator(".slide").count(), 1);
  assert.equal(await window_(page).locator(".present-count").innerText(), `${n} of 4`);
}
const present = async (page: Page) => {
  await openNotch(page);
  await page
    .getByRole("group", { name: "Note controls" })
    .getByRole("button", { name: "Present", exact: true })
    .click();
  await window_(page).waitFor();
};

test("Present: one slide on the whole screen, live, moved by its keys, ended by Esc", {
  skip,
  timeout: 150_000,
}, async () => {
  const tmp = tempDir("malachite-slide-present-"),
    hub = path.join(tmp, "hub"),
    ipc = path.join(tmp, "ipc"),
    evals: string[] = [];
  makeHub(hub, { id: "h_slidepresent", name: "Present" });
  for (const [name, text] of Object.entries({ "Talk.md": TALK, "rig.svg": PICTURE, "swing.csv": SWING }))
    fs.writeFileSync(path.join(hub, name), text);
  fs.mkdirSync(ipc);
  const runtime = fakeRuntime(path.join(ipc, "runtime.sock"), evals),
    daemon = fakeDaemon(path.join(tmp, "control.sock"), ipc, { calls: [] });
  const { browser, url, close } = await startApp(hub, { tmp, sock: path.join(tmp, "control.sock") });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    const note = fs.readFileSync(path.join(hub, "Talk.md"), "utf8");

    // from the note, by the command search: the slides show, and the first is presented
    await page.keyboard.press("Control+k");
    await page.keyboard.type("present");
    await page.locator("#pb-search-list [role=option]", { hasText: "Present" }).first().click();
    await window_(page).waitFor();
    await shows(page, 1);

    // the whole window, on black, in the slide's own shape
    const box = (await window_(page).locator(".slide").boundingBox())!;
    assert.ok(Math.abs(box.width - 1280) < 2 && Math.abs(box.height - 720) < 2, JSON.stringify(box));
    assert.equal(await page.evaluate(() => !!document.fullscreenElement), true);

    // the keys under it, its own, and the ends are ends
    await page.keyboard.press("ArrowLeft");
    await shows(page, 1);
    await page.keyboard.press("ArrowRight");
    await shows(page, 2);
    await page.keyboard.press("Space");
    await shows(page, 3);
    await page.keyboard.press("ArrowLeft");
    await shows(page, 2);
    await window_(page).getByRole("button", { name: "Next slide" }).click();
    await shows(page, 3);
    // Space on a key that has the focus presses it, and moves once
    await page.keyboard.press("Space");
    await shows(page, 4);
    assert.equal(await window_(page).getByRole("button", { name: "Next slide" }).isDisabled(), true);
    await page.keyboard.press("ArrowRight");
    await shows(page, 4);

    // a presenter's remote sends Page Up and Page Down
    await page.keyboard.press("PageUp");
    await shows(page, 3);
    await page.keyboard.press("PageDown");
    await shows(page, 4);

    // the pointer and the bar go while nothing moves, and come back with a movement
    const stage = window_(page).locator(".present-stage"),
      bar = window_(page).locator(".present-keys");
    const resting = () => stage.evaluate((el) => el.classList.contains("resting"));
    await page.mouse.move(3, 3);
    await page.waitForFunction(() => document.querySelector(".present-stage.resting"));
    assert.equal(await stage.evaluate((el) => getComputedStyle(el).cursor), "none");
    await page.waitForFunction(() => getComputedStyle(document.querySelector(".present-keys")!).opacity === "0");
    await page.mouse.move(8, 3);
    await page.waitForFunction(() => getComputedStyle(document.querySelector(".present-keys")!).opacity === "1");
    assert.equal(await resting(), false);
    // never while the pointer is on the bar
    await bar.locator(".present-count").hover();
    await page.waitForTimeout(2600);
    assert.equal(await resting(), false);

    // a plot reads under the pointer
    const over = window_(page).locator(".u-over");
    await over.waitFor();
    const plot = (await over.boundingBox())!;
    await page.mouse.move(plot.x + plot.width / 2, plot.y + plot.height / 2);
    await window_(page).locator(".pb-plot2d-readout", { hasText: "x=" }).waitFor();
    // and while it is used the pointer and the bar stay
    await page.waitForTimeout(2600);
    assert.equal(await resting(), false);

    // a cell runs
    await window_(page).getByRole("button", { name: "Previous slide" }).click();
    await shows(page, 3);
    await window_(page).getByRole("button", { name: /^Run/ }).click();
    await window_(page).locator(".out").getByText("fit_one").waitFor();
    assert.equal(evals.length, 1);
    // the keys still move when a key of the slide has the focus, and when that key is gone with its slide
    await window_(page).getByRole("button", { name: /^Run/ }).focus();
    await page.keyboard.press("PageDown");
    await shows(page, 4);
    await page.keyboard.press("PageUp");
    await shows(page, 3);
    await window_(page).getByRole("button", { name: /^Run/ }).focus();
    await page.keyboard.press("ArrowRight");
    await shows(page, 4);
    await page.keyboard.press("ArrowLeft");
    await shows(page, 3);

    // the app's keys wait: no command search, no other view
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(300);
    assert.equal(await page.locator("#pb-search-list").count(), 0);

    // Esc: the slides, at the one the talk ended on, and the screen given back
    await page.keyboard.press("Escape");
    await window_(page).waitFor({ state: "detached" });
    await page.waitForFunction(() => !document.fullscreenElement);
    await page.locator('.slides > .slide[data-slide="3"].current').waitFor();

    // from the slides it starts at the one in the middle; leaving full screen ends it too
    await present(page);
    await shows(page, 3);
    await page.evaluate(() => document.exitFullscreen());
    await window_(page).waitFor({ state: "detached" });

    // its Esc key, for a pointer
    await present(page);
    await window_(page).getByRole("button", { name: "Esc" }).click();
    await window_(page).waitFor({ state: "detached" });

    // from the note it starts at the first slide, not at the one last seen
    await openNotch(page);
    await page.getByRole("group", { name: "Note controls" }).getByRole("button", { name: "Back" }).click();
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await page.keyboard.press("Control+k");
    await page.keyboard.type("present");
    await page.locator("#pb-search-list [role=option]", { hasText: "Present" }).first().click();
    await shows(page, 1);
    await page.keyboard.press("Escape");
    await window_(page).waitFor({ state: "detached" });
    assert.equal(fs.readFileSync(path.join(hub, "Talk.md"), "utf8"), note);
    assert.deepEqual(errors, []);
  } finally {
    await close();
    daemon.close();
    runtime.close();
  }
});

test("Present: nothing that speaks to the author is on the screen", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("malachite-slide-present-marks-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slidemarks", name: "Marks" });
  const long = "More words than a slide holds. ".repeat(120);
  fs.writeFileSync(
    path.join(hub, "Talk.md"),
    `# Marks\n\n---\n\n## Long\n\n${long}\n\n---\n\n## Gone\n\n![[nothing.png]]\n\nSee [[Unwritten]].\n`,
  );
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await key(page).and(page.locator(":enabled")).click();
    const slides = page.locator(".slides > .slide");
    await slides.nth(1).locator(".slide-short").waitFor();
    await slides.nth(2).locator(".embed-card.miss").waitFor();
    const link = (root: Locator) =>
      root
        .locator(".miss", { hasText: "Unwritten" })
        .first()
        .evaluate((el) => getComputedStyle(el).textDecorationStyle);
    assert.equal(await link(slides.nth(2)), "dashed");

    await present(page);
    const shown = window_(page).locator(".slide");
    for (let i = 0; i < 2 && !(await window_(page).locator('.slide[data-slide="2"]').count()); i++)
      await page.keyboard.press("PageDown");
    await window_(page).locator('.slide[data-slide="2"] .slide-block.short').first().waitFor({ state: "attached" });
    assert.equal(await shown.locator(".slide-short").isVisible(), false);
    assert.equal(
      await shown
        .locator(".slide-block.short")
        .first()
        .evaluate((el) => getComputedStyle(el).outlineWidth),
      "0px",
    );
    await page.keyboard.press("PageDown");
    await window_(page).locator('.slide[data-slide="3"]').waitFor();
    await window_(page).locator(".embed-card.miss").waitFor({ state: "attached" });
    assert.equal(await window_(page).locator(".embed-card.miss").isVisible(), false);
    assert.equal(await link(shown), "solid");
  } finally {
    await close();
  }
});
