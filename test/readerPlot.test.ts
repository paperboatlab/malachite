// A CSV's plot in the reader takes its card's width (malachite#372): at 480 px the page doesn't scroll sideways and the
// plot ends inside its card, in Read mode. Every line is named over the plot, however many and however long the names.
// In an exported site each of its lines has the colour it has in the note.
// Needs the build and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { shoot } from "./shots.ts";
import { trust } from "./standIn.ts";

/** The one of a plot's two drawings that shows (the other is for a narrower or a wider card). */
const SHOWN = "svg:is(.rd-plot, .rd-plot-small):visible";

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
      await page.locator(SHOWN).waitFor({ timeout: 15_000 });
      const m = await page.evaluate(() => {
        const svg = [...document.querySelectorAll<SVGElement>("svg.rd-plot, svg.rd-plot-small")].find(
          (s) => s.getClientRects().length,
        )!;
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

test("a CSV's plot: every number of its axes is inside it", { skip, timeout: 60_000 }, async () => {
  const tmp = tempDir("malachite-plot-axis-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_plotaxis", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "run.csv"), "step,angle\n0,0\n25000,1.5\n50000,2.8\n75000,3.1\n100000,3.2\n");
  fs.writeFileSync(path.join(hub, "index.md"), "# Plots\n\n![[run.csv]]\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage();
    const cut: string[] = [];
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${url}reader/`);
      await page.locator(SHOWN).waitFor({ timeout: 15_000 });
      cut.push(
        ...(await page.locator(SHOWN).evaluate((svg) => {
          const box = svg.getBoundingClientRect();
          return [...svg.querySelectorAll("text")]
            .filter((t) => {
              const r = t.getBoundingClientRect();
              return r.left < box.left || r.right > box.right;
            })
            .map((t) => `${width}: ${t.textContent}`);
        })),
      );
    }
    assert.deepEqual(cut, []);
  } finally {
    await close();
  }
});

test("Read mode: every line of a CSV's plot is named over it, no name cut off or on another, 480 px and wide", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-plot-names-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_plotnames", name: "Furuta Lab" });
  const files = {
    "run.csv": ["arm angle", "pendulum angle", "arm speed", "torque", "current", "voltage", "battery"],
    "long.csv": [
      "motor current measured at the driver board (A)",
      "motor current as the station estimates it (A)",
      "x",
    ],
  };
  for (const [f, names] of Object.entries(files)) {
    const row = (t: number) => [t, ...names.map((_, i) => i + t)].join(",");
    fs.writeFileSync(path.join(hub, f), `t,${names.join(",")}\n${[0, 1, 2, 3].map(row).join("\n")}\n`);
  }
  fs.writeFileSync(path.join(hub, "index.md"), "# Plots\n\n![[run.csv]]\n\n![[long.csv]]\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    for (const width of [480, 1280]) {
      const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
      await page.goto(`${url}reader/`);
      await page.locator(SHOWN).nth(1).waitFor({ timeout: 15_000 });
      const plots = await page.locator(".csvplot").evaluateAll((all) =>
        all.map((plot) => {
          const box = plot.getBoundingClientRect(),
            frame = [...plot.querySelectorAll('svg > rect[fill="none"]')]
              .map((f) => f.getBoundingClientRect())
              .find((r) => r.width)!,
            names = [...plot.querySelectorAll(".rd-plot-legend > *")].map((el) => el.getBoundingClientRect());
          return {
            names: [...plot.querySelectorAll(".rd-plot-legend > *")].map((el) => el.textContent),
            out: names.filter((r) => r.left < box.left || r.right > box.right || r.bottom > frame.top).length,
            over: names.filter((a, i) =>
              names.some(
                (b, j) => j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
              ),
            ).length,
          };
        }),
      );
      assert.deepEqual(
        plots,
        Object.values(files).map((names) => ({ names, out: 0, over: 0 })),
        `${width}`,
      );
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
      const colours = (which: string, of: "stroke" | "borderTopColor" = "stroke") =>
        page.locator(which).evaluateAll((all, of) => all.map((el) => getComputedStyle(el)[of]), of);
      await page.goto(`${url}?open=index.md&mode=blocks`);
      // all seven signal buttons are there, those that don't fit the row behind its "more"
      await page.locator(".pb-plot-signals .pb-plot-signal").nth(6).waitFor({ state: "attached", timeout: 15_000 });
      const inNote = await colours(".pb-plot-signals .pb-plot-tick", "borderTopColor");
      await page.goto(`${url}site/`);
      await page.locator(".mr-root svg.rd-plot").waitFor({ timeout: 15_000 });
      assert.deepEqual(await colours("svg.rd-plot > path"), inNote, `${colorScheme}: the lines`);
      assert.deepEqual(await colours(".rd-plot-legend path"), inNote, `${colorScheme}: beside their names`);
      assert.equal(new Set(inNote).size, 6);
      seen.push(inNote);
    }
    assert.notDeepEqual(seen[0], seen[1], "the dark theme has colours of its own");
  } finally {
    await close();
  }
});
