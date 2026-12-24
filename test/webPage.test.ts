// A web page of the hub in the browser (Open in browser, GET /page/<path>): its scripts run, and read the hub's other
// files only in a hub the user trusts (server/trust.ts: the id and the real folder both). An exported site (/site/)
// follows the same rule. The browser part needs the built page and a Chrome (test/browser.ts).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { rememberSite } from "../server/site.ts";
import { Hub } from "../server/hub.ts";
import { trust, untrust } from "../server/trust.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

const FONT = path.join(import.meta.dirname, "../node_modules/@paperboatlab/ui/src/fonts/ibm-plex-mono-400.woff2");
const put = (dir: string, file: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};
function pages(dir: string) {
  put(
    dir,
    "plots/page.html",
    `<!doctype html><title>Damping</title><link rel="stylesheet" href="style.css">
<h1>Damping</h1><img id="picture" src="dot.svg"><p id="ran"></p><p id="got"></p>
<script>document.querySelector("#ran").textContent = "ran";</script>
<script type="module">
  const no = () => "refused";
  const read = async (f, type) => import(f, type && { with: { type } }).then((m) => String(m.default.peak ?? m.default), no);
  const got = {
    fetch: await fetch("data.json").then(() => "read", no),
    json: await read("./data.json", "json"),
    text: await read("../notes/log.md", "text"),
    script: await read("./more.js"),
    hidden: await read("../.kept.json", "json"),
  };
  document.querySelector("#got").textContent = JSON.stringify(got);
</script>`,
  );
  put(
    dir,
    "plots/style.css",
    "@font-face { font-family: Face; src: url(face.woff2); }\nh1 { color: rgb(255, 0, 0) }\n",
  );
  put(
    dir,
    "plots/dot.svg",
    '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8"/></svg>',
  );
  put(dir, "plots/data.json", '{ "peak": 0.42 }\n');
  put(dir, "plots/more.js", 'export default "more";\n');
  put(dir, "notes/log.md", "a note");
  put(dir, ".kept.json", '{ "peak": "hidden" }');
  fs.copyFileSync(FONT, path.join(dir, "plots/face.woff2"));
}

test("a page's file, and an exported site's, is given to its scripts only in a hub you trust", async () => {
  const tmp = tempDir("malachite-page-"),
    was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_furuta", name: "Furuta Lab" }),
    site = path.join(tmp, "site");
  pages(hub);
  pages(site);
  rememberSite(new Hub(hub), site);
  const { server } = serve(hub, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  /** Of each of the two, whether an answer lets another origin read it, whatever the request says of itself. */
  const given = () =>
    Promise.all(
      ["/page/", "/site/"].map(async (route) => {
        const said = [];
        for (const file of ["page.html", "data.json", "more.js", "face.woff2"])
          for (const origin of ["null", base])
            for (const referer of [`${base}${route}plots/page.html`, `${base}/`, "https://elsewhere.example/"]) {
              const r = await fetch(`${base}${route}plots/${file}`, { headers: { origin, referer } });
              assert.equal(r.status, 200);
              assert.match(r.headers.get("content-security-policy") ?? "", /^sandbox allow-scripts /);
              said.push(r.headers.has("access-control-allow-origin"));
            }
        return said.some(Boolean);
      }),
    );
  try {
    assert.deepEqual(await given(), [false, false], "a hub not trusted");
    trust("h_furuta", path.join(tmp, "another"));
    assert.deepEqual(await given(), [false, false], "another folder with its id is trusted");
    trust("h_furuta", hub);
    assert.deepEqual(await given(), [true, true]);
    untrust(hub);
    assert.deepEqual(await given(), [false, false], "not trusted any more");
  } finally {
    await new Promise((r) => server.close(r));
    if (was === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = was;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

for (const mine of [false, true])
  test(`Open in browser in a hub ${mine ? "you trust: the page's scripts run and read its files" : "you don't trust: the page's scripts run and read no other file"}`, {
    skip,
    timeout: 60_000,
  }, async () => {
    const tmp = tempDir("malachite-webpage-");
    const hub = makeHub(path.join(tmp, "hub"), { id: "h_furuta", name: "Furuta Lab" });
    pages(hub);
    const { browser, url, close } = await startApp(hub, { tmp });
    try {
      if (mine) trust("h_furuta", hub);
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }),
        page = await ctx.newPage();
      await page.goto(url);
      await page
        .getByRole("treeitem", { name: /^plots/ })
        .first()
        .click(); // folders start closed
      await page
        .getByRole("treeitem", { name: /^page\.html/ })
        .first()
        .click();
      const [opened] = await Promise.all([
        ctx.waitForEvent("page"),
        page.getByRole("note", { name: "A web page" }).getByRole("button", { name: "Open in browser" }).click(),
      ]);
      await opened.locator("#ran", { hasText: "ran" }).waitFor();
      const got = JSON.parse((await opened.locator("#got", { hasText: "{" }).textContent())!);
      // its style and picture show; a font file beside it only where its files are read
      const shown = await opened.evaluate(async () => ({
        style: getComputedStyle(document.querySelector("h1")!).color,
        picture: document.querySelector<HTMLImageElement>("#picture")!.naturalWidth,
        font: await document.fonts.load("16px Face").then(
          (f) => f.length,
          () => 0,
        ),
      }));
      assert.deepEqual(shown, { style: "rgb(255, 0, 0)", picture: 8, font: mine ? 1 : 0 });
      const no = "refused";
      assert.deepEqual(
        got,
        mine
          ? { fetch: no, json: "0.42", text: "a note", script: "more", hidden: no }
          : { fetch: no, json: no, text: no, script: no, hidden: no },
      );
    } finally {
      await close();
    }
  });
