// The windows are the kit's types (paperboat-ui's Dialog): none of Malachite's sets a size or a scroll of its own, and every
// one of its own (windowTypes.page.tsx), with more in it than fits, keeps its corners and keys and has nothing cut at a text
// size of 125 % in 960 by 600 and in a narrow window. In a browser; skipped without a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { windowFaults, windowRules } from "@paperboatlab/ui/window-rules";
import { build } from "esbuild";
import { type Browser, chromium, type Page } from "playwright-core";
import { chrome } from "./browser.ts";

const root = path.join(import.meta.dirname, "..");
const out = path.join(root, "node_modules/.cache/windows-page");
const options = { skip: !chrome && "no Chrome (set CHROME)", timeout: 120_000 };
let browser: Browser | undefined, page: Page, index: string;

test("no window of Malachite's sets a size or a scroll of its own", () => {
  assert.deepEqual(windowRules(path.join(root, "client")), []);
});

before(async () => {
  if (!chrome) return;
  await build({
    entryPoints: { page: path.join(import.meta.dirname, "windowTypes.page.tsx") },
    bundle: true,
    format: "esm",
    outdir: out,
    jsx: "automatic",
    loader: { ".woff2": "file", ".woff": "file", ".ttf": "file" },
    define: { __VERSION__: '"0"', __COMMIT__: '""', __DOCS__: '""', __GUIDE__: "[]" },
    logLevel: "warning",
  });
  index = path.join(out, "index.html");
  fs.writeFileSync(
    index,
    `<!doctype html><html lang="en" data-app="malachite"><meta charset="utf-8"><link rel="stylesheet" href="page.css">
<body><div id="root"></div><script type="module" src="page.js"></script>`,
  );
  browser = await chromium.launch({ executablePath: chrome, args: ["--allow-file-access-from-files"] });
  page = await browser.newPage({ viewport: { width: 960, height: 600 } });
});
after(() => browser?.close());

/** The window `name`, drawn at `scale`. A new load each time: the page's own server is as it was at the start. */
async function show(name: string, scale: 1 | 1.25) {
  await page.goto(`${pathToFileURL(index)}?w=${name}#${name}`);
  await page.waitForFunction("!!window.windows");
  await page.evaluate((s) => (window as unknown as { applyScale: (s: number) => void }).applyScale(s), scale);
  await page.locator(".dialog").waitFor();
  // what it reads of the server is in it, and it has been laid out
  await page.waitForFunction(() => !document.querySelector(".restore-diff-quiet"));
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 200)))),
  );
}

for (const [say, width, height, scale] of [
  ["at a text size of 125 % in 960 by 600", 960, 600, 1.25],
  ["in a narrow window", 640, 640, 1],
] as const)
  test(`every window keeps its corners and keys, and nothing is cut, ${say}`, options, async () => {
    await page.setViewportSize({ width, height });
    await page.goto(pathToFileURL(index).href);
    await page.waitForFunction("!!window.windows");
    const names = await page.evaluate(() => (window as unknown as { windows: string[] }).windows);
    const found: string[] = [];
    for (const name of names) {
      await show(name, scale);
      for (const fault of await page.evaluate(windowFaults)) found.push(`${name}: ${fault}`);
    }
    assert.deepEqual(found, []);
  });
