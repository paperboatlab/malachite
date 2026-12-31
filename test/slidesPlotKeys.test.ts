// A CSV's plot on a slide: the card's open key, which comes under the pointer, never lies over a curve's key, at any of
// the three shapes and with one to ten curves (malachite#923). Needs the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { SLIDE_WIDTHS } from "../shared/slides.ts";
import { makeHub, openNotch, skip, startApp, tempDir } from "./browser.ts";

const NAMES = ["angle", "speed", "torque", "current", "voltage", "power", "error", "target", "load", "heat"];
const csv = (curves: number) =>
  `t,${NAMES.slice(0, curves).join(",")}\n${Array.from({ length: 41 }, (_, i) => `${i / 20},${NAMES.slice(0, curves).map((_n, k) => Math.sin(i / 6 + k).toFixed(3))}`).join("\n")}\n`;
const slide = (page: Page, n: number) => page.locator(".slides > .slide").nth(n);

/** What stands where with the pointer on a plot: the curves' keys in sight, those the open key lies over, whether the
 *  open key is the thing a press at it reaches, and how far it stands out of its card. */
const measure = (page: Page, n: number) =>
  slide(page, n)
    .locator(".embedcard")
    .evaluate((card) => {
      const rect = (e: Element) => e.getBoundingClientRect();
      const end = card.querySelector(".chd > .row-end")!,
        open = rect(end);
      const keys = [...card.querySelectorAll(".pb-plot-signals > :not(.pb-plot-away)")];
      const hit = document.elementFromPoint(open.left + open.width / 2, open.top + open.height / 2);
      return {
        keys: keys.length,
        under: keys
          .filter((k) => {
            const r = rect(k);
            return r.left < open.right && open.left < r.right && r.top < open.bottom && open.top < r.bottom;
          })
          .map((k) => k.textContent),
        reached: end.contains(hit),
        out: Math.max(rect(card).left - open.left, rect(card).top - open.top, open.bottom - rect(card).bottom),
      };
    });

test("the open key of a plot's card on a slide lies over no curve's key", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("malachite-slide-keys-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slidekeys", name: "Slide keys" });
  const counts = NAMES.map((_, i) => i + 1);
  for (const n of counts) fs.writeFileSync(path.join(hub, `c${n}.csv`), csv(n));
  fs.writeFileSync(
    path.join(hub, "Talk.md"),
    `${["# Talk", ...counts.map((n) => `## Curves ${n}\n\n![[c${n}.csv]]`)].join("\n\n---\n\n")}\n`,
  );
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await page
      .locator(".crumb")
      .getByRole("button", { name: /^Slides/ })
      .click();
    await slide(page, 10).waitFor();
    const dialog = page.getByRole("dialog", { name: "Slide settings" });
    for (const [shape, width] of Object.entries(SLIDE_WIDTHS)) {
      await openNotch(page);
      await page.getByRole("group", { name: "Note controls" }).getByRole("button", { name: "Slide settings…" }).click();
      await dialog.getByRole("radio", { name: shape }).click();
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "detached" });
      await page.waitForFunction((of) => {
        const s = document.querySelector(".slides > .slide")!;
        return Math.abs(s.clientWidth / s.clientHeight - of) < 0.01;
      }, width / 720);
      for (const n of counts) {
        const plot = slide(page, n).locator(".u-over");
        await slide(page, n).scrollIntoViewIfNeeded();
        await plot.waitFor();
        await plot.hover();
        await page.waitForFunction((at) => {
          const key = document.querySelectorAll(".slides > .slide")[at].querySelector(".chd .row-end .key")!;
          return getComputedStyle(key).opacity === "1";
        }, n);
        const at = `${shape}, ${n} curves`;
        const seen = await measure(page, n);
        assert.deepEqual(seen.under, [], `${at}: the open key lies over these`);
        assert.equal(seen.keys > 0, n > 1, `${at}: ${seen.keys} keys in sight`);
        assert.ok(seen.reached, `${at}: a press at the open key reaches it`);
        assert.ok(seen.out <= 0, `${at}: the open key stands ${seen.out} px out of its card`);
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});
