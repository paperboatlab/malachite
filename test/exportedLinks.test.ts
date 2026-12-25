// In an exported website and an exported note, a link to a file with no address there is plain words, and so is a
// card's name: nothing on such a page opens them (client/exported.css). A link with an address stays a link. Read from
// the pages without script, so it is the stylesheet alone. Needs the build and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { chromium, type Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { noteHtml } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { Sessions } from "../server/sessions.ts";
import { siteOf } from "../server/site.ts";
import { chrome, makeHub, skip, tempDir } from "./browser.ts";
import { resultsFile } from "./pbr.ts";

const FLOW = {
  paperboat: 1,
  station: { name: "motor", version: "0.1.0" },
  flow: { nodes: [{ id: "k", type: "gain", pos: [0, 0] }], edges: [] },
};
const FILES: Record<string, string | Buffer> = {
  "index.md": `# Furuta Lab

[[rig]], [[runs/step.pbr]], [[runs/run.csv]], [[flows/spin.psf]] and [the plant](model/Plant.fmu).

![[runs/step.pbr]]

![[runs/run.csv]]

![[flows/spin.psf]]

![[model/Plant.fmu]]

\`\`\`toctree hidden
[[rig]]
\`\`\`
`,
  "rig.md": "# The rig\n",
  "runs/step.pbr": await resultsFile(),
  "runs/run.csv": "t,theta\n0,0\n0.1,1.5\n",
  "flows/spin.psf": JSON.stringify(FLOW),
  "model/Plant.fmu": "PK",
};

/** Each link and card name of the page, pointed at: its words, its address, and whether it looks and points as a link
 *  does; and the hand over a card with nothing to open. */
async function looks(page: Page) {
  const out = [];
  for (const a of await page.locator(".reader-doc :is(a.wl, .rpath)").all()) {
    await a.hover();
    out.push(
      await a.evaluate((e) => {
        const c = getComputedStyle(e);
        return {
          words: e.textContent,
          head: e.classList.contains("rpath"),
          href: e.getAttribute("href"),
          hand: c.cursor === "pointer",
          underline: c.textDecorationLine === "underline",
          own: c.color !== getComputedStyle(e.parentElement!).color,
        };
      }),
    );
  }
  const cards = await page
    .locator(".reader-doc .embed-card")
    .evaluateAll((l) => l.map((e) => getComputedStyle(e).cursor));
  return { out, cards };
}

test("an export has no link that does nothing", { skip, timeout: 90_000 }, async () => {
  const tmp = tempDir("mal-exported-");
  const dir = path.join(tmp, "hub");
  makeHub(dir, { id: "h_exported", name: "Furuta Lab" });
  for (const [p, t] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), t);
  }
  const hub = new Hub(dir),
    index = new Index(hub);
  index.build();
  const sessions = new Sessions(
    hub,
    new Control(path.join(dir, "none.sock"), false),
    () => {},
    (l, f) => index.resolve(l, f),
  );
  await siteOf(dir, path.join(tmp, "site"));
  fs.writeFileSync(path.join(tmp, "note.html"), (await noteHtml({ hub, index, sessions }, "index.md")).html);
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await browser.newPage();
    for (const file of [path.join(tmp, "site", "index.html"), path.join(tmp, "note.html")]) {
      await page.goto(pathToFileURL(file).href);
      const { out, cards } = await looks(page);
      // the four links in the text, the heads of the three cards and the name on the plain file's card
      assert.equal(out.filter((l) => l.head).length, 3, `heads in ${file}`);
      assert.ok(out.filter((l) => !l.head).length >= 5, `links in ${file}`);
      const dead = out.filter((l) => !l.href);
      assert.deepEqual(
        dead.filter((l) => l.hand || l.underline || (!l.head && l.own)),
        [],
        `no address, so plain words in ${file}`,
      );
      assert.ok(dead.length >= 7, `the files have no address in ${file}`);
      assert.deepEqual(cards, ["auto"], `the plain file's card in ${file}`);
      // a page of the website keeps its link; an exported note is one page, and the other note's name is words there
      const rig = out.find((l) => l.words === "The rig")!;
      if (file.endsWith("note.html")) assert.equal(rig.href, null);
      else assert.deepEqual([rig.href, rig.hand, rig.underline, rig.own], ["rig.html", true, true, true]);
    }
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
