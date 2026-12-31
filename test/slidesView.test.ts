// A note as slides in the window: the key beside Seal…, View and Ctrl K, the notch that changes with it, Back and the
// double click to the note, and words that don't fit said on their slide. Needs the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Locator, Page } from "playwright-core";
import { makeHub, openNotch, skip, startApp, tempDir, waitForFile } from "./browser.ts";

/** A window on a hub of these notes, the first of them open. */
async function windowOn(notes: Record<string, string>, run: (page: Page, hub: string) => Promise<void>) {
  const tmp = tempDir("malachite-slides-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_slides", name: "Slides" });
  for (const [name, text] of Object.entries(notes)) fs.writeFileSync(path.join(hub, name), text);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await page.goto(`${url}?open=${encodeURIComponent(Object.keys(notes)[0])}`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await run(page, hub);
  } finally {
    await close();
  }
}

const key = (page: Page) => page.locator(".crumb").getByRole("button", { name: /^Slides/ });
const dock = (page: Page) => page.getByRole("group", { name: "Note controls" });
const peek = (page: Page) => page.locator(".note .notch-peek");
/** Waits for the notch's resting key to say this. */
const resting = (page: Page, words: RegExp) => peek(page).filter({ hasText: words }).waitFor();
const pick = (page: Page, name: string) =>
  page
    .getByRole("treeitem", { name: new RegExp(`^${name}`) })
    .first()
    .click();

/** A callout's icon's height against the size of the text it stands beside. */
const beside = (icon: Locator) =>
  icon.evaluate((el) => {
    const text = getComputedStyle(el.closest(".pm-doc")!).fontSize;
    return parseFloat(getComputedStyle(el).height) / parseFloat(text);
  });

const TALK =
  "# The talk\n\n---\n\n## Two\n\nsome words\n\n> [!note] Measured\n> on Tuesday\n\n---\n\n## Three\n\nlast words\n\n```python\n1 + 1\n```\n";

test("a note with a separator shows as slides, and the notch changes with them", { skip, timeout: 90_000 }, () =>
  windowOn({ "Plain.md": "# Plain\n\nwords\n", "Talk.md": TALK }, async (page, hub) => {
    // without a separator: greyed, and it says why
    assert.ok(await key(page).isDisabled());
    assert.match((await key(page).getAttribute("title")) ?? "", /^No separator yet: type ---/);

    await pick(page, "Talk");
    await page.locator(".pm-doc h1", { hasText: "The talk" }).waitFor();
    const inNote = await beside(page.locator(".note .edit.blocks .callout-icon"));
    await key(page).click();
    await page.locator(".slide").nth(2).locator(".pm-doc h2", { hasText: "Three" }).waitFor();
    assert.equal(await page.locator(".slide").count(), 3);
    // each page fills its slide: none of the Views page's board padding round it
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".slide")].every((slide) => {
        const on = slide.querySelector(".board-page")!.getBoundingClientRect(),
          s = slide.getBoundingClientRect();
        return Math.abs(on.width - s.width) < 1.5 && Math.abs(on.height - s.height) < 1.5;
      }),
    );
    assert.equal(await page.locator(".note .edit.blocks").count(), 0, "the slides stand in the note's place");
    assert.equal(await page.locator(".slide").nth(1).locator(".slide-block").count(), 3);
    // a callout's icon grows with the slide's text: as large beside it as in the note
    const onSlide = await beside(page.locator(".slide .callout-icon"));
    assert.ok(Math.abs(onSlide - inNote) < 0.05, `the icon is ${onSlide} of the text, ${inNote} in the note`);
    assert.equal(await page.locator(".slide-short").count(), 0);
    // a cell's place on a slide has no frame of its own round the cell's
    const place = await page.locator(".slide-block.cell").evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.borderTopWidth, s.marginTop, s.marginBottom];
    });
    assert.deepEqual(place, ["0px", "0px", "0px"]);
    await resting(page, /1\s*of 3/);

    // the notch: Back, the number, Forward; no words and no text size
    await openNotch(page);
    await dock(page).getByText("1 of 3").waitFor();
    assert.equal(await dock(page).getByRole("group", { name: "Note text size" }).count(), 0);
    assert.doesNotMatch(await dock(page).innerText(), /words?\b/);

    // the number follows the scrolling
    await page.locator(".slides").evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await resting(page, /3\s*of 3/);

    // showing slides is a step of the history: Back goes to the note, Forward to the slides again
    await openNotch(page);
    await dock(page).getByRole("button", { name: "Back", exact: true }).click();
    await page.locator(".note .edit.blocks .pm-doc h1", { hasText: "The talk" }).waitFor();
    await openNotch(page);
    assert.equal(await dock(page).getByRole("group", { name: "Note text size" }).count(), 1);
    await dock(page).getByRole("button", { name: "Forward", exact: true }).click();
    await page.locator(".slide").nth(2).locator(".pm-doc h2").waitFor();

    // a double click on a block goes to its words in the note
    await page.locator(".slide").nth(2).locator(".slide-block", { hasText: "last words" }).dblclick();
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await page.keyboard.type("Then the ");
    await waitForFile(path.join(hub, "Talk.md"), (text) => text.includes("Then the last words"));

    // and the slides say what was typed
    await key(page).click();
    await page.locator(".slide").nth(2).locator(".pm-doc p", { hasText: "Then the last words" }).waitFor();
  }),
);

test("a plot on a slide is drawn on the slide's paper in a dark window", { skip, timeout: 90_000 }, () =>
  windowOn(
    { "Run.md": "# Run\n\n![[run.csv]]\n\n---\n\n## Next\n", "run.csv": "t,angle\n0,1\n1,2\n2,1\n" },
    async (page) => {
      await page.emulateMedia({ colorScheme: "dark" });
      await key(page).click();
      await page.locator(".slide .pb-plot2d .u-over").waitFor();
      // its paper is the slide's (light), not the window's
      await page.waitForFunction(() => {
        const slide = document.querySelector(".slide")!,
          figure = slide.querySelector(".pb-plot2d")!;
        return getComputedStyle(figure).backgroundColor === getComputedStyle(slide).backgroundColor;
      });
    },
  ),
);

test("typing a separator makes a note slides, which View and Ctrl K show", { skip, timeout: 90_000 }, () =>
  windowOn({ "Plain.md": "# Plain\n\nwords\n" }, async (page) => {
    await page.locator(".pm-doc p", { hasText: "words" }).click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("---");
    await page.keyboard.type("after");
    await page.locator(".pm-doc hr").waitFor();
    await key(page).and(page.locator(":enabled")).waitFor();

    const view = async () => {
      await page.getByRole("menubar").getByRole("menuitem", { name: "View", exact: true }).click();
      return page.getByRole("menuitemcheckbox", { name: "Slides" });
    };
    await (await view()).click();
    await page.locator(".slide").nth(1).locator(".pm-doc p", { hasText: "after" }).waitFor();
    // the slides keep their size
    await page.getByRole("menubar").getByRole("menuitem", { name: "View", exact: true }).click();
    assert.equal(await page.getByRole("menuitem", { name: /^Bigger note text/ }).getAttribute("aria-disabled"), "true");
    assert.equal(await page.getByRole("menuitemcheckbox", { name: "Slides" }).getAttribute("aria-checked"), "true");
    await page.getByRole("menuitemcheckbox", { name: "Slides" }).click();
    await page.locator(".note .edit.blocks .pm-doc").waitFor();

    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox").fill("board view");
    await page.locator("#pb-search-list [role=option]", { hasText: "Slides" }).first().click();
    await page.locator(".slide").first().waitFor();
  }),
);

test("words that don't fit are never gone without a sign", { skip, timeout: 90_000 }, () => {
  const many = Array.from({ length: 12 }, (_, i) => `paragraph ${i + 1}`).join("\n\n"),
    long = "word ".repeat(600);
  return windowOn({ "Full.md": `# Many\n\n${many}\n\n---\n\n# One\n\n${long}\n\n---\n\nfits\n` }, async (page) => {
    await key(page).click();
    const short = (n: number) => page.locator(".slide").nth(n).locator(".slide-short");
    await short(0)
      .filter({ hasText: /No room: \d+ blocks not shown/ })
      .waitFor();
    await short(1).filter({ hasText: "No room: 1 block cut off" }).waitFor();
    await page.locator(".slide").nth(2).locator(".pm-doc p").waitFor();
    assert.equal(await short(2).count(), 0);
  });
});

test("twenty slides show", { skip, timeout: 90_000 }, (t) => {
  const note = Array.from({ length: 20 }, (_, i) => `## Slide ${i + 1}\n\n- one\n- two`).join("\n\n---\n\n");
  return windowOn({ "Twenty.md": `${note}\n` }, async (page) => {
    const start = Date.now();
    await key(page).click();
    await page.locator(".slide").nth(19).locator(".pm-doc li").first().waitFor();
    t.diagnostic(`20 slides shown in ${Date.now() - start} ms`);
    assert.equal(await page.locator(".slide .pm-doc").count(), 40);
  });
});

test(
  "single-line H1 fits in one row across aspect ratios and themes, and bullet + checklist stay separate blocks",
  {
    skip,
    timeout: 90_000,
  },
  () =>
    windowOn(
      {
        "Lists.md":
          "# Heading with g and y\n\n- bullet\n- points\n\n- [ ] check\n- [ ] list\n\n1. one\n2. two\n\n---\n\n## End\n",
      },
      async (page) => {
        await key(page).click();
        await page.locator(".slide").first().locator("h1").waitFor();
        await page.evaluate(() => document.fonts.ready);

        for (const ratio of ["16:9", "4:3", "16:10"] as const) {
          for (const background of ["paper", "mint", "dark"] as const) {
            await page.evaluate(
              async (body) => {
                const r = await fetch("/api/slides?path=Lists.md", {
                  method: "PUT",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify(body),
                });
                if (!r.ok) throw new Error(await r.text());
              },
              { ratio, background },
            );
            await page.waitForTimeout(150);
            const check = await page
              .locator(".slide")
              .first()
              .evaluate((s) => {
                const cell = s.querySelector<HTMLElement>(".board-cell")!;
                const block = cell.querySelector<HTMLElement>(".slide-block.heading")!;
                const h1 = block.querySelector<HTMLElement>("h1")!;
                return {
                  gridRow: cell.style.gridRow,
                  short: block.classList.contains("short"),
                  h1Height: h1.offsetHeight,
                  blockHeight: block.clientHeight,
                  blocks: s.querySelectorAll(".slide-block").length,
                  lists: [...s.querySelectorAll(".slide-block.text")].map((b) => b.textContent?.trim()),
                };
              });
            assert.equal(check.gridRow, "1 / span 1", `${ratio} ${background}: H1 should fit in 1 row`);
            assert.equal(check.short, false, `${ratio} ${background}: H1 should not overflow`);
            assert.ok(
              check.h1Height <= check.blockHeight + 1,
              `${ratio} ${background}: H1 height ${check.h1Height} > block height ${check.blockHeight}`,
            );
            assert.equal(check.blocks, 4, `${ratio} ${background}: H1 + bullet + checklist + numbered = 4 blocks`);
            assert.equal(check.lists.length, 3);
          }
        }
      },
    ),
);
