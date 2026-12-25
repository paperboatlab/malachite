// A note reads in the reader as it does in the editing view: a picture on its own line is a figure with its words as
// the caption, a picture's alternative text is its words, else the line in italics under it, else empty, a to-do is a
// box with no bullet, an HTML comment shows nowhere, and an embedded note's headings are no part of the page's On this
// page. A link to a note reads as its title unless it has words, and says where it leads. Needs the build; some tests
// a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { RENDER_JS, renderModule } from "../server/reader.ts";
import { siteOf } from "../server/site.ts";
import { searchPage, withHeadingIds } from "../shared/reader/book.ts";
import { chrome, makeHub, skip, startApp, tempDir } from "./browser.ts";

const built = fs.existsSync(RENDER_JS) ? false : "no dist/render.js (npm run build)";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const FILES = ["rig.png", "loop.diagram.svg", "safety.md"];
const hub = {
  resolve: (l: string) => FILES.find((f) => f === l) ?? null,
  file: (p: string) =>
    p === "safety.md" ? { size: 40, text: "## Before you start\n\nClear the table.\n" } : { size: 1 },
  title: (p: string) => p,
};
const r = built ? null : await renderModule();
const render = (body: string) => r!.renderNote(hub, "a.md", body);
const renderer = (body: string) => r!.renderNote({ resolve: hub.resolve }, "a.md", body);

test("a picture on its own line is a figure with its caption, and every picture says what it is", {
  skip: built,
}, () => {
  for (const body of ["![[rig.png|The rig]]\n", "![The rig](rig.png)\n"]) {
    const html = render(body);
    assert.match(html, /^<figure class="media img"><img [^>]*alt="The rig"[^>]*><figcaption>The rig<\/figcaption>/);
    assert.doesNotMatch(html, /<p>/, body);
  }
  // no words: no caption, and no alternative text (a file's name says nothing of a picture)
  for (const body of ["![[rig.png]]\n", "![](rig.png)\n", "![[loop.diagram.svg]]\n"])
    assert.match(render(body), /^<figure class="[^"]*"><img [^>]*alt=""[^>]*><\/figure>/, body);
  // among words it stays in its sentence
  const within = render("Press ![Stop](rig.png) to stop, or ![[rig.png]].\n");
  assert.doesNotMatch(within, /<figure|<figcaption/);
  assert.match(within, /alt="Stop"/);
  assert.match(within, /alt=""/);
  // a diagram has the diagram's figure
  const diagram = render("![[loop.diagram.svg|The loop]]\n");
  assert.match(diagram, /^<figure class="dg-fig"><img [^>]*alt="The loop"[^>]*><figcaption><b>The loop<\/b>/);
  // "Diagram" is the name `/` › Diagram gives a drawing: its alternative text, no caption
  const unnamed = render("![Diagram](loop.diagram.svg)\n");
  assert.match(unnamed, /^<figure class="dg-fig"><img [^>]*alt="Diagram"[^>]*><\/figure>/);
  // a picture from the web
  const web = render("![[https://example.org/a.png|Far away]]\n");
  assert.match(web, /^<figure class="media img"><a class="web-embed".*<figcaption>Far away<\/figcaption><\/figure>/);
});

test("the italic paragraph under a picture is its caption, and the words in the brackets its alternative text", {
  skip: built,
}, () => {
  const written =
    /^<figure class="media img"><img [^>]*alt="The rig"[^>]*><figcaption class="written">The <strong>rig<\/strong> before a run, see <a [^>]*>the list<\/a>\.<\/figcaption><\/figure>\s*$/;
  const line = "*The **rig** before a run, see [the list](safety.md).*";
  // a blank line between, as the apps' guides write it, and the line right under the picture
  for (const body of [`![The rig](rig.png)\n\n${line}\n`, `![[rig.png|The rig]]\n${line}\n`])
    assert.match(render(body), written, body);
  // a picture or a diagram with no words of its own: the line's words, plain, are its alternative text too
  for (const body of [`![[rig.png]]\n\n${line}\n`, `![[loop.diagram.svg]]\n${line}\n`, `![](rig.png)\n\n${line}\n`])
    assert.match(
      render(body),
      /<img [^>]*alt="The rig before a run, see the list\."[^>]*><figcaption class="written">/,
      body,
    );
  // italic only in part: the caption is the words in the brackets, the line stays a line
  assert.match(
    render("![The rig](rig.png)\n\n*Before* a run.\n"),
    /<figcaption>The rig<\/figcaption><\/figure>\s*<p><em>Before<\/em> a run\.<\/p>/,
  );
  // a picture in a sentence has no figure, and the line after it stays a line
  assert.match(
    render("Press ![Stop](rig.png) to stop.\n\n*Then wait.*\n"),
    /^<p>Press <img [^>]*> to stop\.<\/p>\s*<p><em>Then wait\.<\/em><\/p>/,
  );
  // two pictures one after the other: the line is the second's, and drawn once
  const two = render("![One](rig.png)\n\n![Two](rig.png)\n\n*The second.*\n");
  assert.match(
    two,
    /<figcaption>One<\/figcaption><\/figure>\s*<figure [^>]*><img [^>]*alt="Two"[^>]*><figcaption class="written">The second\.<\/figcaption>/,
  );
  assert.equal(two.split("The second.").length, 2);
  // a drawing, and a picture in a quote, as any other
  assert.match(
    render("![[loop.diagram.svg]]\n\n*The loop.*\n"),
    /^<figure class="dg-fig"><img [^>]*><figcaption class="written">The loop\.<\/figcaption>/,
  );
  assert.match(render("> ![The rig](rig.png)\n>\n> *Quoted.*\n"), /<figcaption class="written">Quoted\.<\/figcaption>/);
});

test("italics round bold words that end in a mark before a full stop show no asterisks", { skip: built }, () => {
  assert.match(render("*Press … **Save…**.*\n"), /^<p><em>Press … <strong>Save…<\/strong>\.<\/em><\/p>/);
  assert.match(
    render("![The rig](rig.png)\n\n*Choose **Other…**.*\n"),
    /<figcaption class="written">Choose <strong>Other…<\/strong>\.<\/figcaption>/,
  );
  // outside italics, and where CommonMark opens none, the line reads as before
  assert.match(render("Press **Save…**.\n"), /^<p>Press <strong>Save…<\/strong>\.<\/p>/);
  assert.match(render("word*… **Save…**.* x\n"), /^<p>word\*… <strong>Save…<\/strong>\.\* x<\/p>/);
});

test("in the exported site a drawing's written caption is in its figure, no wider than the drawing", {
  skip: built || skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mal-note-caption-");
  const at = makeHub(path.join(tmp, "hub"), { id: "h_caption", name: "Furuta Lab" });
  fs.writeFileSync(
    path.join(at, "loop.diagram.svg"),
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><rect width="200" height="60" fill="#888"/></svg>',
  );
  fs.writeFileSync(
    path.join(at, "index.md"),
    "# Furuta Lab\n\n![[loop.diagram.svg|The loop]]\n\n*The controller reads the angle of the arm and of the pendulum, and drives the motor until both are still.*\n",
  );
  await siteOf(at, path.join(tmp, "site"));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(tmp, "site", "index.html")).href);
    const figure = page.locator(".reader-doc figure.dg-fig");
    assert.match(await figure.locator("figcaption").innerText(), /^The controller reads .* both are still\.$/);
    assert.equal(await page.locator(".reader-doc").getByText("The controller reads").count(), 1);
    const [picture, caption] = await Promise.all([
      figure.locator("img").boundingBox(),
      figure.locator("figcaption").boundingBox(),
    ]);
    assert.equal(Math.round(caption!.width), Math.round(picture!.width));
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a package and its version in running text is no e-mail address", { skip: built }, () => {
  assert.equal(render("Needs julia@1.11.\n"), "<p>Needs julia@1.11.</p>\n");
  for (const body of ["Write to ada@example.org.\n", "<ada@host.1>\n", "[x](mailto:a@b.1)\n"])
    assert.match(render(body), /<a href="mailto:/, body);
});

test("backticks in a link's words are code", { skip: built }, () => {
  const html = render("[[safety.md|the `energy` law]] and [[rig.png|a `<b>` picture]]\n");
  assert.match(html, /<a class="wl" data-wl="safety\.md"[^>]*>the <code>energy<\/code> law<\/a>/);
  assert.match(render("[[nothing|`x`]]\n"), /<code>x<\/code><\/a>/);
});

test("a link to a note reads as its title unless it has words, and says where it leads", { skip: built }, () => {
  const notes = ["tutorials/pictures.md", "tutorials/secret.md", "gains.py"];
  const at = {
    resolve: (l: string) => notes.find((f) => f === l || f === `${l}.md`) ?? null,
    title: (p: string) => (p.includes("secret") ? "A hidden title" : "Pictures of the rig"),
    hidden: (p: string) => p.includes("secret"),
  };
  const draw = (body: string) => r!.renderNote(at, "a.md", body);
  const link = (html: string) => /<a [^>]*?(?: data-tip="([^"]*)")?(?: data-titled)?>(.*?)<\/a>/.exec(html)?.slice(1);
  const said = (body: string) => link(draw(body));
  assert.deepEqual(said("[[tutorials/pictures]]\n"), ["tutorials/pictures", "Pictures of the rig"]);
  assert.deepEqual(said("[[tutorials/pictures#Gains]]\n"), [
    "tutorials/pictures › Gains",
    "Pictures of the rig › Gains",
  ]);
  assert.deepEqual(said("[[tutorials/pictures|the rig]]\n"), ["tutorials/pictures", "the rig"]);
  assert.deepEqual(said("[the rig](tutorials/pictures.md#gains)\n"), ["tutorials/pictures › gains", "the rig"]);
  assert.deepEqual(said("[[gains.py]]\n"), [undefined, "gains.py"]);
  // a note the reader leaves out: neither its title nor a link
  assert.equal(draw("See [[tutorials/secret]].\n"), "<p>See tutorials/secret.</p>\n");
  // where no titles are given (the editor's embedded notes), a link reads as written
  assert.deepEqual(link(renderer("[[safety]]\n")), [undefined, "safety"]);
  // a heading's id keeps the written words, so links to it stay good
  const page = withHeadingIds(draw("## See [[tutorials/pictures]]\n"));
  assert.deepEqual(page.headings, [{ id: "see-tutorials-pictures", text: "See Pictures of the rig", level: 2 }]);
  assert.deepEqual(searchPage("a.md", "A", "## See [[tutorials/pictures]]\n").ids, ["see-tutorials-pictures"]);
});

test("an HTML comment shows nowhere, but code that writes one keeps it", { skip: built }, () => {
  const body =
    "<!-- TODO: redo -->\n\n## Gains <!-- old -->\n\nOne <!-- hidden --> two.\n\n<!--\n## Gone\n\nsecret\n-->\n\n`<!-- kept -->`\n\n```html\n<!-- also kept -->\n```\n\n<b>bold</b>\n";
  const html = render(body);
  const words = html.replace(/<[^>]*>/g, "");
  assert.doesNotMatch(words, /TODO|\bold\b|hidden|Gone|secret/);
  assert.match(words, /&lt;!-- kept --&gt;/);
  assert.match(words, /&lt;!-- also kept --&gt;/);
  assert.match(html, /&lt;b&gt;bold&lt;\/b&gt;/); // other HTML is still text
  assert.deepEqual(
    withHeadingIds(html).headings.map((h) => h.id),
    ["gains"],
  );
  const page = searchPage("a.md", "A", body);
  assert.deepEqual(page.headings, ["Gains"]);
  assert.doesNotMatch(page.text, /TODO|hidden|secret/);
  assert.match(page.text, /also kept/);
});

test("an embedded note's headings keep their ids and are not On this page", { skip: built }, () => {
  const page = withHeadingIds(render("## Here\n\n![[safety.md]]\n\n## There\n"));
  assert.deepEqual(
    page.headings.map((h) => h.text),
    ["Here", "There"],
  );
  assert.match(page.html, /<h2 data-embedded id="before-you-start">/);
});

test("in a page read without script a to-do is a box with no bullet", {
  skip: built || skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mal-note-look-");
  const at = makeHub(path.join(tmp, "hub"), { id: "h_notelook", name: "Furuta Lab" });
  fs.writeFileSync(
    path.join(at, "index.md"),
    "# Furuta Lab\n\n- [ ] Level the table\n- [x] Power on\n- A plain item\n",
  );
  await siteOf(at, path.join(tmp, "site"));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(tmp, "site", "index.html")).href);
    const marks = await page
      .locator(".reader-doc li")
      .evaluateAll((l) => l.map((e) => getComputedStyle(e).listStyleType));
    assert.deepEqual(marks, ["none", "none", "disc"]);
    const boxes = await page
      .locator(".reader-doc .pm-check")
      .evaluateAll((l) => l.map((e) => [(e as HTMLInputElement).checked, (e as HTMLInputElement).disabled]));
    assert.deepEqual(boxes, [
      [false, false],
      [true, false],
    ]);
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("the editing view: code in a link's words, no caption for a picture inside a sentence", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mal-note-edit-");
  const at = makeHub(path.join(tmp, "hub"), { id: "h_noteedit", name: "Furuta Lab" });
  fs.writeFileSync(path.join(at, "other.md"), "# Other\n");
  fs.writeFileSync(path.join(at, "rig.png"), PNG);
  fs.writeFileSync(
    path.join(at, "n.md"),
    "# N\n\nSee [[other|the `energy` law]], press ![[rig.png|Stop]] or ![Go](rig.png) now.\n\n![[rig.png|The rig]]\n",
  );
  const app = await startApp(at, { tmp });
  try {
    const page = await app.browser.newPage();
    await page.goto(`${app.url}?open=n.md`);
    const line = page.locator(".pm-doc p").first();
    await line.locator(".pm-inline-embed img").nth(1).waitFor();
    assert.equal(await line.locator(".cm-lp-wiki code").textContent(), "energy");
    assert.equal(await line.locator("figcaption").count(), 0);
    assert.equal(await line.locator('img[alt="Stop"], img[alt="Go"]').count(), 2);
    assert.equal(await page.locator(".pm-doc figure figcaption").innerText(), "The rig");
  } finally {
    await app.close();
  }
});

test("in the web pages a link to a note shows where it leads on hover and on focus", {
  skip: built || skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mal-note-tip-");
  const at = makeHub(path.join(tmp, "hub"), { id: "h_notetip", name: "Furuta Lab" });
  fs.mkdirSync(path.join(at, "tutorials"));
  fs.writeFileSync(path.join(at, "index.md"), "# Furuta Lab\n\nSee [[tutorials/pictures]].\n");
  fs.writeFileSync(path.join(at, "tutorials", "pictures.md"), "# Pictures of the rig\n");
  const site = path.join(tmp, "site");
  await siteOf(at, site);
  // a website's page with the element, beside the export
  fs.writeFileSync(
    path.join(site, "host.html"),
    '<!doctype html><script type="module" src="reader.js"></script><malachite-reader src="/" style="height:100vh"></malachite-reader>',
  );
  const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
  const server = http.createServer((q, s) => {
    const rel = decodeURIComponent(new URL(q.url!, "http://x").pathname).slice(1) || "index.html";
    fs.readFile(path.join(site, rel), (e, data) =>
      s.writeHead(e ? 404 : 200, { "content-type": types[path.extname(rel)] ?? "application/octet-stream" }).end(data),
    );
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await browser.newPage();
    await page.goto(`${url}index.html`);
    const link = page.locator(".mr-page .reader-doc").getByRole("link", { name: "Pictures of the rig" });
    const tip = page.getByRole("tooltip");
    await link.hover();
    await tip.waitFor();
    assert.equal(await tip.innerText(), "tutorials/pictures");
    await page.mouse.move(0, 0);
    await tip.waitFor({ state: "detached" });
    for (let i = 0; i < 60 && !(await link.evaluate((e) => e === document.activeElement)); i++)
      await page.keyboard.press("Tab");
    await tip.waitFor();
    assert.equal(await tip.innerText(), "tutorials/pictures");
    // in a shadow root the kit's tooltip has no style: the browser's own
    await page.goto(`${url}host.html`);
    const inElement = page.locator("malachite-reader .reader-doc").getByRole("link", { name: "Pictures of the rig" });
    await inElement.hover();
    assert.equal(await inElement.getAttribute("title"), "tutorials/pictures");
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a character escaped for Markdown is its own self in a caption, alternative text and a link's words", {
  skip: built,
}, () => {
  // a caption and the picture's alternative text, whichever way it is embedded
  for (const body of ["![A run in gauss\\_newton](rig.png)\n", "![[rig.png|A run in gauss\\_newton]]\n"])
    assert.match(
      render(body),
      /alt="A run in gauss_newton"[^>]*><figcaption>A run in gauss_newton<\/figcaption>/,
      body,
    );
  // every character Markdown lets one escape
  const all = [...`!"#$%&'()*+,-./:;<=>?@[\\]^_\`{|}~`],
    html = render(`![x ${all.map((c) => `\\${c}`).join("")} y](rig.png)\n`),
    said = /<figcaption>(.*)<\/figcaption>/.exec(html)![1];
  assert.equal(
    said
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&"),
    `x ${all.join("")} y`,
  );
  // in code a backslash is itself; bold and italics are no words
  assert.match(render("![**Two** runs of `a\\_b`](rig.png)\n"), /alt="Two runs of a\\_b"/);
  // a link's own words, to a note and to one not written, and code among them
  assert.match(
    render("[[safety|gauss\\_newton and `a\\_b`]]\n"),
    />gauss_newton and <code><span class="nobreak">a\\_b<\/span><\/code><\/a>/,
  );
  assert.match(renderer("[[nowhere|gauss\\_newton]]\n"), />gauss_newton<\/a>/);
  assert.match(render("> [!tip] gauss\\_newton\n> x\n"), /<span>gauss_newton<\/span>/);
  // an embedded note's card: its title, and its headings where it names one the note hasn't
  const card = r!.renderNote(
    { resolve: hub.resolve, file: () => ({ size: 40, text: "# gauss\\_newton\n\n## Step\\_two\n" }) },
    "a.md",
    "![[safety.md#Nope]]\n",
  );
  assert.match(card, />gauss_newton</);
  assert.match(card, /<b>Step_two<\/b>/);
});

test("an escaped character in a heading is itself in the page's title and in a group's caption", async () => {
  const { parse } = await import("../server/note.ts");
  const { toctreeLines } = await import("../shared/reader/contents.ts");
  assert.equal(parse("# Fitting with gauss\\_newton\n").title, "Fitting with gauss_newton");
  const [line] = toctreeLines("## The \\_fast\\_ run, a\\*b\n\n```toctree\n[[a]]\n```\n");
  assert.equal(line.group, "The _fast_ run, a*b");
});
