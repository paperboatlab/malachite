// An algorithm block in the app (client/editor/algorithmBlock.ts, malachite#718): drawn as on paper in the note until
// the arrows bring the caret into it, then as it is written (its card is algorithmCard.test.ts's); a link in a step;
// numbered as blocks are added; nothing in the file changes by looking. The exported page has real headings and lists,
// fits a narrow window and prints black on white. Needs the build.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { noteHtml } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { Sessions } from "../server/sessions.ts";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const NOTE = `# Algorithms

Halving finds a zero.

\`\`\`algorithm
Algorithm: Bisection
Input: a function f, a tolerance tol
Output: a zero of f

while b - a > tol
  c <- (a + b) / 2  // the middle
return c  // see [[Solvers]]
\`\`\`

The end.
`;

test("Blocks: an algorithm is drawn until the caret is in it, and the file changes only as it is typed", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-algorithm-"),
    hub = path.join(tmp, "hub"),
    file = path.join(hub, "Algorithms.md");
  makeHub(hub, { id: "h_algorithm", name: "Furuta Lab" });
  fs.writeFileSync(file, NOTE);
  fs.writeFileSync(path.join(hub, "Solvers.md"), "# Solvers\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${url}?open=Algorithms.md&mode=blocks`);
    const doc = page.locator(".pm-doc"),
      block = doc.locator(".pm-algo").first(),
      paper = block.locator(".pm-algo-paper"),
      src = block.locator(".pm-code-src");
    await paper.locator(".algo").waitFor();
    const height = () => src.evaluate((e) => e.getBoundingClientRect().height);
    // drawn: its number, title and numbered lines; the lines as written are not shown, nor told to a screen reader
    assert.match(await paper.locator("h2.algo-title").innerText(), /Algorithm 1\s*Bisection/);
    assert.deepEqual(await paper.locator(".algo-n").allInnerTexts(), ["1", "2", "3"]);
    assert.equal(await height(), 0);
    assert.equal(await src.getAttribute("aria-hidden"), "true");

    // the arrows go into it from the line above and from the line below: as it is written; out again writes nothing
    const above = async () => {
      await doc.getByText("Halving finds a zero.").click();
      await page.keyboard.press(END);
      await page.keyboard.press("ArrowDown");
      await page.waitForFunction(() => document.querySelector(".pm-algo")?.classList.contains("pm-editing"));
    };
    await doc.getByText("The end.").click();
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowUp");
    await page.waitForFunction(() => document.querySelector(".pm-algo")?.classList.contains("pm-editing"));
    await above();
    assert.ok((await height()) > 0);
    assert.equal(await src.getAttribute("aria-hidden"), "false");
    assert.equal(await paper.isVisible(), false);
    assert.equal(await block.locator(".pm-lang").inputValue(), "algorithm");
    await doc.getByText("The end.").click();
    await paper.locator(".algo").waitFor();
    await page.waitForTimeout(600);
    assert.equal(fs.readFileSync(file, "utf8"), NOTE, "looking changes nothing");

    // typed in it: the drawing shows the line as it then is, and the file has it
    await above();
    await page.keyboard.press(END);
    await page.keyboard.type(" of an interval");
    await doc.getByText("The end.").click();
    assert.match(await paper.locator(".algo-title").innerText(), /Bisection of an interval/);
    await waitForFile(file, NOTE.replace("Bisection", "Bisection of an interval"));

    // a block written above it: the numbers go by their place in the note
    await doc.getByText("Halving finds a zero.").click();
    await page.keyboard.press(END);
    await page.keyboard.press("Enter");
    await page.keyboard.type("```"); // a code block, its language then given
    await doc.locator(".pm-code:not(.pm-algo) .pm-lang").fill("algorithm");
    await page.keyboard.press("Enter");
    await page.keyboard.type("x <- 1");
    await doc.getByText("The end.").click();
    await page.waitForFunction(() => document.querySelectorAll(".pm-algo .algo").length === 2);
    assert.deepEqual(await doc.locator(".algo-title b").allInnerTexts(), ["Algorithm 1", "Algorithm 2"]);
    assert.match(await doc.locator(".algo-title").nth(1).innerText(), /Algorithm 2\s*Bisection/);

    // a link in a step is followed
    await doc.locator(".pm-algo a.wl", { hasText: "Solvers" }).click();
    await page.locator('[role="tab"][aria-selected="true"]', { hasText: "Solvers" }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("the arrows go into an algorithm as written right behind a press outside its card", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("malachite-algorithm-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_algorithm", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "Algorithms.md"), NOTE);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${url}?open=Algorithms.md&mode=blocks`);
    const doc = page.locator(".pm-doc"),
      block = doc.locator(".pm-algo");
    await block.locator(".pm-algo-paper .algo").click();
    await page.locator(".pm-ac").waitFor();
    // a slow computer: whatever waits on a timer comes late, behind the next keys
    await page.evaluate(() => {
      const soon = window.setTimeout.bind(window);
      window.setTimeout = ((run: TimerHandler, ms = 0, ...args: unknown[]) =>
        soon(run, ms + 500, ...args)) as typeof window.setTimeout;
    });
    await doc.getByText("The end.").click();
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(800); // what the press left to do is done by now
    assert.equal(await block.evaluate((e) => e.classList.contains("pm-editing")), true);
    assert.equal(await page.locator(".pm-ac").count(), 0);
    await page.keyboard.press(END);
    await page.keyboard.type(" again");
    assert.match((await block.locator("code").textContent())!, /return c {2}\/\/ see \[\[Solvers\]\] again$/);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("an exported note's algorithm: a heading and lists, narrow without sideways scrolling, printed in black", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-algorithm-html-"),
    dir = path.join(tmp, "hub");
  makeHub(dir, { id: "h_algorithmhtml", name: "Furuta Lab" });
  fs.writeFileSync(
    path.join(dir, "Algorithms.md"),
    NOTE.replace("Bisection", "Bisection // halving").replace("a tolerance tol", "a tolerance tol  // above zero"),
  );
  const hub = new Hub(dir),
    index = new Index(hub);
  index.build();
  const sessions = new Sessions(
    hub,
    new Control(path.join(tmp, "none.sock"), false),
    () => {},
    (l, f) => index.resolve(l, f),
  );
  const { html } = await noteHtml({ hub, index, sessions }, "Algorithms.md");
  const out = path.join(tmp, "algorithms.html");
  fs.writeFileSync(out, html);
  const { browser, close } = await startApp(null, { tmp });
  try {
    const context = await browser.newContext({ viewport: { width: 320, height: 700 }, colorScheme: "dark" }),
      page = await context.newPage();
    await page.goto(`file://${out}`);
    const tree = await page.locator(".algo").ariaSnapshot();
    assert.match(tree, /heading "Algorithm 1 Bisection halving" \[level=2\]/);
    assert.match(tree, /- list:\n\s+- listitem:/);
    assert.ok(tree.match(/- list:/g)!.length >= 2, "the steps inside the loop are a list of their own");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    // the ▷ of the title's and the input's remark stands a space behind the last word
    await page.setViewportSize({ width: 900, height: 700 });
    const gaps = await page.locator(".algo :is(.algo-title, .algo-io p):has(.algo-remark)").evaluateAll((lines) =>
      lines.map((line) => {
        const remark = line.querySelector(".algo-remark")!,
          walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT),
          word = document.createRange();
        for (let t = walk.nextNode() as Text | null; t && !remark.contains(t); t = walk.nextNode() as Text | null)
          if (t.data.trim()) {
            word.setStart(t, t.data.trimEnd().length - 1);
            word.setEnd(t, t.data.trimEnd().length);
          }
        return remark.getBoundingClientRect().left - word.getBoundingClientRect().right;
      }),
    );
    assert.equal(gaps.length, 2);
    assert.ok(
      gaps.every((g) => g > 2),
      String(gaps),
    );
    await page.setViewportSize({ width: 320, height: 700 });
    const colours = () =>
      page
        .locator(".algo :is(.algo-title, .algo-n, .algo-text, .algo-remark)")
        .evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).color))]);
    assert.ok(!(await colours()).includes("rgb(0, 0, 0)"), "on screen in dark: light words");
    await page.emulateMedia({ media: "print", colorScheme: "dark" });
    assert.ok(
      (await colours()).every((c) => c === "rgb(0, 0, 0)" || c === "rgb(51, 51, 51)"),
      String(await colours()),
    );
  } finally {
    await close();
  }
});

test("on paper an algorithm is its drawing alone, also with the caret in it or its card open, and a formula the formula", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("malachite-algorithm-"),
    hub = path.join(tmp, "hub");
  makeHub(hub, { id: "h_algorithm", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "Algorithms.md"), `${NOTE}\n$$\nE = m c^2\n$$\n\nAfter it.\n`);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${url}?open=Algorithms.md&mode=blocks`);
    const doc = page.locator(".pm-doc"),
      block = doc.locator(".pm-algo");
    await block.locator(".pm-algo-paper .algo").waitFor();
    await doc.locator(".pm-math .katex").waitFor();
    /** The parts of the two blocks that put something on paper, their frames, and the drawing's title. */
    const onPaper = async () => {
      await page.emulateMedia({ media: "print" });
      const seen = await page.evaluate(() => {
        const painted = (selector: string) => {
          const el = document.querySelector(selector);
          if (!el) return false;
          const range = document.createRange();
          range.selectNodeContents(el);
          return [...range.getClientRects()].some((r) => r.width && r.height);
        };
        return {
          parts: [
            ".pm-algo-paper",
            ".pm-algo .pm-code-head",
            ".pm-algo .pm-code-src",
            ".pm-ac",
            ".pm-algo-edit",
            ".pm-math-block",
            ".pm-math-src",
          ].filter(painted),
          frames: [".pm-algo", ".pm-math"].map((s) => getComputedStyle(document.querySelector(s)!).borderTopWidth),
          title: document.querySelector<HTMLElement>(".pm-algo-paper .algo-title")!.innerText.replace(/\s+/g, " "),
        };
      });
      await page.emulateMedia({ media: "screen" });
      return seen;
    };
    const paper = (title: string) => ({
      parts: [".pm-algo-paper", ".pm-math-block"],
      frames: ["0px", "0px"],
      title,
    });
    await doc.getByText("The end.").click();
    assert.deepEqual(await onPaper(), paper("Algorithm 1 Bisection"), "the caret elsewhere");

    // as it is written, and typed in: paper has the drawing of the lines as they then are
    await doc.getByText("Halving finds a zero.").click();
    await page.keyboard.press(END);
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.querySelector(".pm-algo")?.classList.contains("pm-editing"));
    await page.keyboard.press(END);
    await page.keyboard.type(" again");
    assert.deepEqual(await onPaper(), paper("Algorithm 1 Bisection again"), "the caret in it");

    await doc.getByText("The end.").click();
    await block.locator(".pm-algo-paper .algo").click();
    await page.locator(".pm-ac").waitFor();
    assert.deepEqual(await onPaper(), paper("Algorithm 1 Bisection again"), "its card open");

    await doc.getByText("After it.").click();
    await doc.locator(".pm-math .pm-math-block").click();
    await page.waitForFunction(() => document.querySelector(".pm-math")?.classList.contains("pm-editing"));
    assert.deepEqual(await onPaper(), paper("Algorithm 1 Bisection again"), "the caret in the formula");
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("the / menu signs Algorithm with what makes one when typed", { skip, timeout: 60_000 }, async () => {
  const tmp = tempDir("malachite-algorithm-"),
    hub = path.join(tmp, "hub"),
    file = path.join(hub, "Methods.md");
  makeHub(hub, { id: "h_algorithm", name: "Furuta Lab" });
  fs.writeFileSync(file, "# Methods\n\nThe end.\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage(),
      doc = page.locator(".pm-doc"),
      newLine = async () => {
        await doc.getByText("The end.").click();
        await page.keyboard.press(END);
        await page.keyboard.press("Enter");
      };
    await page.goto(`${url}?open=Methods.md&mode=blocks`);
    await newLine();
    await page.keyboard.type("```algorithm");
    await page.keyboard.press("Enter");
    await page.keyboard.type("x <- 1");
    await waitForFile(file, "# Methods\n\nThe end.\n\n```algorithm\nx <- 1\n```\n");
    await newLine();
    await page.keyboard.type("/");
    await page.locator(".search.line").waitFor();
    await page.keyboard.type("algorithm");
    const row = page.getByRole("option", { name: /Algorithm/ });
    await row.waitFor();
    assert.match(await row.innerText(), /```algorithm/);
  } finally {
    await close();
  }
});
