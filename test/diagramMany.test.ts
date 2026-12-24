// A diagram's shapes are measured together, not each by itself (200 shapes froze the page for 12 s as they opened). The
// times React Flow measures are counted, never timed, so it holds on a busy computer: it reads the canvas's transform
// once each time. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { toSvg } from "../shared/diagram.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

const SHAPES = 40;
/** The most times one change of every shape may measure. With each shape asking alone it is at least one for each. */
const FEW = 15;

test("40 shapes are measured a few times as a diagram opens and as the Arrow tool is picked", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mlc-dgmany-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_dgmany", name: "dgmany" });
  const shapes = Array.from({ length: SHAPES }, (_, i) => ({
    id: `n${i}`,
    kind: "box" as const,
    x: (i % 8) * 160,
    y: Math.floor(i / 8) * 96,
    w: 120,
    h: 48,
    text: `Step ${i}`,
  }));
  const arrows = shapes.slice(1).map((s, i) => ({ from: `n${i}`, to: s.id, text: "" }));
  fs.writeFileSync(path.join(hub, "steps.diagram.svg"), toSvg({ shapes, arrows }));
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    page.setDefaultTimeout(10_000);
    await page.addInitScript(() => {
      const w = window as unknown as { measured: number };
      w.measured = 0;
      window.DOMMatrixReadOnly = class extends DOMMatrixReadOnly {
        constructor(init?: string | number[]) {
          super(init);
          w.measured++;
        }
      };
    });
    /** How often it measured, once it has been still for ten frames. */
    const measured = () =>
      page.evaluate(
        () =>
          new Promise<number>((done) => {
            const w = window as unknown as { measured: number };
            let last = -1,
              still = 0;
            const next = () => {
              still = w.measured === last ? still + 1 : 0;
              last = w.measured;
              if (still < 10 || !last) return void requestAnimationFrame(next);
              w.measured = 0;
              done(last);
            };
            requestAnimationFrame(next);
          }),
      );
    await page.goto(`${url}?open=steps.diagram.svg`);
    await page
      .locator(".dg-surf .react-flow__edge")
      .nth(arrows.length - 1)
      .waitFor({ state: "attached" });
    const opened = await measured();
    assert.ok(opened <= FEW, `opened: measured ${opened} times`);
    await page.locator(".dg-tools").getByRole("button", { name: "Arrow", exact: true }).click();
    const picked = await measured();
    assert.ok(picked <= FEW, `the Arrow tool: measured ${picked} times`);
  } finally {
    await close();
  }
});
