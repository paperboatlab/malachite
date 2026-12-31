// Present: the note's slides one at a time on the whole screen. What is on them is live, ←, → and Space move, Esc and
// leaving full screen end it, and the app's own keys wait meanwhile. A fake paperboatd and runtime (fakes.ts) run the
// cell: they print it. Needs the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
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

    // a plot reads under the pointer
    const over = window_(page).locator(".u-over");
    await over.waitFor();
    const plot = (await over.boundingBox())!;
    await page.mouse.move(plot.x + plot.width / 2, plot.y + plot.height / 2);
    await window_(page).locator(".pb-plot2d-readout", { hasText: "x=" }).waitFor();

    // a cell runs
    await window_(page).getByRole("button", { name: "Previous slide" }).click();
    await shows(page, 3);
    await window_(page).getByRole("button", { name: /^Run/ }).click();
    await window_(page).locator(".out").getByText("fit_one").waitFor();
    assert.equal(evals.length, 1);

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
