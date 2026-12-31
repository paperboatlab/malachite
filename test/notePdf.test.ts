// Export note as PDF… (Ctrl K): the page Export note as HTML makes, on paper. A Paperboat window makes the PDF of it
// (window.paperboatWindow.printPdf; Chrome's own page.pdf stands in for Electron's printToPDF here) and it is saved where
// the shell's Save asks, or downloaded; a browser, and a Launcher older than that, print the same page. Needs the build
// (scripts/build.ts).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { makeHub, PAPERBOAT_WINDOW, skip, startApp, tempDir } from "./browser.ts";

const F = "```";
const NOTE = `# Rig report

The arm held: $\\theta < 3.3$, see [the lab](https://paperboatlab.org) and [[Method]].

${F}python
def energy(w):
    return 0.5 * w**2
${F}

$$
u = k (E - E_0)
$$

| Name | Value |
| --- | ---: |
| Mass | 0.12 |

![The rig](rig.png)

![[run.csv]]

![[arm.stl]]
`;
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
/** A tetrahedron. */
const STL = `solid t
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

function hubIn(dir: string) {
  makeHub(dir, { id: "h_pdf", name: "Furuta Lab" });
  fs.writeFileSync(path.join(dir, "report.md"), NOTE);
  fs.writeFileSync(path.join(dir, "Method.md"), "# Method\n");
  fs.writeFileSync(path.join(dir, "rig.png"), PNG);
  fs.writeFileSync(path.join(dir, "run.csv"), "t,angle\n0,0\n1,2\n2,1\n3,3\n");
  fs.writeFileSync(path.join(dir, "arm.stl"), STL);
}

const exportPdf = async (page: Page) => {
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("Export note as PDF");
  await page.keyboard.press("Enter");
};

/** What is on the paper, asked while the page is set for print. */
async function onPaper(page: Page) {
  await page.emulateMedia({ media: "print" });
  const seen = await page.evaluate(() => {
    const paper = document.querySelector(".note-pdf")!,
      shown = (e: Element) => e.checkVisibility() && e.getClientRects().length > 0,
      beside = [...document.body.children].filter((e) => e !== paper && shown(e)).map((e) => e.id || e.tagName);
    const picture = (s: string) => {
      const i = paper.querySelector<HTMLImageElement>(s);
      return !!i && shown(i) && i.complete && i.naturalWidth > 0;
    };
    return {
      beside,
      title: document.title,
      text: (paper.querySelector("article") as HTMLElement).innerText,
      formulas: paper.querySelectorAll(".katex").length,
      picture: picture('img[alt="The rig"]'),
      plot: !!paper.querySelector(".csvplot svg") && shown(paper.querySelector(".csvplot svg")!),
      part: picture(".mesh-view-paper"),
      link: !!paper.querySelector('a[href="https://paperboatlab.org"]'),
      // what the sheet itself is painted with, inside its margins and in them
      ground: [document.documentElement, document.body].map((e) => getComputedStyle(e).backgroundColor),
      margins: [...paper.querySelector("style")!.sheet!.cssRules].map((r) =>
        (r as CSSPageRule).style.getPropertyValue("background-color"),
      ),
    };
  });
  await page.emulateMedia({ media: null }); // back to the default, so that page.pdf prints
  return seen;
}

test("in a Paperboat window: a PDF of the note, saved where Save asks", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("malachite-pdf-"),
    dir = path.join(tmp, "hub"),
    to = path.join(tmp, "out", "Rig report.pdf");
  hubIn(dir);
  fs.mkdirSync(path.dirname(to));
  const { browser, url, close } = await startApp(dir, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, acceptDownloads: true });
    const sheets: { seen: Awaited<ReturnType<typeof onPaper>>; pdf: Buffer }[] = [];
    await page.exposeFunction("printSheet", async () => {
      const seen = await onPaper(page),
        pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, printBackground: true });
      sheets.push({ seen, pdf });
      return pdf.toString("base64");
    });
    await page.addInitScript(`${PAPERBOAT_WINDOW}
      window.paperboatWindow.printPdf = async (ready) => {
        if ((await ready()) === false) return null;
        return Uint8Array.from(atob(await window.printSheet()), (c) => c.charCodeAt(0));
      };
      window.paperboatShell = { pickSave: async (...said) => ((window.said = said), window.to), reveal() {} };`);
    await page.goto(`${url}?open=report.md&mode=blocks`);
    await page.locator(".pm-doc", { hasText: "Rig report" }).waitFor();
    const title = await page.title();

    // Save given up: nothing is drawn or written
    await page.evaluate(() => Object.assign(window, { to: null, said: null }));
    await exportPdf(page);
    await page.waitForFunction(() => (window as unknown as { said: unknown }).said);
    assert.deepEqual(await page.evaluate(() => (window as unknown as { said: unknown }).said), [
      "report.pdf",
      ["pdf"],
      "Export note as PDF",
    ]);
    assert.equal(sheets.length, 0);
    assert.equal(await page.locator(".note-pdf").count(), 0);

    await page.evaluate((to) => Object.assign(window, { to }), to);
    await exportPdf(page);
    await page.getByText("Exported report.md as PDF").waitFor({ timeout: 60_000 });
    const [{ seen, pdf }] = sheets;
    assert.deepEqual(seen.beside, [], "the note is all there is on paper");
    assert.equal(seen.title, "report");
    assert.deepEqual(seen.ground, ["rgb(255, 255, 255)", "rgb(255, 255, 255)"], "white sheets");
    assert.deepEqual(seen.margins, ["rgb(255, 255, 255)"], "to their edges");
    for (const words of ["Rig report", "def energy(w):", "Mass", "the lab", "Method"])
      assert.ok(seen.text.includes(words), `${words} is on paper`);
    assert.ok(seen.formulas >= 2, "the formulas are drawn");
    assert.deepEqual(
      { picture: seen.picture, plot: seen.plot, part: seen.part, link: seen.link },
      { picture: true, plot: true, part: true, link: true },
    );
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    assert.ok(pdf.includes("https://paperboatlab.org"), "the web link is in the PDF");
    assert.deepEqual(fs.readFileSync(to), pdf);
    // and the window is as it was
    assert.equal(await page.locator(".note-pdf").count(), 0);
    assert.equal(await page.title(), title);

    // no shell (a remote hub's window): the PDF is downloaded
    await page.evaluate(() => delete (window as unknown as { paperboatShell?: unknown }).paperboatShell);
    const [download] = await Promise.all([page.waitForEvent("download"), exportPdf(page)]);
    assert.equal(download.suggestedFilename(), "report.pdf");
    assert.deepEqual(fs.readFileSync(await download.path()), sheets[1].pdf);
  } finally {
    await close();
  }
});

test("in a browser, and in an older Launcher: the same page, printed", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("malachite-pdf-print-"),
    dir = path.join(tmp, "hub");
  hubIn(dir);
  const { browser, url, close } = await startApp(dir, { tmp });
  try {
    for (const window_ of ["", `${PAPERBOAT_WINDOW} window.paperboatShell = { pickSave: () => { throw 1; } };`]) {
      const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
      let seen: Awaited<ReturnType<typeof onPaper>> | undefined;
      await page.exposeFunction("printed", async () => void (seen = await onPaper(page)));
      await page.addInitScript(`${window_}
        window.print = () => void window.printed().then(() => dispatchEvent(new Event("afterprint")));`);
      await page.goto(`${url}?open=report.md&mode=blocks`);
      await page.locator(".pm-doc", { hasText: "Rig report" }).waitFor();
      const title = await page.title();
      await exportPdf(page);
      await page.locator(".note-pdf").waitFor({ state: "attached" });
      await page.locator(".note-pdf").waitFor({ state: "detached", timeout: 60_000 });
      assert.deepEqual(seen!.beside, []);
      assert.equal(seen!.title, "report"); // the name the print dialog offers
      assert.ok(seen!.picture && seen!.plot && seen!.part && seen!.text.includes("def energy(w):"));
      assert.equal(await page.title(), title);
      await page.close();
    }
  } finally {
    await close();
  }
});

test("a window that draws no 3D is not waited for: the part is printed with its name and size", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-pdf-flat-"),
    dir = path.join(tmp, "hub");
  hubIn(dir);
  const { browser, url, close } = await startApp(dir, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    let seen: Awaited<ReturnType<typeof onPaper>> | undefined;
    await page.exposeFunction("printed", async () => void (seen = await onPaper(page)));
    // as a virtual machine or a remote desktop without WebGL answers
    await page.addInitScript(`const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return /webgl/.test(kind) ? null : get.call(this, kind, ...more); };
      window.print = () => void window.printed().then(() => dispatchEvent(new Event("afterprint")));`);
    await page.goto(`${url}?open=report.md&mode=blocks`);
    await page.locator(".pm-doc", { hasText: "Rig report" }).waitFor();
    const from = Date.now();
    await exportPdf(page);
    await page.locator(".note-pdf").waitFor({ state: "attached" });
    await page.locator(".note-pdf").waitFor({ state: "detached", timeout: 60_000 });
    assert.ok(Date.now() - from < 20_000, `printed after ${Date.now() - from} ms`);
    assert.equal(seen!.part, false);
    assert.match(seen!.text, /arm\.stl[\s\S]*4 triangles/);
  } finally {
    await close();
  }
});

test("POST /api/reader/export-file writes a PDF or a page where Save asked, and nothing else", async () => {
  const tmp = tempDir("malachite-pdf-route-"),
    dir = path.join(tmp, "hub");
  hubIn(dir);
  const was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  const { server } = serve(dir, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const post = async (to: string, body: string, type = "application/pdf") => {
    const r = await fetch(`${base}/api/reader/export-file?to=${encodeURIComponent(to)}`, {
      method: "POST",
      headers: { "content-type": type },
      body,
    });
    return { status: r.status, body: await r.json() };
  };
  try {
    const to = path.join(tmp, "report.pdf"),
      saved = await post(to, "%PDF-1.4\n");
    assert.equal(saved.status, 200);
    assert.equal(saved.body.to, to);
    assert.equal(fs.readFileSync(to, "utf8"), "%PDF-1.4\n");
    const other = path.join(tmp, "other.pdf");
    assert.equal((await post(other, "%PDF-1.4\n", "text/plain")).status, 400); // what a page elsewhere could send
    assert.equal((await post(other, "#!/bin/sh\n")).status, 400);
    assert.equal((await post("relative.pdf", "%PDF-1.4\n")).status, 400);
    assert.equal((await post(path.join(tmp, "x.sh"), "%PDF-1.4\n")).status, 400);
    assert.ok(!fs.existsSync(other) && !fs.existsSync(path.join(tmp, "x.sh")));
    // and a page, the slides': the same, by its ending
    const page = path.join(tmp, "talk.html");
    assert.equal((await post(page, "<!doctype html>\n<p>a talk</p>", "text/plain")).status, 400);
    assert.equal((await post(page, "%PDF-1.4\n", "text/html")).status, 400);
    assert.ok(!fs.existsSync(page));
    assert.equal((await post(page, "<!doctype html>\n<p>a talk</p>", "text/html")).status, 200);
    assert.equal(fs.readFileSync(page, "utf8"), "<!doctype html>\n<p>a talk</p>");
  } finally {
    await new Promise((r) => server.close(r));
    if (was === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = was;
  }
});
