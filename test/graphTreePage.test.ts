// The Graph page's tree, in a browser: the switch between Graph and Tree, the menu at a right-click (Open, Set as root,
// Copy link), the key back to the root before, and the address that a reload opens on. Needs the built page
// (npm run build) and a Chrome or Chromium: set CHROME.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

type Written = { text: string; x: number; y: number };

test("the Graph page shows the hub as a tree, from its start note or the one set as root", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("mlc-graphtree-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_graphtree", name: "lab" });
  const write = (file: string, title: string, links: string[]) => {
    fs.mkdirSync(path.dirname(path.join(hub, file)), { recursive: true });
    fs.writeFileSync(path.join(hub, file), `# ${title}\n\n${links.map((l) => `[[${l}]]`).join(" ")}\n`);
  };
  write("index.md", "Furuta Lab", ["pendulums", "cranes"]);
  write("pendulums.md", "Pendulums", ["pendulums/run", "symbols"]);
  write("cranes.md", "Cranes", ["cranes/run", "symbols"]);
  write("pendulums/run.md", "Swing-up run", ["symbols"]);
  write("cranes/run.md", "Crane run", ["symbols"]);
  write("symbols.md", "Symbols", []);
  write("idea.md", "Idea", []);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (
      await browser.newContext({
        viewport: { width: 1400, height: 900 },
        reducedMotion: "reduce",
        permissions: ["clipboard-read", "clipboard-write"],
      })
    ).newPage();
    page.setDefaultTimeout(8000);
    // the names of the canvas's last frame, and where they stand on the page
    await page.addInitScript(() => {
      const w = window as unknown as { written: Written[] },
        { fillText, clearRect } = CanvasRenderingContext2D.prototype;
      w.written = [];
      CanvasRenderingContext2D.prototype.clearRect = function (...at) {
        w.written = [];
        clearRect.apply(this, at);
      };
      CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
        const m = this.getTransform(),
          b = this.canvas.getBoundingClientRect();
        w.written.push({
          text,
          x: b.x + (m.a * x + m.e) / devicePixelRatio,
          y: b.y + (m.d * y + m.f) / devicePixelRatio,
        });
        fillText.call(this, text, x, y);
      };
    });
    await page.goto(`${url}?page=graph`);
    const canvas = page.getByRole("img", { name: /^Hub graph:/ }),
      layout = (name: string) => page.getByRole("radiogroup", { name: "Layout" }).getByRole("radio", { name }),
      earlier = page.locator(".vbar button.earlier"),
      menu = page.locator(".pop-float").getByRole("menuitem"),
      param = (name: string) => new URL(page.url()).searchParams.get(name);
    const from = (title: string | null) =>
      page.waitForFunction((t) => {
        const says = document.querySelector('[aria-label^="Hub graph:"]')?.getAttribute("aria-label") ?? "";
        return t === null ? /links?$/.test(says) : says.endsWith(`, a tree from ${t}`);
      }, title);
    /** A point on a file's name, once it stands still. */
    const at = async (text: string) => {
      const place = () =>
        page.evaluate((t) => (window as unknown as { written: Written[] }).written.find((n) => n.text === t), text);
      for (let was = await place(), tries = 0; tries < 40; tries++) {
        await page.waitForTimeout(150);
        const now = await place();
        if (was && now && was.x === now.x && was.y === now.y) return { x: now.x + 6, y: now.y - 4 };
        was = now;
      }
      throw new Error(`no name ${text} that stands still`);
    };
    const right = async (text: string) => {
      const { x, y } = await at(text);
      await page.mouse.click(x, y, { button: "right" });
      await menu.first().waitFor();
      return menu.allInnerTexts();
    };

    await canvas.waitFor();
    assert.equal(await layout("Graph").getAttribute("aria-checked"), "true");
    await layout("Tree").click();
    await from("Furuta Lab");
    assert.deepEqual([param("layout"), param("root")], ["tree", null]);
    assert.ok(await at("Not linked"));
    assert.equal(await earlier.count(), 0);

    // the menu: the root's own has no Set as root
    assert.deepEqual(await right("Furuta Lab"), ["Open", "Copy link"]);
    await page.keyboard.press("Escape");
    assert.deepEqual(await right("Pendulums"), ["Open", "Set as root", "Copy link"]);
    await menu.filter({ hasText: "Set as root" }).click();
    await from("Pendulums");
    assert.deepEqual([param("layout"), param("root")], ["tree", "pendulums.md"]);
    assert.equal((await earlier.innerText()).trim(), "← Furuta Lab");

    // a link by its path, where another file has the name
    await right("Swing-up run");
    await menu.filter({ hasText: "Copy link" }).click();
    await page.waitForFunction(async () => (await navigator.clipboard.readText()) === "[[pendulums/run]]");

    // a reload opens on the same tree, with nothing to go back to
    await page.reload();
    await from("Pendulums");
    assert.equal(await earlier.count(), 0);

    // the root renamed in another window: the tree goes on from it, under its new name
    const other = await page.context().newPage();
    await other.goto(url);
    const renamed = await other.evaluate(async () => {
      const headers = { "content-type": "application/json" };
      const body = JSON.stringify({ from: "pendulums.md", to: "furuta.md" });
      return (await fetch("/api/move", { method: "POST", headers, body })).status;
    });
    assert.equal(renamed, 200);
    await other.close();
    await page.waitForFunction(() => new URL(location.href).searchParams.get("root") === "furuta.md");
    await from("Pendulums");

    // to the graph: the address drops both; Set as root there shows the tree, and the key goes back
    await layout("Graph").click();
    await from(null);
    assert.deepEqual([param("layout"), param("root")], [null, null]);
    assert.deepEqual(await right("Cranes"), ["Open", "Set as root", "Copy link"]);
    await menu.filter({ hasText: "Set as root" }).click();
    await from("Cranes");
    assert.equal(await layout("Tree").getAttribute("aria-checked"), "true");
    await earlier.click();
    await from("Pendulums");

    // a click opens the file, as in the graph
    const { x, y } = await at("Symbols");
    await page.mouse.click(x, y);
    await canvas.waitFor({ state: "detached" });
    await page.getByRole("tab", { name: /symbols/i }).waitFor();
  } finally {
    await close();
  }
});
