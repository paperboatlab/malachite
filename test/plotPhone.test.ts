// A plot on a card as narrow as a phone's is drawn again for it, not the wide one scaled down: its text stays its own
// size, and the drawing that isn't shown is not read aloud, found or copied. On paper the wide one is taken. Under
// either drawing the names are the page's text, in rows, and nothing runs past the edge. Read from an exported site
// without its script, so it is the drawings and the stylesheet alone. Needs the build and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { type Browser, chromium, type Page } from "playwright-core";
import { narrowSize, thinPath } from "../shared/reader/plotNarrow.ts";
import { siteOf } from "../server/site.ts";
import { chrome, makeHub, skip, tempDir } from "./browser.ts";
import { resultsFile } from "./pbr.ts";
import { shoot } from "./shots.ts";

const TWO = [
  { id: "motor.w", name: "Motor speed", unit: "rad/s" },
  { id: "ctrl.u", name: "Command", unit: "V" },
];
const SIX = [
  { id: "a", name: "Pendulum angle from the upright position", unit: "rad" },
  { id: "b", name: "Arm angle from its rest position", unit: "rad" },
  { id: "c", name: "Pendulum angular velocity, filtered", unit: "rad/s" },
  { id: "d", name: "Arm angular velocity, filtered", unit: "rad/s" },
  { id: "e", name: "Motor voltage command before the limit", unit: "V" },
  { id: "f", name: "Motor voltage command after the limit", unit: "V" },
];
const LONG_TITLE =
  "Swing-up with the energy method, the gains retuned after the new encoder was mounted on the arm of the rig";
const COLUMNS = ["Tank level in metres above the drain", "Pump command in per cent of full speed"];
const csv = (rows: number) =>
  `t,${COLUMNS.join(",")}\n${Array.from({ length: rows }, (_, i) => `${i},${Math.sin(i / 9)},${(i % 40) / 40}`).join("\n")}\n`;
/** The plots of the page, by the file each draws, and the names each has. */
const PLOTS = [
  { file: "two.pbr", names: TWO.map((s) => `${s.name} · ${s.unit}`) },
  { file: "six.pbr", names: SIX.map((s) => `${s.name} · ${s.unit}`) },
  { file: "run.csv", names: COLUMNS },
];

const tmp = tempDir("mal-phone-plot-");
let browser: Browser;
let hubs = 0;
/** An exported site of a hub whose start page embeds these files: its start page's path. */
async function exported(files: Record<string, string | Buffer>): Promise<string> {
  const dir = makeHub(path.join(tmp, `hub${++hubs}`), { id: `h_phone${hubs}`, name: "Furuta Lab" });
  const embeds = Object.keys(files).map((f) => `![[${f}]]`);
  fs.writeFileSync(path.join(dir, "index.md"), `# Runs\n\n${embeds.join("\n\n")}\n`);
  for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), t);
  await siteOf(dir, path.join(tmp, `site${hubs}`));
  return path.join(tmp, `site${hubs}`, "index.html");
}
let site = "";
before(async () => {
  if (skip) return;
  site = await exported({
    "two.pbr": await resultsFile({ signals: TWO }),
    "six.pbr": await resultsFile({ signals: SIX, title: LONG_TITLE }),
    "run.csv": csv(40),
  });
  browser = await chromium.launch({ executablePath: chrome });
});
after(async () => {
  await browser?.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

/** Each card's plot as it stands: which drawing shows, its text's size, what is cut, and what a selection copies. */
const cards = (page: Page) =>
  page.locator(".embedcard").evaluateAll((all) =>
    all.map((card) => {
      const seen = (el: Element | null) => !!el && el.getClientRects().length > 0;
      const wide = card.querySelector("svg.rd-plot"),
        small = card.querySelector("svg.rd-plot-small");
      const svg = (seen(small) ? small : wide) as SVGSVGElement,
        box = svg.getBoundingClientRect(),
        inside = card.getBoundingClientRect();
      const names = [...card.querySelectorAll(".rd-plot-legend > span")].filter(seen),
        titles = [...card.querySelectorAll(".rd-plot-title")].filter(seen);
      const selection = getSelection()!;
      selection.selectAllChildren(card);
      const copied = selection.toString();
      selection.removeAllRanges();
      return {
        shown: [seen(wide), seen(small)],
        text: (10 * box.width) / svg.viewBox.baseVal.width,
        outside: [...svg.querySelectorAll("text")]
          .filter((t) => {
            const r = t.getBoundingClientRect();
            // 3 px: a turned label's box reaches past its letters
            return r.left < box.left - 3 || r.right > box.right + 3 || r.bottom > box.bottom + 3;
          })
          .map((t) => t.textContent),
        names: names.map((n) => n.textContent),
        cut: [...names, ...titles]
          .filter((n) => n.scrollWidth > n.clientWidth + 1 || n.getBoundingClientRect().right > inside.right + 1)
          .map((n) => n.textContent),
        rows: new Set(names.map((n) => Math.round(n.getBoundingClientRect().top))).size,
        // the numbers of the y axes: those of the left one end at it, of the right ones start there
        ticks: svg.querySelectorAll('text[text-anchor="end"], text[text-anchor="start"]').length,
        copied,
      };
    }),
  );
const times = (text: string, what: string) => text.split(what).length - 1;

test("at 390 px the narrow drawing shows and at 1280 px the wide one, light and dark", {
  skip,
  timeout: 90_000,
}, async () => {
  for (const colorScheme of ["light", "dark"] as const)
    for (const width of [390, 1280]) {
      const at = `${width} ${colorScheme}`,
        phone = width === 390;
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme,
        javaScriptEnabled: false,
      });
      const page = await context.newPage();
      await page.goto(pathToFileURL(site).href);
      const found = await cards(page);
      await shoot(page, `plot-phone-${width}-${colorScheme}`);
      assert.equal(found.length, PLOTS.length, at);
      for (const [i, c] of found.entries()) {
        const of = `${PLOTS[i].file} at ${at}`;
        assert.deepEqual(c.shown, [!phone, phone], of);
        assert.ok(c.text >= 8.5, `${of}: text of ${c.text} px`);
        assert.deepEqual(c.outside, [], of);
        assert.deepEqual(c.cut, [], `${of}: cut`);
        // the names as the page's text, under either drawing
        assert.deepEqual(c.names, PLOTS[i].names, of);
        // copied once: not the drawing that isn't shown as well
        for (const name of PLOTS[i].names) assert.equal(times(c.copied, name), 1, `${of}: ${name}\n${c.copied}`);
        // read aloud once
        assert.equal(
          await page
            .getByRole("img", { name: `Plot of ${PLOTS[i].file}` })
            .or(page.getByRole("img", { name: PLOTS[i].file, exact: true }))
            .count(),
          1,
          of,
        );
      }
      assert.ok(found[1].rows >= (phone ? SIX.length : 2), `six long names stand in rows: ${found[1].rows}`);
      if (phone) {
        // three units, and on each axis a scale: more than one number
        assert.ok(found[1].ticks >= 3 * 2, `${at}: ${found[1].ticks} numbers on three axes`);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${at}: scrolls sideways`);
      await context.close();
    }
});

test("on paper the wide one is taken, however narrow the page, its names all there", {
  skip,
  timeout: 60_000,
}, async () => {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(pathToFileURL(site).href);
    await page.emulateMedia({ media: "print" });
    for (const [i, c] of (await cards(page)).entries()) {
      assert.deepEqual(c.shown, [true, false]);
      assert.deepEqual(c.names, PLOTS[i].names);
      assert.deepEqual([c.outside, c.cut], [[], []], `${PLOTS[i].file} on paper from ${width}`);
    }
    await context.close();
  }
});

test("the narrow drawing is thinned for its width: a long run makes it far lighter than the wide one", {
  skip,
  timeout: 60_000,
}, async () => {
  const file = await exported({ "long.pbr": await resultsFile({ steps: 40_000 }), "long.csv": csv(20_000) });
  const html = fs.readFileSync(file, "utf8");
  const sizes = (cls: string) =>
    [...html.matchAll(new RegExp(`<svg class="${cls}"[\\s\\S]*?</svg>`, "g"))].map((m) => m[0].length);
  const wide = sizes("rd-plot"),
    small = sizes("rd-plot-small");
  assert.equal(wide.length, 2);
  assert.equal(small.length, 2);
  for (const [i, w] of wide.entries()) assert.ok(small[i] < w * 0.6, `plot ${i}: ${small[i]} of ${w}`);
});

test("a thinned line keeps the first, lowest, highest and last point of each column, and stairs stay stairs", () => {
  assert.equal(thinPath("M0 5L0.2 9L0.4 1L0.6 7L0.8 4L2 4"), "M0 5L0.2 9L0.4 1L0.8 4L2 4");
  // a gap stays a gap
  assert.equal(thinPath("M0 0L1 1M3 3L4 4"), "M0 0L1 1M3 3L4 4");
  // stairs: held to the next point, then up
  assert.equal(thinPath("M0 0H10V5H20"), "M0 0L10 0L10 5L20 5");
});

test("up to three axes stand side by side on a narrow card; from four on each has its lane", () => {
  const axes = (n: number) => '<text transform="rotate(-90 8 9)">V</text>'.repeat(n);
  assert.deepEqual(narrowSize(axes(3)), { width: 360, height: 300 });
  assert.deepEqual(narrowSize(axes(4)), { width: 360, height: 666, layout: "lanes" });
});
