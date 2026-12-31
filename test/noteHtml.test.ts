// Export note as HTML (malachite#323; owner 2026-12-09: a report is a note exported this way): one self-contained
// page of a note: its pictures, diagrams and styles inside as data, a CSV's plot and a flow as SVG, a cell's saved
// output, no link to a file that doesn't go with it, and no script of the note's own: the build's make a plot live
// (notePlot.test.ts). A browser opens the file and asks for nothing else.
// The route writes it where the shell's Save asked, or sends it back. Needs the build (dist/render.js, dist/note.css).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { chromium } from "playwright-core";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { serve } from "../server/main.ts";
import { NOTE_CSS, noteHtml } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { RENDER_JS } from "../server/reader.ts";
import { Sessions } from "../server/sessions.ts";
import { chrome, makeHub, tempDir } from "./browser.ts";
import { resultsFile } from "./pbr.ts";

const skip = fs.existsSync(RENDER_JS) && fs.existsSync(NOTE_CSS) ? false : "no dist/ (npm run build)";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const REPORT = `---
title: Rig report
---
# Rig report

The arm held: $\\theta < 3.3$, see [[notes/method|the method]] and [the lab](https://paperboatlab.org).

![[pictures/rig.png|The rig]]

![a loop](diagrams/loop.diagram.svg)

![[runs/run.csv]]

![[runs/motor.pbr]]

<script>alert(1)</script> <img src=x onerror=alert(1)>

## Method

![[notes/method#Steps]]
`;
const FILES: Record<string, string | Buffer> = {
  "report.md": REPORT,
  "plain.md": "# Plain\n\nNo math here.\n",
  "notes/method.md": "# Method\n\n## Steps\n\nPull the arm, then let go.\n\n![[pictures/rig.png]]\n",
  "pictures/rig.png": PNG,
  "diagrams/loop.diagram.svg":
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>',
  "runs/run.csv": "t,theta\n0,0\n0.1,1.5\n0.2,2.8\n0.3,3.2\n",
  "runs/motor.pbr": await resultsFile(),
};
function hubIn(dir: string) {
  makeHub(dir, { id: "h_notehtml", name: "Rig hub" });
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
  return { hub, index, sessions };
}

test("one page, everything inside, no script of the note's", { skip }, async () => {
  const tmp = tempDir("malachite-notehtml-");
  const o = hubIn(path.join(tmp, "hub"));
  const { title, html } = await noteHtml(o, "report.md");
  assert.equal(title, "Rig report");
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /<title>Rig report<\/title>/);
  // the page itself has no script but the build's one line in its head, which gives a live plot's place its height,
  // and the note's own shows as text; after it, the plots' data and the build's script
  const end = html.indexOf("</article>"),
    page = html.slice(0, end);
  assert.deepEqual(page.match(/<script\b[\s\S]*?<\/script>/gi), [
    '<script>document.documentElement.classList.add("plots-live")</script>',
  ]);
  assert.ok(page.indexOf("<script") < page.indexOf("</head>"), "in the head, before anything is drawn");
  assert.ok(!/<[a-z][^>]*\son\w+=/i.test(page), "no event handler attributes");
  assert.match(page, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  const tags = html.slice(end).replace(/(<script[^>]*>)[\s\S]*?<\/script>/g, "$1");
  assert.deepEqual(tags.match(/<script[^>]*>/g), [
    '<script type="application/octet-stream" data-plot-data="runs/run.csv">',
    '<script type="application/octet-stream" data-plot-data="runs/motor.pbr">',
    '<script type="module">',
  ]);
  // everything it shows is inside it: every src a data: URL, every href the web or a heading of the page
  for (const [, url] of page.matchAll(/\ssrc="([^"]*)"/g)) assert.match(url, /^data:/, `src ${url.slice(0, 40)}`);
  for (const [, url] of page.matchAll(/\shref="([^"]*)"/g)) assert.match(url, /^(https?:|mailto:|#)/, `href ${url}`);
  assert.ok(!/url\((?!data:|#|\))/.test(page), "the styles' fonts inside too");
  assert.match(html, /src="data:image\/png;base64,/, "the picture inside");
  assert.match(html, /src="data:image\/svg\+xml;base64,/, "the diagram inside");
  assert.match(html, /<svg[^>]*class="[^"]*plot/, "the CSV's plot as SVG");
  assert.match(html, /<svg[^>]*aria-label="Plot of runs\/motor\.pbr"[\s\S]*Motor speed · rad\/s/, "and the run's");
  assert.match(
    html,
    /<a class="wl" data-wl="notes\/method.md" data-tip="notes\/method">the method<\/a>/,
    "a link to a note: its text",
  );
  assert.match(html, /href="https:\/\/paperboatlab.org"/);
  assert.match(html, /Pull the arm, then let go\./, "an embedded section, inline");
  assert.match(html, /class="katex/, "math drawn");
  assert.match(html, /@font-face\{[^}]*font-family:KaTeX_Main/, "KaTeX's fonts with math");
  assert.match(html, /<h2 id="method">Method<\/h2>/);
  // a note with no math leaves KaTeX's fonts out
  const plain = (await noteHtml(o, "plain.md")).html;
  assert.ok(!/@font-face\{[^}]*font-family:KaTeX_/.test(plain));
  assert.ok(plain.length < html.length);
});

test("POST /api/reader/note-html: sent back, or written where Save asked", { skip }, async () => {
  const tmp = tempDir("malachite-notehtml-");
  const dir = path.join(tmp, "hub");
  hubIn(dir);
  const was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  const { server } = serve(dir, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const post = async (body: unknown) => {
    const r = await fetch(`${base}/api/reader/note-html`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: r.status, body: await r.json() };
  };
  try {
    const back = await post({ path: "report.md" });
    assert.equal(back.status, 200);
    assert.equal(back.body.name, "report.html");
    assert.match(back.body.html, /<title>Rig report<\/title>/);
    const to = path.join(tmp, "out", "Rig report.html");
    fs.mkdirSync(path.dirname(to));
    const saved = await post({ path: "report.md", to });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.to, to);
    assert.equal(fs.readFileSync(to, "utf8"), back.body.html);
    if (process.platform !== "win32") {
      // the page takes the place of what has the name: a file a link there names stays as it is
      const other = path.join(tmp, "other.txt"),
        named = path.join(tmp, "out", "Named.html");
      fs.writeFileSync(other, "a marker\n");
      fs.symlinkSync(other, named);
      assert.equal((await post({ path: "report.md", to: named })).status, 200);
      assert.equal(fs.readFileSync(other, "utf8"), "a marker\n");
      assert.ok(fs.lstatSync(named).isFile());
      assert.equal(fs.readFileSync(named, "utf8"), back.body.html);
    }
    assert.equal((await post({ path: "report.md", to: "relative.html" })).status, 400);
    assert.equal((await post({ path: "report.md", to: path.join(tmp, "x.sh") })).status, 400);
    assert.equal((await post({ path: "pictures/rig.png" })).status, 400);
  } finally {
    await new Promise((r) => server.close(r));
    if (was === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = was;
  }
});

test("a browser opens the file and asks for nothing else", {
  skip: skip || (!chrome && "no Chrome (set CHROME)"),
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("malachite-notehtml-");
  const o = hubIn(path.join(tmp, "hub"));
  const file = path.join(tmp, "report.html");
  fs.writeFileSync(file, (await noteHtml(o, "report.md")).html);
  const browser = await chromium.launch({ executablePath: chrome! });
  try {
    const page = await browser.newPage();
    const asked: string[] = [];
    page.on("request", (r) => {
      if (!r.url().startsWith("data:")) asked.push(r.url());
    });
    await page.goto(`file://${file}`);
    await page.getByRole("heading", { name: "Rig report", level: 1 }).waitFor();
    const pictures = await page
      .locator("img")
      .evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth));
    assert.ok(pictures.length >= 3 && pictures.every((w) => Number(w) > 0), `pictures drawn: ${pictures}`);
    assert.deepEqual(asked, [`file://${file}`], "nothing asked for but the file");
    // set in Malachite's type: the heading in Funnel Display, from inside the file
    const font = await page.locator("h1").evaluate((h) => getComputedStyle(h).fontFamily);
    assert.match(font, /Funnel Display/);
    assert.ok(await page.evaluate(() => document.fonts.check('600 24px "Funnel Display"')));
  } finally {
    await browser.close();
  }
});

test("Ctrl K › Export note as HTML… is in commands.json, with no menu and no shortcut", () => {
  const all = JSON.parse(
    fs.readFileSync(path.join(import.meta.dirname, "..", "docs", "export", "commands.json"), "utf8"),
  );
  const c = (all.commands as { id: string; label: string; menu: string[]; keys: string[]; when?: string }[]).find(
    (x) => x.id === "reader.noteHtml",
  );
  assert.ok(c);
  const { id, label, menu, keys, when } = c;
  assert.deepEqual(
    { id, label, menu, keys, when },
    { id: "reader.noteHtml", label: "Export note as HTML…", menu: [], keys: [], when: "a note is open" },
  );
});
