// A page printed from the dark theme (malachite#734): paper is light, so every word of a note, its code, tables, callouts,
// links, formulas and diagrams has the light theme's colours, from the app, a sealed note, the reader and an exported
// file; on the screen it stays dark. Needs the build (scripts/build.ts, light-on-paper).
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
