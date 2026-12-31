// An element added to a note restyles that element, not the window: a `:has()` that names a tag (`:has(> p …)`) made
// Chromium style everything again for each such element, as by each Enter in a long note, and one asking for a to-do's
// box did for each box. A to-do has no bullet all the same, by its item's class, and a drawing with no size of its own
// takes the column. Needs the build and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { CDPSession, Page } from "playwright-core";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

const NOTE = `# Rig

${Array.from({ length: 100 }, (_, i) => `Paragraph ${i + 1}.`).join("\n\n")}

## Tight

- [ ] weigh the cart
- level the rail
  - [x] with the spirit level

## Loose

- [ ] oil the joint

  once it is level

- read the encoder

![The rig](rig.svg)
`;

/** Each list item's own words, and whether it has a bullet. */
const bullets = (page: Page, root: string) =>
  page.locator(`${root} li`).evaluateAll((items) =>
    items.map((li) => {
      const own = li.cloneNode(true) as Element;
      for (const list of own.querySelectorAll("ul")) list.remove();
      return `${getComputedStyle(li).listStyleType === "none" ? "box" : "bullet"} ${own.textContent!.trim().slice(0, 9)}`;
    }),
  );
const WANT = ["box weigh the", "bullet level the", "box with the ", "box oil the j", "bullet read the "];

/** The unsized drawing's figure against the column it stands in. */
async function takesTheColumn(page: Page, root: string) {
  await page.locator(`${root} figure.media.img`).scrollIntoViewIfNeeded(); // a picture loads once it is in sight
  await page.locator(`${root} img.unsized`).waitFor();
  const [figure, column] = await page.locator(`${root} figure.media.img`).evaluate((f) => {
    const column = f.parentElement!,
      { paddingLeft, paddingRight } = getComputedStyle(column);
    return [f.getBoundingClientRect().width, column.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight)];
  });
  assert.ok(column > 300 && figure > column - 2, `${figure} of ${column}`);
}

/** How many elements Chromium restyles for `change`, a script run in the page. */
async function restyled(page: Page, cdp: CDPSession, change: string) {
  let count = 0;
  const on = ({ value }: { value: object[] }) => {
    for (const e of value as { name: string; args?: { elementCount?: number } }[])
      if (e.name === "UpdateLayoutTree") count += e.args?.elementCount ?? 0;
  };
  cdp.on("Tracing.dataCollected", on);
  const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
  await cdp.send("Tracing.start", { traceConfig: { includedCategories: ["devtools.timeline"] } });
  await page.evaluate(`(() => { void document.body.offsetHeight; ${change}; void document.body.offsetHeight; })()`);
  await cdp.send("Tracing.end");
  await done;
  cdp.off("Tracing.dataCollected", on);
  return count;
}

test("a paragraph, an item, a box or a picture added to a long note restyles no more than that", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-added-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_added", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "Rig.md"), NOTE);
  fs.writeFileSync(
    path.join(hub, "rig.svg"),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 30"><rect width="40" height="30" fill="teal"/></svg>\n',
  );
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    await page.goto(`${url}?open=Rig.md`);
    await page.locator(".pm-doc input.pm-check").nth(2).waitFor();
    assert.deepEqual(await bullets(page, ".pm-doc"), WANT);
    await takesTheColumn(page, ".pm-doc");
    await page.waitForTimeout(1000); // the note's own first draw is over

    const cdp = await page.context().newCDPSession(page);
    // the count is one: fifty elements added are fifty styled
    const many = await restyled(
      page,
      cdp,
      `document.body.append(...Array.from({ length: 50 }, () => document.createElement("div")))`,
    );
    assert.ok(many >= 50, `the count counts: ${many}`);
    // the box's class on a span: the kit's own rules still name `input` (paperboat-ui#1000)
    for (const [what, at, html] of [
      ["p", ".pm-doc", "<p></p>"],
      ["li", ".pm-doc ul", "<li></li>"],
      ["loose item with its paragraph", ".pm-doc > ul:last-of-type", "<li><p>one more</p></li>"],
      ["to-do's box", ".pm-doc li p", '<span class="pm-check"></span>'],
      ["img", ".pm-doc", "<img>"],
    ]) {
      const count = await restyled(
        page,
        cdp,
        `const made = document.createElement("template"); made.innerHTML = ${JSON.stringify(html)};
         const el = made.content.firstChild; document.querySelector(${JSON.stringify(at)}).appendChild(el);
         void document.body.offsetHeight; el.remove()`,
      );
      assert.ok(count < 10, `a ${what} added: ${count} elements restyled`);
    }

    await page.goto(`${url}reader/?page=Rig`);
    await page.locator(".reader-doc input.pm-check").nth(2).waitFor();
    assert.deepEqual(await bullets(page, ".reader-doc"), WANT);
    await takesTheColumn(page, ".reader-doc");

    // an item made a to-do by typing loses its bullet, and has it back with the box gone
    await page.goto(`${url}?open=Rig.md`);
    const line = page.locator(".pm-doc li > p", { hasText: "read the encoder" });
    const bullet = () => line.evaluate((p) => getComputedStyle(p.parentElement!).listStyleType);
    await line.click();
    await page.keyboard.press("Home");
    await page.keyboard.type("[ ] ");
    await line.locator("input.pm-check").waitFor();
    assert.equal(await bullet(), "none");
    await page.keyboard.press("Backspace");
    await line.locator("input.pm-check").waitFor({ state: "detached" });
    assert.notEqual(await bullet(), "none");
  } finally {
    await close();
  }
});
