// Export… on a note's slides (server/slidesExport.ts, client/SlidesExport.tsx): one HTML page or one PDF, each slide at
// its shape's size with its blocks where the window laid them. It is greyed while something doesn't fit; a guest
// downloads what is made, and an example takes no file. Needs the built page and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import type { Page } from "playwright-core";
import { launched } from "../server/hub.ts";
import { cellHash } from "../server/note.ts";
import { readCode, spoken } from "../server/shareCode.ts";
import { makeHub, openNotch, PAPERBOAT_WINDOW, skip, startApp, tempDir } from "./browser.ts";

const PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#3e7a64"/></svg>';
const SWING = `t,angle\n${Array.from({ length: 101 }, (_, i) => `${i / 50},${Math.cos(i / 8).toFixed(4)}`).join("\n")}\n`;
/** A tetrahedron. */
const ARM = `solid t
${["0 0 0, 0 10 0, 10 0 0", "0 0 0, 10 0 0, 0 0 10", "0 0 0, 0 0 10, 0 10 0", "10 0 0, 0 10 0, 0 0 10"]
  .map(
    (f) =>
      `facet normal 0 0 0\nouter loop\n${f
        .split(", ")
        .map((v) => `vertex ${v}`)
        .join("\n")}\nendloop\nendfacet`,
  )
  .join("\n")}
endsolid t
`;
/** A cell that ran: its output is saved beside the note, under the note's id. */
const RAN = "step = 2";
const TALK = `---\nid: n_talk\n---\n${[
  "# The talk with g and y",
  "## Rig\n\nA motor and an arm, see [the lab][l].\n\n![the rig](rig.svg)",
  "## Logged\n\n![[swing.csv]]",
  `## Part\n\n![[arm.stl]]\n\n\`\`\`julia\nK = [10, 1] # ${"one long line ".repeat(8)}\n\`\`\`\n\n\`\`\`julia\n${RAN}\n\`\`\`\n\n[l]: https://paperboatlab.org`,
].join("\n\n---\n\n")}\n`;
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

function hubIn(hub: string, talk = TALK) {
  makeHub(hub, { id: "h_slideexport", name: "Export" });
  for (const [name, text] of Object.entries({
    "Talk.md": talk,
    "rig.svg": PICTURE,
    "swing.csv": SWING,
    "arm.stl": ARM,
  }))
    fs.writeFileSync(path.join(hub, name), text);
  const out = path.join(hub, ".paperboat", "out", "n_talk"),
    hash = cellHash("julia", RAN);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(
    path.join(out, `${hash}.json`),
    JSON.stringify({ state: "done", hash, outputs: [{ type: "stream", name: "stdout", text: "step is 2\n" }] }),
  );
}

const window_ = (page: Page) => page.getByRole("dialog", { name: "Export the slides" });
const exportKey = (page: Page) =>
  page.getByRole("group", { name: "Note controls" }).getByRole("button", { name: "Export…" });

/** Talk.md as slides, `n` of them, in the window. */
async function slides(page: Page, url: string, n: number) {
  await page.goto(`${url}?open=Talk.md`);
  await page.locator(".note .edit.blocks .pm-doc").waitFor();
  await page
    .locator(".crumb")
    .getByRole("button", { name: /^Slides/ })
    .click();
  await page
    .locator(".slides > .slide")
    .nth(n - 1)
    .waitFor();
}

/** The Export the slides window, on a kind. */
async function ask(page: Page, kind: "PDF" | "HTML") {
  await openNotch(page);
  await exportKey(page).click();
  await window_(page).getByRole("navigation", { name: "Kinds of export" }).getByRole("button", { name: kind }).click();
}

/** The row of Ctrl K that exports the slides. */
async function command(page: Page) {
  await page.keyboard.press("Control+k");
  await page.keyboard.type("export slides");
  const row = page.locator("#pb-search-list [role=option]", { hasText: "Export slides as PDF…" }).first();
  await row.waitFor();
  return row;
}

/** Each slide's blocks, top to bottom, as parts of the slide: left, top, width, height. */
const stand = (page: Page, of: string) =>
  page.evaluate(
    (of) =>
      [...document.querySelectorAll(of)].map((slide) => {
        const f = slide.getBoundingClientRect();
        return [...slide.querySelectorAll(".slide-block")]
          .map((b) => {
            const r = b.getBoundingClientRect();
            return [(r.x - f.x) / f.width, (r.y - f.y) / f.height, r.width / f.width, r.height / f.height];
          })
          .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      }),
    of,
  );

function near(a: number[][][], b: number[][][]) {
  assert.deepEqual(
    a.map((s) => s.length),
    b.map((s) => s.length),
  );
  const off = a.flatMap((s, i) => s.flatMap((r, j) => r.map((v, k) => Math.abs(v - b[i][j][k]))));
  assert.ok(Math.max(...off) < 0.01, `${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
}

test("Export… puts the slides into the hub as one page, and as a PDF of a sheet each", {
  skip,
  timeout: 180_000,
}, async () => {
  const tmp = tempDir("malachite-slide-export-"),
    hub = path.join(tmp, "hub");
  hubIn(hub);
  const { browser, url, close } = await startApp(hub, { tmp, args: GL });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Chrome's own page.pdf stands in for Electron's printToPDF
    await page.exposeFunction("printSheet", async () =>
      (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString("base64"),
    );
    await page.addInitScript(`${PAPERBOAT_WINDOW}
      window.paperboatWindow.printPdf = async (ready) => {
        if ((await ready()) === false) return null;
        return Uint8Array.from(atob(await window.printSheet()), (c) => c.charCodeAt(0));
      };`);
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    assert.equal(
      await page.evaluate(async () => {
        const body = JSON.stringify({ footer: "Furuta lab", number: true });
        const r = await fetch("/api/slides?path=Talk.md", {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body,
        });
        return r.status;
      }),
      200,
    );
    await slides(page, url, 4);
    await page.locator(".slides .slide-foot", { hasText: "Furuta lab" }).first().waitFor();
    await page.locator(".slides .uplot").first().waitFor();
    // the rows a title takes are settled once its font is there
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForTimeout(500);

    // the page, under the note's name and beside it
    await ask(page, "HTML");
    assert.equal(await window_(page).getByRole("textbox", { name: "Name" }).inputValue(), "Talk");
    await window_(page).getByRole("button", { name: "Export", exact: true }).click();
    await page.getByText(/Exported the slides of .* as HTML/).waitFor({ timeout: 60_000 });
    const made = path.join(hub, "Talk.html");
    assert.ok(fs.existsSync(made));
    // read now: every editor has come, and each block has the rows its own takes
    const on = await stand(page, ".slides > .slide");

    // opened from the disk, with nothing fetched
    const out = await browser.newPage({ viewport: { width: 1280, height: 860 } }),
      fetched: string[] = [];
    out.on("pageerror", (e) => errors.push(e.message));
    out.on("request", (r) => !/^(file|data|blob):/.test(r.url()) && fetched.push(r.url()));
    await out.goto(pathToFileURL(made).href);
    const sections = out.locator(".slides-out > .slide");
    await sections.nth(3).waitFor();
    assert.equal(await sections.count(), 4);
    near(on, await stand(out, ".slides-out > .slide"));
    // the single-line H1 stays in 1 row in exported HTML too (centred at row 4 on a title slide)
    const h1 = sections.first().locator(".slide-block.heading");
    assert.equal(await h1.evaluate((el) => el.style.gridArea), "4 / 1 / span 1 / span 12");
    assert.ok(
      await h1.evaluate((el) => el.querySelector("h1")!.offsetHeight <= el.clientHeight + 1),
      "H1 fits inside 1 row in HTML export",
    );
    // a slide of headings alone has no foot; the others say the footer and their number
    assert.deepEqual(
      await sections.evaluateAll((s) =>
        s.map((x) => x.querySelector<HTMLElement>(".slide-foot")?.innerText.replace(/\s+/g, " ") ?? ""),
      ),
      ["", "Furuta lab 2", "Furuta lab 3", "Furuta lab 4"],
    );
    // a link defined on another slide is a link
    assert.equal(
      await sections.nth(1).locator('a[href="https://paperboatlab.org"]', { hasText: "the lab" }).count(),
      1,
    );
    assert.equal(
      await sections
        .nth(1)
        .locator("img")
        .evaluate((i: HTMLImageElement) => i.naturalWidth),
      400,
    );
    // a plot and a part are drawn live as they come near the screen
    await sections.nth(2).scrollIntoViewIfNeeded();
    await sections.nth(2).locator(".uplot").first().waitFor();
    // as on the slides: no line round the plot, and its bar only under the pointer
    const bar = sections.nth(2).locator(".pb-tile .pb-tile-foot").first();
    const shown = () => bar.evaluate((e) => getComputedStyle(e).opacity);
    await out.mouse.move(2, 2);
    assert.equal(await shown(), "0");
    await sections.nth(2).locator(".u-over").hover();
    await out.waitForFunction((e) => getComputedStyle(e!).opacity === "1", await bar.elementHandle());
    await sections.nth(3).scrollIntoViewIfNeeded();
    await sections.nth(3).locator("[data-mesh] canvas").first().waitFor({ timeout: 30_000 });
    // a line of code too long for its room is broken, not cut
    const code = sections.nth(3).locator("pre").first();
    assert.ok(await code.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    // as on the slide: in the window's colours, on grey with its corners, and no chip over it
    assert.ok(await code.locator("span[class]").count());
    assert.notEqual(await code.evaluate((e) => getComputedStyle(e).backgroundColor), "rgba(0, 0, 0, 0)");
    assert.notEqual(await code.evaluate((e) => getComputedStyle(e).borderTopLeftRadius), "0px");
    // one that ran: its code over its output, in one frame
    const ran = sections.nth(3).locator(".cell.static:not(.runcard)");
    assert.equal(await ran.locator("> .chd").isVisible(), false);
    assert.equal((await ran.locator("> .out").innerText()).trim(), "step is 2");
    assert.equal(await ran.evaluate((e) => getComputedStyle(e).borderTopStyle), "solid");
    assert.deepEqual(fetched, []);
    await out.close();

    // there is a file of that name now: the key says so
    await ask(page, "HTML");
    await window_(page).getByRole("button", { name: "Replace" }).waitFor();
    // a PDF, into a folder
    await window_(page)
      .getByRole("navigation", { name: "Kinds of export" })
      .getByRole("button", { name: "PDF" })
      .click();
    await window_(page).getByRole("textbox", { name: "Folder" }).fill("out");
    await window_(page).getByRole("button", { name: "Export", exact: true }).click();
    await page.getByText(/Exported the slides of .* as PDF/).waitFor({ timeout: 60_000 });
    const pdf = fs.readFileSync(path.join(hub, "out", "Talk.pdf")).toString("latin1");
    assert.equal(pdf.slice(0, 5), "%PDF-");
    assert.equal(pdf.match(/\/Type\s*\/Page(?![s\w])/g)?.length, 4, "a sheet each");
    // 1280 by 720 CSS pixels
    for (const m of pdf.matchAll(/\/MediaBox\s*\[([^\]]*)\]/g)) {
      const [, , w, h] = m[1].trim().split(/\s+/).map(Number);
      assert.ok(Math.abs(w - 960) < 1 && Math.abs(h - 540) < 1, m[0]);
    }
    // and the window is as it was
    assert.equal(await page.locator(".note-pdf").count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("in a browser the PDF is printed; Export… waits while something doesn't fit", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-slide-export-print-"),
    hub = path.join(tmp, "hub");
  hubIn(hub);
  const { browser, url, close } = await startApp(hub, { tmp, args: GL });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    let paper: { slides: number; beside: number; plots: number; frames: number; shaped: boolean } | undefined;
    await page.exposeFunction("printed", async () => {
      await page.emulateMedia({ media: "print" });
      paper = await page.evaluate(() => {
        const at = document.querySelector(".note-pdf")!;
        const part = at.querySelector<HTMLImageElement>(".mesh-view-paper")!,
          place = part.parentElement!;
        return {
          slides: at.querySelectorAll("main.slides-out > .slide").length,
          beside: [...document.body.children].filter((e) => e !== at && e.getClientRects().length).length,
          // the plot as on the slide: open axes, no frame round it
          plots: at.querySelectorAll("svg.rd-plot").length,
          frames: at.querySelectorAll("svg.rd-plot rect[stroke]").length,
          // and the 3D part's picture of the shape of its place there
          shaped: Math.abs(part.naturalWidth / part.naturalHeight - place.clientWidth / place.clientHeight) < 0.05,
        };
      });
      await page.emulateMedia({ media: null });
    });
    await page.addInitScript(
      `window.print = () => void window.printed().then(() => dispatchEvent(new Event("afterprint")));`,
    );
    // from the note, by the command search: the slides show behind the window, on PDF
    await page.goto(`${url}?open=Talk.md`);
    await page.locator(".note .edit.blocks .pm-doc").waitFor();
    await (await command(page)).click();
    await window_(page).waitFor();
    assert.equal(await page.locator(".slides > .slide").count(), 4);
    // no name or folder to give: the print window asks them
    assert.equal(await window_(page).getByRole("textbox").count(), 0);
    await window_(page).getByRole("button", { name: "Export", exact: true }).click();
    await page.locator(".note-pdf").waitFor({ state: "attached" });
    await page.locator(".note-pdf").waitFor({ state: "detached", timeout: 60_000 });
    assert.deepEqual(paper, { slides: 4, beside: 0, plots: 1, frames: 0, shaped: true });

    // more words than a slide holds: greyed, with what is wrong on it, which stays when the key is pressed
    fs.writeFileSync(
      path.join(hub, "Talk.md"),
      TALK.replace("A motor and an arm", "More words than a slide holds. ".repeat(120)),
    );
    await page.locator(".slides .slide-block.short").first().waitFor();
    await openNotch(page);
    assert.equal(await exportKey(page).getAttribute("aria-disabled"), "true");
    // a greyed key takes no pointer of its own: moved and pressed where it stands
    const at = (await exportKey(page).boundingBox())!,
      middle = [at.x + at.width / 2, at.y + at.height / 2] as const;
    // from another key of the bar, so that the pointer arrives
    await page.getByRole("group", { name: "Note controls" }).getByRole("button", { name: "Slide settings…" }).hover();
    await page.mouse.move(...middle);
    const why = page.getByRole("group", { name: "Problems on the slides" });
    await why.getByText("Before it can be exported").waitFor();
    await page.mouse.click(...middle);
    await page.waitForTimeout(400);
    assert.equal(await window_(page).count(), 0);
    await why.getByRole("button", { name: /^Slide 2: / }).waitFor();
    // and the command says how much there is to look at
    const row = await command(page);
    assert.equal(await row.getAttribute("aria-disabled"), "true");
    assert.equal(await row.getAttribute("title"), "1 to look at first");
  } finally {
    await close();
  }
});

test("a guest's export comes to their computer", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("malachite-slide-export-guest-"),
    hub = path.join(tmp, "hub"),
    NAME = "lab.test";
  hubIn(hub);
  const app = await startApp(hub, {
    tmp,
    share: { at: [{ ip: "127.0.0.2", name: NAME }], cells: false },
    args: [...GL, `--host-resolver-rules=MAP ${NAME} 127.0.0.2`],
  });
  try {
    const url = app.share!.urls()[0],
      guest = await (
        await app.browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true })
      ).newPage();
    await guest.goto(url);
    await guest.getByLabel("Your name").fill("Grace");
    await guest.getByLabel("Code").fill(spoken(readCode(hub)!));
    await guest.getByRole("button", { name: "Open the hub" }).click();
    await guest.locator("header.bar").waitFor();
    await slides(guest, url, 4);
    await ask(guest, "HTML");
    assert.equal(await window_(guest).getByRole("textbox", { name: "Folder" }).count(), 0);
    const [download] = await Promise.all([
      guest.waitForEvent("download"),
      window_(guest).getByRole("button", { name: "Export", exact: true }).click(),
    ]);
    assert.equal(download.suggestedFilename(), "Talk.html");
    assert.match(fs.readFileSync(await download.path(), "utf8"), /<main class="slides-out">/);
    assert.ok(!fs.existsSync(path.join(hub, "Talk.html")), "nothing is written into the hub");
  } finally {
    await app.close();
  }
});

test("an example takes no file: Save asks where its export goes, and a browser downloads it", {
  skip,
  timeout: 180_000,
}, async () => {
  const tmp = tempDir("malachite-slide-export-example-"),
    hub = path.join(tmp, "hub");
  hubIn(hub);
  launched(hub, { PAPERBOAT_EXAMPLE: "malachite/talk" }); // as `paperboat example open` starts the server
  const files = fs.readdirSync(hub).sort();
  const { browser, url, close } = await startApp(hub, { tmp, args: GL });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await page.exposeFunction("printSheet", async () =>
      (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString("base64"),
    );
    await page.addInitScript(`${PAPERBOAT_WINDOW}
      window.paperboatWindow.printPdf = async (ready) => {
        if ((await ready()) === false) return null;
        return Uint8Array.from(atob(await window.printSheet()), (c) => c.charCodeAt(0));
      };
      window.paperboatShell = { pickSave: async (...said) => ((window.said = said), window.to), reveal() {} };`);
    await slides(page, url, 4);
    const said = () => page.evaluate(() => (window as unknown as { said?: unknown }).said);
    const press = async (kind: "PDF" | "HTML", to: string | null) => {
      await page.evaluate((to) => Object.assign(window, { to, said: undefined }), to);
      await ask(page, kind);
      assert.equal(await window_(page).getByRole("textbox", { name: "Folder" }).count(), 0);
      await window_(page).getByRole("button", { name: "Export", exact: true }).click();
      await page.waitForFunction(() => (window as unknown as { said?: unknown }).said);
    };
    for (const kind of ["HTML", "PDF"] as const) {
      const ending = kind.toLowerCase(),
        to = path.join(tmp, `talk.${ending}`);
      // Save given up: nothing is written
      await press(kind, null);
      assert.deepEqual(await said(), [`Talk.${ending}`, [ending], `Export slides as ${kind}`]);
      await page.locator(".note-pdf").waitFor({ state: "detached" });
      assert.ok(!fs.existsSync(to));
      // saved where it says, and the toast says where
      await press(kind, to);
      await page
        .getByText(new RegExp(`Exported the slides of .* as ${kind}`))
        .first()
        .waitFor({ timeout: 60_000 });
      const made = fs.readFileSync(to, "latin1");
      if (kind === "HTML") assert.match(made, /<main class="slides-out">/);
      else assert.equal(made.match(/\/Type\s*\/Page(?![s\w])/g)?.length, 4, "a sheet each");
    }

    // a browser tab has no Save to ask: it downloads, as a guest does
    const tab = await (
      await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true })
    ).newPage();
    await slides(tab, url, 4);
    await ask(tab, "HTML");
    assert.equal(await window_(tab).getByRole("textbox", { name: "Folder" }).count(), 0);
    await window_(tab).getByText("It is downloaded to this computer.").waitFor();
    const [download] = await Promise.all([
      tab.waitForEvent("download"),
      window_(tab).getByRole("button", { name: "Export", exact: true }).click(),
    ]);
    assert.equal(download.suggestedFilename(), "Talk.html");
    assert.deepEqual(fs.readdirSync(hub).sort(), files, "nothing is written into the example");
  } finally {
    await close();
  }
});

test("split bullet and checklist blocks export cleanly as distinct blocks in HTML", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-slide-export-split-"),
    hub = path.join(tmp, "hub");
  const MIXED =
    "---\nid: n_mixed\n---\n# Title\n\n- bullet\n- points\n\n- [ ] check\n- [ ] list\n\n1. enumerated\n2. list\n\n---\n\n## End\n";
  hubIn(hub, MIXED);
  const { browser, url, close } = await startApp(hub, { tmp, args: GL });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await slides(page, url, 2);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const on = await stand(page, ".slides > .slide");
    assert.equal(on[0].length, 4, "H1 + bullet + checklist + enumerated");

    await ask(page, "HTML");
    await window_(page).getByRole("button", { name: "Export", exact: true }).click();
    await page.getByText(/Exported the slides of .* as HTML/).waitFor({ timeout: 60_000 });
    const out = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await out.goto(pathToFileURL(path.join(hub, "Talk.html")).href);
    await out.locator(".slides-out > .slide").nth(1).waitFor();
    near(on, await stand(out, ".slides-out > .slide"));
    const first = out.locator(".slides-out > .slide").first();
    assert.equal(await first.locator(".slide-block").count(), 4);
    assert.equal(await first.locator(".slide-block.text").count(), 3);
    assert.equal(await first.locator('input[type="checkbox"]').count(), 2);
    await out.close();
  } finally {
    await close();
  }
});
