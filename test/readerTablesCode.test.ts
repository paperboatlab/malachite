// Tables and code in a page the reader shows, as the editing view draws them: a column lies as the delimiter row's
// colons say, a code block in a list has its frame with no language too, and a saved cell's code has one frame, not
// two. Read from a site export's page without script, so it is the stylesheet alone. Needs the build and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { cellHash } from "../server/note.ts";
import { siteOf } from "../server/site.ts";
import { chrome, makeHub, skip, tempDir } from "./browser.ts";

const CELL = "x = 1";
const INDEX = `---
id: n_index
---
# Furuta Lab

| Option | Default | Gain |
| :-: | --: | :-- |
| \`--dry-run\` | 1 | 2 |

- Text:

  \`\`\`text
  500 Hz
  \`\`\`
- No language:

  \`\`\`
  furuta run
  \`\`\`

\`\`\`julia
${CELL}
\`\`\`
`;

test("the reader's tables and code blocks look as they do in a note", { skip, timeout: 60_000 }, async () => {
  const tmp = tempDir("mal-look-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_looktest", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "index.md"), INDEX);
  const hash = cellHash("julia", CELL),
    out = path.join(hub, ".paperboat", "out", "n_index");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(
    path.join(out, `${hash}.json`),
    JSON.stringify({ state: "done", hash, outputs: [{ type: "stream", name: "stdout", text: "1\n" }] }),
  );
  await siteOf(hub, path.join(tmp, "site"));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(tmp, "site", "index.html")).href);
    const aligned = await page
      .locator(".reader-doc td")
      .evaluateAll((l) => l.map((e) => getComputedStyle(e).textAlign));
    assert.deepEqual(aligned, ["center", "right", "left"]);
    const framed = await page
      .locator(".reader-doc li pre")
      .evaluateAll((l) => l.map((e) => getComputedStyle(e).borderTopStyle));
    assert.deepEqual(framed, ["solid", "solid"]);
    const frames = await page.locator(".cell code").evaluate((code) => {
      let n = 0;
      for (let e = code.parentElement!; !e.classList.contains("cell"); e = e.parentElement!)
        if (getComputedStyle(e).borderTopStyle === "solid") n++;
      return n;
    });
    assert.equal(frames, 1, "one frame round the cell's code");
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// Inline code in running text breaks only between its words, never after an option's first hyphen, and a path wider
// than the line still breaks. A phone's width, each paragraph one letter longer than the last, so the line's end
// falls on every part of the command.
const PATH = "~/.local/share/furuta/identification/runs/2026-12-25-swing-up/controller-output.log";
const RUNNING = [
  "# Running text",
  ...Array.from({ length: 24 }, (_, i) => `The controller ${"o".repeat(i)} stops: \`package doctor -v --fix\`.`),
  `- [\`npm run swing-up -- --dry-run\`](index.md) and \`furuta balance --gain=lqr-design\` in a list, the log at \`${PATH}\`.`,
  "## The `--dry-run` option",
].join("\n\n");

test("a word of code in running text stays whole", { skip, timeout: 60_000 }, async () => {
  const tmp = tempDir("mal-words-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_wordtest", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "index.md"), RUNNING);
  await siteOf(hub, path.join(tmp, "site"));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 700 } });
    await page.goto(pathToFileURL(path.join(tmp, "site", "index.html")).href);
    // each word of each code span, and on how many lines it lies
    const words = await page.locator(".reader-doc code").evaluateAll((codes) =>
      codes.flatMap((code) => {
        const texts: Text[] = [],
          walk = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) texts.push(walk.currentNode as Text);
        const at = (i: number) => {
          for (const t of texts) {
            if (i <= t.length) return [t, i] as const;
            i -= t.length;
          }
          throw new Error("past the code");
        };
        return [...code.textContent!.matchAll(/\S+/g)].map((m) => {
          const range = document.createRange();
          range.setStart(...at(m.index));
          range.setEnd(...at(m.index + m[0].length));
          const lines = new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top)));
          return { word: m[0], lines: lines.size };
        });
      }),
    );
    assert.deepEqual(
      words.filter((w) => w.lines > 1 && w.word !== PATH),
      [],
      "a word cut in two",
    );
    assert.ok(words.find((w) => w.word === PATH)!.lines > 1, "a path wider than the line breaks");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360, "nothing sticks out");
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
