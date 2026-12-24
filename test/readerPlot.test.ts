// A CSV's plot in the reader takes its card's width (malachite#372): at 480 px the page doesn't scroll sideways and the
// plot ends inside its card, in Read mode. In an exported site each of its lines has the colour it has in the note.
// Needs the build and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { trust } from "../server/trust.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { shoot } from "./shots.ts";

test("Read mode: a CSV's plot fits its card, 480 px and wide", { skip, timeout: 90_000 }, async () => {
  const tmp = tempDir("malachite-plot-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_plot", name: "Plot hub" });
  fs.mkdirSync(path.join(hub, "runs"));
  fs.writeFileSync(path.join(hub, "runs", "run.csv"), "t,theta,alpha\n0,0,0\n0.1,1.5,0.2\n0.2,2.8,0.1\n0.3,3.2,-0.1\n");
  fs.writeFileSync(path.join(hub, "index.md"), "# Plots\n\n![[runs/run.csv]]\n\nAfter.\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    for (const width of [480, 900, 1280]) {
      const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
      await page.goto(`${url}reader/`);
      await page.locator("svg.rd-plot").waitFor({ timeout: 15_000 });
      const m = await page.evaluate(() => {
        const svg = document.querySelector("svg.rd-plot") as SVGElement;
        const card = svg.closest(".embedcard") as HTMLElement;
        const body = document.querySelector(".pb-reader-body") ?? document.documentElement;
        const s = svg.getBoundingClientRect(),
          c = card.getBoundingClientRect();
        return { svg: [s.left, s.right], card: [c.left, c.right], body: [body.scrollWidth, body.clientWidth] };
      });
      await shoot(page, `plot-${width}`);
      assert.ok(m.svg[1] <= m.card[1] + 1, `${width}: the plot ends inside its card ${m.svg} ${m.card}`);
      assert.ok(m.body[0] <= m.body[1], `${width}: the page doesn't scroll sideways ${m.body}`);
    }
  } finally {
    await close();
  }
});

test("an exported site: a CSV's lines and their names in the colours of the note's plot, light and dark", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-plot-colours-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_plotcolours", name: "Furuta Lab" });
  // seven lines: the kit has six colours, and the seventh takes the first again
  const lines = ["a", "b", "c", "d", "e", "f", "g"];
  const row = (t: number) => [t, ...lines.map((_, i) => i + t)].join(",");
  fs.writeFileSync(path.join(hub, "run.csv"), `t,${lines.join(",")}\n${[0, 1, 2, 3].map(row).join("\n")}\n`);
  fs.writeFileSync(path.join(hub, "index.md"), "# Plots\n\n![[run.csv]]\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    trust("h_plotcolours", hub); // its export's script runs, and follows the theme
    const r = await fetch(`${url}api/reader/export`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ folder: path.join(tmp, "site") }),
    });
    assert.equal(r.status, 200);
    const seen: string[][] = [];
    for (const colorScheme of ["light", "dark"] as const) {
      const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme })).newPage();
      const strokes = (which: string) =>
        page.locator(which).evaluateAll((all) => all.map((el) => getComputedStyle(el).stroke));
      await page.goto(`${url}?open=index.md&mode=blocks`);
      await page.locator(".pb-plot2d-legend-btn").nth(6).waitFor({ timeout: 15_000 });
      const inNote = await strokes(".pb-plot2d-legend-btn line");
      await page.goto(`${url}site/`);
      await page.locator(".mr-root svg.rd-plot").waitFor({ timeout: 15_000 });
      assert.deepEqual(await strokes(".rd-plot-line"), inNote, `${colorScheme}: the lines`);
      assert.deepEqual(await strokes(".rd-plot-legend path"), inNote, `${colorScheme}: beside their names`);
      assert.equal(new Set(inNote).size, 6);
      seen.push(inNote);
    }
    assert.notDeepEqual(seen[0], seen[1], "the dark theme has colours of its own");
  } finally {
    await close();
  }
});
