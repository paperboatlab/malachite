// Web addresses in [[https://…]] and ![[https://…]] (malachite#599): a web link wherever a note is drawn, the address
// as typed, and no hub file anywhere (no lookup, no missing mark, no Create, no backlink, no rewrite). The export and
// browser tests need the build (npm run build) and, the browser ones, a Chrome (set CHROME). PB_SHOTS=<dir> keeps
// screenshots.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { BrowserContext, Locator, Page } from "playwright-core";
import { createIn, missingIn } from "../client/create.ts";
import { hubLinks } from "../client/graphLinks.ts";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { serve } from "../server/main.ts";
import { parse } from "../server/note.ts";
import { NOTE_CSS, noteHtml } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { RENDER_JS } from "../server/reader.ts";
import { Sessions } from "../server/sessions.ts";
import { readCode, spoken } from "../server/shareCode.ts";
import { linkResolver } from "../shared/reader/paths.ts";
import { litWords, parse as parseNote, serialize } from "../shared/noteDocument.ts";
import { contents, toctreeLines } from "../shared/reader/contents.ts";
import { isWebAddress, linkAddress, webWords, wikiLink } from "../shared/wikilink.ts";
import { CTRL, END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const MOD = CTRL === "⌘" ? "Meta" : "Control";
const unbuilt = fs.existsSync(RENDER_JS) && fs.existsSync(NOTE_CSS) ? false : "no dist/ (npm run build)";
/** Addresses with what means something in a hub link: `#`, `^`, `?`, `&`, spaces, and `[`, `]` and `|` encoded. */
const ADDRESSES = [
  "https://example.org",
  "http://example.org/a?b=1&c=2#sec-2",
  "https://example.org/w/A_(b)?q=%5Bx%5D%7Cy#^top",
  "https://example.org/two words?x=a b#c d",
  "HTTPS://Example.org/Up",
];
const NOT_WEB = [
  "javascript:alert(1)",
  "data:text/html,x",
  "file:///etc/hosts",
  "mailto:a@example.org",
  "ftp://example.org",
  "//example.org",
  "httpd setup",
  "https",
  "HTTP server",
  "http:notes",
];

function write(dir: string, files: Record<string, string>) {
  for (const [f, t] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), t);
  }
  return dir;
}

test("a web address is a link's whole target, as typed; a note named http… and other schemes read as ever", () => {
  const whole = wikiLink("", { start: true, end: true });
  for (const a of ADDRESSES) {
    assert.ok(isWebAddress(a), a);
    for (const [text, bang, label] of [
      [`[[${a}]]`, "", undefined],
      [`[[${a}|Label]]`, "", "Label"],
      [`[[${a}\\|Label]]`, "", "Label"], // in a table cell
      [`![[${a}]]`, "!", undefined],
    ] as const) {
      const m = whole.exec(text);
      assert.deepEqual(m && [m[1], m[2], m[3], m[4]], [bang, a, undefined, label], text);
    }
    assert.equal(litWords(`[[${a}]]`, "wiki"), a);
    assert.equal(litWords(`![[${a}| The page ]]`, "wiki"), "The page");
    // the note's text comes back byte for byte through the editor's document
    const text = `See [[${a}]] and [[${a}|x]].\n\n![[${a}]]\n\n| t |\n| - |\n| [[${a}\\|x]] |\n`;
    assert.equal(serialize(parseNote(text)), text);
  }
  assert.equal(webWords(" https://example.org ", "  "), "https://example.org");
  assert.equal(linkAddress(" https://example.org/a[1]|2 "), "https://example.org/a[1%5D%7C2");
  assert.equal(linkAddress("javascript:alert(1)"), null);
  for (const a of NOT_WEB) assert.equal(isWebAddress(a), false, a);
  const m = whole.exec("[[HTTP server#Ports|Ports]]");
  assert.deepEqual(m && [m[2], m[3], m[4]], ["HTTP server", "#Ports", "Ports"]);
  assert.equal(litWords("[[HTTP server#Ports]]", "wiki"), "HTTP server › Ports");
});

test("contents, starters: a web address is no note, and nothing is missing", () => {
  const body = "```toctree\n[[https://example.org/a]]\n[[a]]\n[[https://example.org/b.md|B]]\n```\n";
  assert.deepEqual(toctreeLines(body)[2], {
    line: 3,
    text: "[[https://example.org/b.md|B]]",
    web: { address: "https://example.org/b.md", words: "B" },
  });
  const c = contents({
    notes: [
      { path: "index.md", title: "Home" },
      { path: "a.md", title: "A" },
    ],
    body: (p) => (p === "index.md" ? body : "# A\n"),
    resolve: (l) => (l === "a" ? "a.md" : null),
  });
  assert.deepEqual(
    c.tree.map((e) => e.path),
    ["a.md"],
  );
  assert.deepEqual(c.problems, []);
  const text = "[[https://example.org/a]] ![[https://example.org/t.csv]] ![[https://example.org/x.jl]] [[HTTP server]]";
  assert.deepEqual([...missingIn(text, "n.md", () => null)], ["HTTP server.md"]);
  for (const a of ADDRESSES) assert.equal(createIn(a, "n.md"), null, a);
});

test("the hub's files know nothing of a web address: links, backlinks, graph, run cards, rename rewriting", async () => {
  const HOME =
    "# Home\n\n[[https://example.org/alpha]] [[https://example.org/alpha.md|a]] ![[https://example.org/fit.jl]]\n\n" +
    "[[HTTP server]]\n\n```toctree\n[[https://example.org/alpha]]\n```\n";
  const tmp = tempDir("malachite-weblinks-index-");
  const root = makeHub(path.join(tmp, "hub"), { id: "h_weblinks", name: "weblinks" });
  write(root, {
    "home.md": HOME,
    "other.md": "[[alpha]] and [[https://example.org/alpha]]\n",
    "alpha.md": "# Alpha\n",
    "fit.jl": "1\n",
    "HTTP server.md": "# HTTP server\n",
  });
  const hub = new Hub(root),
    index = new Index(hub);
  index.build();
  const note = parse(HOME, "home");
  assert.deepEqual([note.links, note.embeds], [["HTTP server"], []]);
  assert.deepEqual(
    index.links("home.md").map((l) => l.path),
    ["HTTP server.md"],
  );
  assert.deepEqual(index.backlinks("alpha.md"), ["other.md"]);
  assert.deepEqual(index.backlinks("fit.jl"), []);
  for (const a of ["https://example.org/alpha", "https://example.org/alpha.md", "http://example.org/fit.jl"]) {
    assert.equal(index.resolve(a, "home.md"), null, a);
    assert.equal(linkResolver(["alpha.md", "fit.jl"])(a), null, a);
  }
  assert.deepEqual(
    hubLinks(index.list(), (l) => index.resolve(l)).filter((l) => l.from === "home.md"),
    [{ from: "home.md", to: "HTTP server.md" }],
  );

  // a rename rewrites the hub's links, and leaves a web address whose last part is the old name
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  const { server } = serve(root, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  try {
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const r = await fetch(`${base}/api/move`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ from: "alpha.md", to: "beta.md" }),
    });
    assert.equal(r.status, 200);
    assert.equal(fs.readFileSync(path.join(root, "home.md"), "utf8"), HOME);
    assert.equal(fs.readFileSync(path.join(root, "other.md"), "utf8"), "[[beta]] and [[https://example.org/alpha]]\n");
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

const PAGE = "https://example.org/page?a=1&b=2#part";
const EXPORTED = `# Home

[[${PAGE}]] and [[http://example.org/b|Labelled]] and ![[https://example.org/embedded]].

![[https://example.org/block|A block]]

| a |
| - |
| [[https://example.org/cell\\|In a cell]] |

## About [[https://example.org/head|the site]]

\`[[https://example.org/code]]\`

\`\`\`toctree
[[https://example.org/toc|In the toctree]]
\`\`\`
`;
const anchor = (href: string, words: string) =>
  `<a href="${href.replaceAll("&", "&amp;")}" target="_blank" rel="noreferrer">${words.replaceAll("&", "&amp;")}</a>`;
const LINKS = [
  anchor(PAGE, PAGE),
  anchor("http://example.org/b", "Labelled"),
  anchor("https://example.org/embedded", "https://example.org/embedded"),
  anchor("https://example.org/block", "A block"),
  anchor("https://example.org/cell", "In a cell"),
  anchor("https://example.org/head", "the site"),
  anchor("https://example.org/toc", "In the toctree"),
];

test("the exported site and a note exported as HTML: web links, and --check finds no problem", {
  skip: unbuilt,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-weblinks-site-");
  const root = makeHub(path.join(tmp, "hub"), { id: "h_weblinkssite", name: "Web" }),
    home = path.join(tmp, "home"),
    out = path.join(tmp, "site");
  write(root, { "index.md": EXPORTED });
  fs.mkdirSync(home);
  const bin = path.join(import.meta.dirname, "..", "bin", "malachite");
  try {
    const r = spawnSync(bin, ["hub", "site", root, out, "--check", "--json"], {
      env: { ...process.env, HOME: home, PAPERBOAT_HOME: home, XDG_DATA_HOME: path.join(home, "data") },
      encoding: "utf8",
    });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.deepEqual(JSON.parse(r.stdout).problems, []);
    const site = fs.readFileSync(path.join(out, "index.html"), "utf8");
    const hub = new Hub(root),
      index = new Index(hub);
    index.build();
    const { html } = await noteHtml(
      {
        hub,
        index,
        sessions: new Sessions(
          hub,
          new Control(path.join(tmp, "none.sock"), false),
          () => {},
          (l, f) => index.resolve(l, f),
        ),
      },
      "index.md",
    );
    for (const [where, page] of [
      ["site", site],
      ["note as HTML", html],
    ]) {
      for (const link of LINKS) assert.ok(page.includes(link), `${where}: ${link}`);
      assert.ok(page.includes("[[https://example.org/code]]"), `${where}: code stays text`);
      assert.ok(!/<i?frame|class="[^"]*\b(miss|broken)\b/.test(page), `${where}: no frame, nothing missing`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

/** example.org answered here: a test asks nobody else's site. */
const stayHere = (ctx: BrowserContext) =>
  ctx.route(/^https?:\/\/example\.org(\/|$)/i, (r) => r.fulfill({ contentType: "text/html", body: "<p>ok</p>" }));
/** A click on `el` opens `address` in a new tab. */
async function opens(page: Page, el: Locator, address: string) {
  // at the word's start: the ⋯ a hover shows sits over a short word's end
  const [tab] = await Promise.all([page.context().waitForEvent("page"), el.click({ position: { x: 4, y: 8 } })]);
  await tab.waitForURL(address);
  await tab.close();
  await page.bringToFront(); // a tab left behind gets slow timers
}
/** The picker closes its work in a timer, which typing sent at once can overtake: let it run. */
const settle = (page: Page) => page.evaluate(() => new Promise((done) => setTimeout(done, 50)));
const colour = (el: Locator) => el.evaluate((e) => getComputedStyle(e).color);
const picker = (page: Page) => page.locator(".search.line");
/** The picker open by `open`, `address` pasted into it: what it offers. */
async function paste(page: Page, open: string, address: string) {
  await page.keyboard.type(open);
  await picker(page).locator("input").waitFor();
  await page.keyboard.insertText(address);
  await picker(page)
    .getByRole("option", { name: new RegExp(address.split("?")[0].replace(/[.[\]]/g, "\\$&")) })
    .waitFor();
  return picker(page).getByRole("option").allInnerTexts();
}

const NOTE = `# Web

Links: [[${PAGE}]] and [[http://example.org/b|Labelled]] and [md](https://example.org/md) and [[unwritten]].

| a |
| - |
| [[https://example.org/cell\\|In a cell]] |

![[https://example.org/embedded]]

Last
`;

test("the editor: a web link's look, click and menu, the picker's offer, the note's text untouched", {
  skip,
  timeout: 150_000,
}, async () => {
  const tmp = tempDir("malachite-weblinks-ui-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_weblinksui", name: "weblinks" }),
    file = path.join(hub, "n.md");
  write(hub, { "n.md": NOTE });
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    for (const scheme of ["light", "dark"] as const) {
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, colorScheme: scheme });
      await stayHere(ctx);
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.goto(`${url}?open=n.md&mode=blocks`);
      const doc = page.locator(".pm-doc"),
        md = doc.locator("a", { hasText: "md" }),
        link = (words: string) => doc.locator(".cm-lp-wiki, a.wl", { hasText: words }).first();
      await link("In a cell").waitFor();
      await link("example.org/embedded").waitFor();
      if (process.env.PB_SHOTS) await doc.screenshot({ path: path.join(process.env.PB_SHOTS, `web-${scheme}.png`) });
      for (const words of [PAGE, "Labelled", "In a cell", "example.org/embedded"]) {
        assert.equal(await colour(link(words)), await colour(md), `${scheme}: ${words} as a Markdown web link`);
        assert.equal(await link(words).locator(".miss").count(), 0);
      }
      assert.equal(await doc.locator(".miss").count(), 1, "only [[unwritten]] is missing");
      assert.equal(await doc.locator(".pm-embed iframe, .pm-embed .broken").count(), 0);
      if (scheme === "dark") {
        assert.deepEqual(errors, []);
        await ctx.close();
        continue;
      }

      await opens(page, link("example.org/page"), PAGE);
      await opens(page, link("Labelled"), "http://example.org/b");
      await opens(page, link("In a cell"), "https://example.org/cell");
      await opens(page, link("example.org/embedded"), "https://example.org/embedded");

      // the menu: the link's own, nothing about a file
      await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
      await link("Labelled").click({ button: "right" });
      const menu = page.getByRole("menu", { name: "Link actions" });
      await menu.waitFor();
      assert.deepEqual(await menu.getByRole("menuitem").allInnerTexts(), ["Open link", "Copy link", "Edit link"]);
      await menu.getByRole("menuitem", { name: "Copy link" }).click();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "http://example.org/b");
      assert.equal(fs.readFileSync(file, "utf8"), NOTE, "opening and copying write nothing");

      // typing elsewhere and saving leaves every address as it was
      await doc.locator("p", { hasText: "Last" }).click();
      await page.keyboard.press(END);
      await page.keyboard.type(" words");
      await page.keyboard.press(`${MOD}+s`);
      const typed = NOTE.replace("Last\n", "Last words\n");
      await waitForFile(file, typed);

      // an address pasted into the [[ picker is offered as a link, never as a note to create
      await page.keyboard.press("Enter");
      const added = "https://example.org/new?x=%5B1%5D&y=2#frag";
      const offered = await paste(page, "[[", added);
      assert.ok(
        offered.some((o) => o.includes(`Link to ${added}`)),
        offered.join(),
      );
      assert.ok(!offered.some((o) => /Create/.test(o)), offered.join());
      await page.keyboard.press("Enter");
      await link("example.org/new").waitFor();
      await settle(page);
      await page.keyboard.type(" and ");
      const embed = await paste(page, "![[", "https://example.org/other");
      assert.ok(
        embed.some((o) => o.includes("Embed https://example.org/other")),
        embed.join(),
      );
      assert.ok(!embed.some((o) => /Create/.test(o)), embed.join());
      await page.keyboard.press("Enter");
      await settle(page);
      await page.keyboard.press(`${MOD}+s`);
      await waitForFile(file, `${typed}\n[[${added}]] and ![[https://example.org/other]]\n`);
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  } finally {
    await close();
  }
});

test("Ctrl K › Insert web link: asks for the address; the link at the caret, the selection its words; in the source too", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-weblinks-add-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_weblinksadd", name: "weblinks" }),
    file = path.join(hub, "n.md");
  const start = "# Web\n\nRead the guide\n\nThe end\n";
  write(hub, { "n.md": start });
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const dialog = page.getByRole("dialog", { name: "Insert web link" }),
      field = dialog.getByRole("textbox", { name: "Address" });
    const command = async () => {
      await page.keyboard.press("ControlOrMeta+k");
      await page.locator("#pb-search-list").waitFor();
      await page.keyboard.type("Insert web link");
      await page.locator("#pb-search-list").getByText("Insert web link…").waitFor();
      await page.keyboard.press("Enter");
      await dialog.waitFor();
    };
    const add = async (address: string) => {
      await command();
      await field.fill(address);
      await field.press("Enter");
      await dialog.waitFor({ state: "detached" });
    };
    await page.goto(`${url}?open=n.md&mode=blocks`);
    const doc = page.locator(".pm-doc");
    await doc.locator("p", { hasText: "The end" }).click();
    await page.keyboard.press(END);
    await page.keyboard.type(" ");
    // no web address: said under the field, and the prompt stays
    await command();
    await field.fill("example.org");
    await dialog.getByText("An address starts with http:// or https://").waitFor();
    await field.press("Enter");
    await dialog.waitFor();
    await field.fill("https://example.org/a?b=[1]|2&c=3#d");
    await field.press("Enter");
    await dialog.waitFor({ state: "detached" });
    await doc.locator(".cm-lp-wiki", { hasText: "example.org/a" }).waitFor();
    // the word selected is what the link says
    await doc.getByText("Read the guide").dblclick({ position: { x: 90, y: 8 } });
    assert.equal(await page.evaluate(() => getSelection()?.toString().trim()), "guide");
    await add("https://example.org/guide");
    await doc.locator(".cm-lp-wiki", { hasText: "guide" }).first().waitFor();
    await page.keyboard.press(`${MOD}+s`);
    const written =
      "# Web\n\nRead the [[https://example.org/guide|guide]]\n\nThe end [[https://example.org/a?b=[1%5D%7C2&c=3#d]]\n";
    await waitForFile(file, written);

    await page.goto(`${url}?open=n.md&mode=source`);
    const source = page.locator(".note .cm-content");
    await source.getByText("# Web").click();
    await page.keyboard.press(END);
    await add("http://example.org/source");
    await page.keyboard.press(`${MOD}+s`);
    await waitForFile(file, written.replace("# Web", "# Web[[http://example.org/source]]"));
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

const NAME = "hub.test";

test("a shared hub, two people in one note: each sees the other's web link, and the file keeps it as typed", {
  skip: skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it"),
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-weblinks-live-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_weblinkslive", name: "lab" }),
    file = path.join(hub, "a.md");
  const start = "# Shared\n\nalpha line\n\nbeta line\n\n[[https://example.org/first?a=1&b=2#x|First]]\n";
  write(hub, { "a.md": start });
  const app = await startApp(hub, {
    tmp,
    share: { at: [{ ip: "127.0.0.2", name: NAME }], cells: false },
    args: [`--host-resolver-rules=MAP ${NAME} 127.0.0.2`],
  });
  const errors: string[] = [];
  const person = async (name: string) => {
    const ctx = await app.browser.newContext();
    await stayHere(ctx);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    const shared = app.share!.urls()[0];
    await page.goto(shared);
    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("Code").fill(spoken(readCode(hub)!));
    await page.getByRole("button", { name: "Open the hub" }).click();
    await page.locator("header.bar").waitFor();
    await page.goto(`${shared}?open=a.md`);
    await page.locator(".pm-doc").getByText("beta line").waitFor();
    return page;
  };
  const link = (page: Page, words: string) => page.locator(".pm-doc .cm-lp-wiki", { hasText: words });
  const at = async (page: Page, line: string) => {
    await page.locator(".pm-doc").getByText(line).click();
    await page.keyboard.press(END);
  };
  try {
    const a = await person("Ada"),
      b = await person("Bo");
    await link(b, "First").waitFor();
    await opens(b, link(b, "First"), "https://example.org/first?a=1&b=2#x");
    await at(a, "alpha line");
    await a.keyboard.press("Enter");
    await paste(a, "[[", "https://example.org/from-ada#one");
    await a.keyboard.press("Enter");
    await link(b, "example.org/from-ada#one").waitFor();
    await at(b, "beta line");
    await b.keyboard.press("Enter");
    await paste(b, "[[", "https://example.org/from-bo?q=two");
    await b.keyboard.press("Enter");
    await link(a, "example.org/from-bo?q=two").waitFor();
    for (const page of [a, b]) {
      assert.equal(await page.locator(".pm-doc .cm-lp-wiki").count(), 3);
      assert.equal(await page.locator(".pm-doc .miss").count(), 0);
    }
    await a.keyboard.press(`${MOD}+s`);
    await waitForFile(
      file,
      start
        .replace("alpha line\n", "alpha line\n\n[[https://example.org/from-ada#one]]\n")
        .replace("beta line\n", "beta line\n\n[[https://example.org/from-bo?q=two]]\n"),
    );
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
  }
});
