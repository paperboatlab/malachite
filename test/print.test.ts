// A page printed from the dark theme (malachite#734): paper is light, so every word of a note, its code, tables, callouts,
// links, formulas and diagrams has the light theme's colours, from the app, a sealed note, the reader and an exported
// file; on the screen it stays dark. Needs the build (scripts/build.ts, light-on-paper).
// And it is the note alone, whole (malachite#736): no bar, no panels, as many sheets as it takes.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { noteHtml } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { Sessions } from "../server/sessions.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

const F = "```";
const NOTE = `# Swing up

Lifted by its energy, see [[Other]], [[Not written]] and \`k = 2\`.

| Name | Value |
| --- | ---: |
| Mass | 0.12 |

${F}python
def energy(w):  # the arm's
    return 0.5 * w**2 + "text"
${F}

Its energy is $E = J \\omega^2$.

$$
u = k (E - E_0)
$$

> [!tip] A tip
> The arm swings back.

> A quote of the lab.

![The arm](arm.light.svg)

${F}mermaid
flowchart LR
  A[Swing] --> B[Catch]
${F}
`;
const picture = (fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="${fill}"/></svg>`;

test("a note printed from the dark theme has the light theme's colours", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("malachite-print-"),
    dir = path.join(tmp, "hub");
  makeHub(dir, { id: "h_print", name: "Furuta Lab" });
  fs.writeFileSync(path.join(dir, "Swing.md"), NOTE);
  fs.writeFileSync(path.join(dir, "Sealed.md"), `---\nsealed: 2026-12-20T10:00:00Z\nsealed_by: lab\n---\n${NOTE}`);
  fs.writeFileSync(path.join(dir, "Other.md"), "# Other\n");
  fs.writeFileSync(path.join(dir, "arm.light.svg"), picture("#111"));
  fs.writeFileSync(path.join(dir, "arm.dark.svg"), picture("#eee"));
  const hub = new Hub(dir),
    index = new Index(hub);
  index.build();
  const sessions = new Sessions(
    hub,
    new Control(path.join(tmp, "none.sock"), false),
    () => {},
    (l, f) => index.resolve(l, f),
  );
  const file = path.join(tmp, "swing.html");
  fs.writeFileSync(file, (await noteHtml({ hub, index, sessions }, "Swing.md")).html);
  const { browser, url, close } = await startApp(dir, { tmp });
  try {
    const context = await browser.newContext({
      viewport: { width: 1200, height: 900 },
      colorScheme: "dark",
      reducedMotion: "reduce", // a key's colour is read at once, not on its way
    });
    await Promise.all(
      (
        [
          ["the app", `${url}?open=Swing.md&mode=blocks`, ".pm-doc"],
          ["a sealed note", `${url}?open=Sealed.md&mode=blocks`, ".doc"],
          ["the reader", `${url}reader/?page=Swing`, ".reader-doc"],
          ["an exported file", `file://${file}`, ".doc"],
        ] as const
      ).map(async ([where, at, doc]) => {
        const page = await context.newPage();
        await page.goto(at);
        await page.locator(`${doc} table`).first().waitFor();
        await page.locator(`${doc} .katex`).first().waitFor();
        /** The words of the note whose colour is on the wrong side of the middle, and what else of the theme is. */
        const wrong = (light: boolean) =>
          page.evaluate(
            ([doc, light]) => {
              const bright = (c: string) => {
                const [r, g, b] = c.match(/[\d.]+/g)!.map(Number);
                return 0.2126 * r + 0.7152 * g + 0.0722 * b > 125;
              };
              const out: string[] = [],
                root = document.querySelector(doc)!,
                words = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
              let seen = 0;
              for (let n = words.nextNode(); n; n = words.nextNode()) {
                const el = n.parentElement!;
                if (!n.textContent!.trim() || el.closest("svg, style, script") || !el.checkVisibility()) continue;
                seen++;
                if (bright(getComputedStyle(el).color) === light) out.push(n.textContent!.trim().slice(0, 30));
              }
              if (seen < 15) out.push(`only ${seen} words seen`);
              if (getComputedStyle(document.documentElement).colorScheme !== (light ? "light" : "dark"))
                out.push("the page's scheme");
              for (const [pair, shown] of [
                [".pair-light", light],
                [".pair-dark", !light],
              ] as const)
                for (const p of root.querySelectorAll(pair))
                  if ((getComputedStyle(p).display !== "none") !== shown) out.push(pair);
              return out;
            },
            [doc, light] as const,
          );
        // a file with no script has the system's theme, where code keeps a white ground: only its print is asked
        const sets = where !== "an exported file";
        if (sets) assert.deepEqual(await wrong(false), [], `${where}, on the screen`);
        await page.emulateMedia({ media: "print" });
        assert.deepEqual(await wrong(true), [], `${where}, printed`);
        await page.emulateMedia({ media: "screen" });
        if (sets) assert.deepEqual(await wrong(false), [], `${where}, on the screen again`);
      }),
    );
  } finally {
    await close();
  }
});

test("a printed note is the note alone, whole, over several sheets", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("malachite-print-whole-"),
    dir = path.join(tmp, "hub");
  makeHub(dir, { id: "h_whole", name: "Furuta Lab" });
  const runs = (n: number, of: string) =>
    Array.from({ length: n }, (_, i) => `## ${of} ${i + 1}\n\nThe arm was lifted and caught near the top.\n`).join(
      "\n",
    );
  const text = `# Swing up

${F}text
one line of code that is ${"wider than a sheet of paper and ".repeat(5)}ends HERE
${F}

![[Log]]

${runs(30, "Run")}
The last line of the note.
`;
  fs.writeFileSync(path.join(dir, "Log.md"), `# Log\n\n${runs(12, "Day")}\nThe last line of the log.\n`);
  fs.writeFileSync(path.join(dir, "Swing.md"), `---\nstatus: open\ntags: [arm]\n---\n${text}`);
  fs.writeFileSync(path.join(dir, "Sealed.md"), `---\nsealed: 2026-12-20T10:00:00Z\nsealed_by: lab\n---\n${text}`);
  const { browser, url, close } = await startApp(dir, { tmp });
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, reducedMotion: "reduce" });
    await Promise.all(
      (
        [
          ["the app", `${url}?open=Swing.md&mode=blocks`, ".note .edit", ".pm-doc"],
          ["a sealed note", `${url}?open=Sealed.md&mode=blocks`, ".note .edit", ".doc"],
          ["the source", `${url}?open=Swing.md&mode=source`, ".note .edit", ".cm-content"],
          ["the reader", `${url}reader/?page=Swing`, ".reader-doc", ".reader-doc"],
        ] as const
      ).map(async ([where, at, note, text]) => {
        const page = await context.newPage();
        await page.goto(at);
        await page.locator(text, { hasText: "Swing up" }).first().waitFor();
        if (where !== "the source")
          await page.getByText("The last line of the log.").first().waitFor({ state: "attached" });
        const sheets = (await page.pdf({ format: "A4" })).toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g)!.length;
        assert.ok(sheets > 2, `${where}: ${sheets} sheets`);
        await page.emulateMedia({ media: "print" });
        await page.evaluate(() => window.dispatchEvent(new Event("beforeprint"))); // as the browser before a print
        const { beside, cut, boxes, keys, last } = await page.evaluate((note) => {
          const root = document.querySelector(note)!,
            shown = (e: Element) => e.checkVisibility() && e.getClientRects().length > 0,
            beside: string[] = [],
            cut: string[] = [],
            boxes = new Set<string>(),
            words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let last = false;
          for (let n = words.nextNode(); n; n = words.nextNode()) {
            const el = n.parentElement!;
            if (!n.textContent!.trim() || el.closest("style, script, .katex-mathml") || !shown(el)) continue;
            if (!root.contains(el)) beside.push(n.textContent!.trim().slice(0, 30));
            if (n.textContent!.includes("The last line of the note.")) last = true;
            // a box that hides what is past its end cuts a note that goes over several sheets; a file's name in a
            // card's head is one line
            for (let box: Element | null = el; box; box = box.parentElement) {
              const s = getComputedStyle(box);
              if (s.overflow !== "visible" && s.whiteSpace !== "nowrap") boxes.add(box.className || box.tagName);
            }
            const r = document.createRange();
            r.selectNodeContents(n);
            const b = r.getBoundingClientRect();
            if (b.right > innerWidth) cut.push(`${n.textContent!.trim().slice(0, 30)} at the sheet's edge`);
          }
          return {
            beside,
            cut,
            last,
            boxes: [...boxes],
            keys: [...root.querySelectorAll("button")].filter(shown).map((b) => b.className),
          };
        }, note);
        assert.deepEqual(beside, [], `${where}: the note alone`);
        assert.deepEqual(boxes, [], `${where}: no box cuts the note`);
        assert.deepEqual(cut, [], `${where}: nothing is cut`);
        assert.ok(last, `${where}: its last line`);
        assert.deepEqual(
          keys.filter((k) => !/\b(st|rpath)\b/.test(k)), // the note's status and a card's file name stay
          [],
          `${where}: no keys on paper`,
        );
      }),
    );
  } finally {
    await close();
  }
});

// A plot printed with its note is its drawing and its lines' names: its buttons go with the note's other keys, but not
// those that name its lines.
test("a note with a CSV's plot prints the lines' names and no bar under the plot", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-print-plot-"),
    dir = path.join(tmp, "hub");
  makeHub(dir, { id: "h_printplot", name: "Furuta Lab" });
  fs.writeFileSync(path.join(dir, "run.csv"), "t,theta,alpha\n0,0,0.03\n1,0.5,0.01\n2,1,0\n");
  fs.writeFileSync(path.join(dir, "Run.md"), "# Run\n\n![[run.csv]]\n");
  const { browser, url, close } = await startApp(dir, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    await page.goto(`${url}?open=Run.md&mode=blocks`);
    const plot = page.locator(".pm-embed .csvplot");
    await plot.locator(".u-over").waitFor();
    await page.emulateMedia({ media: "print" });
    for (const name of ["theta", "alpha"]) await plot.getByText(name, { exact: true }).waitFor({ timeout: 10_000 });
    assert.equal(await plot.locator(".pb-plot2d-bar").isVisible(), false);
  } finally {
    await close();
  }
});
