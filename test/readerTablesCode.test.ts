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
