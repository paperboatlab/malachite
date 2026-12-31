// .paperboat/reader.toml: how Malachite reader shows a hub. Its defaults, each key, values that read as their
// default and say why, the rest of the file kept as written, its routes, and that it belongs to the hub (versioned,
// kept by an example's copy, shown in All files).
import "./ownFolders.ts";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { History } from "../server/history.ts";
import { detach, Hub } from "../server/hub.ts";
import { serve } from "../server/main.ts";
import {
  ACCENTS,
  pictureSize,
  readerConf,
  readerFile,
  readerLinks,
  readerValues,
  setReader,
  withReaderKey,
} from "../server/readerConf.ts";
import { kitIcons } from "../server/icons.ts";

const tmp = (p: string) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));
process.env.PAPERBOAT_HOME = tmp("reader-pb-");

/** A PNG's first bytes: its signature and IHDR with this size (all pictureSize reads). */
const png = (w: number, h: number) => {
  const b = Buffer.alloc(33);
  b.writeUInt32BE(0x89504e47, 0);
  b.writeUInt32BE(0x0d0a1a0a, 4);
  b.writeUInt32BE(13, 8);
  b.write("IHDR", 12, "latin1");
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  return b;
};

function hubWith(files: Record<string, string | Buffer>): Hub {
  const root = tmp("reader-hub-");
  for (const [p, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
    fs.writeFileSync(path.join(root, p), text);
  }
  return new Hub(root);
}
const notesOf = (hub: Hub) =>
  (fs.readdirSync(hub.root, { recursive: true }) as string[]).filter((p) => p.endsWith(".md") && !p.startsWith("."));
const read = (hub: Hub) => fs.readFileSync(readerFile(hub.root), "utf8");

test("no reader.toml: the defaults, and nothing wrong", () => {
  const hub = hubWith({ "index.md": "# Guide\n" });
  assert.deepEqual(readerConf(hub, notesOf(hub)), {
    title: "Malachite reader",
    own: false,
    platform: false,
    icon: null,
    accent: "green",
    links: [],
    wrongLinks: [],
    start: "index.md",
    other_pages: "listed",
    margin: "normal",
    on_this_page: "shown",
    hidden: [],
    shots_scale: 1,
    written: { title: "", icon: "", accent: "", start: "", other_pages: "", margin: "", on_this_page: "", hidden: "" },
    wrong: {},
  });
});

test("each key, as written: the hub's title and icon, another start, other pages hidden, the Zen margin", () => {
  const hub = hubWith({
    "index.md": "# Guide\n",
    "guide/start.md": "# Start\n",
    "assets/mark.png": png(64, 64),
    ".paperboat/reader.toml":
      '# mine\ntitle = "Simplicial user guide"  # the bar\nicon = \'assets/mark.png\'\nstart = "guide/start.md"\nother_pages = "hidden"\nmargin = "zen"\n',
  });
  const c = readerConf(hub, notesOf(hub));
  assert.equal(c.title, "Simplicial user guide");
  assert.equal(c.own, true);
  assert.equal(c.icon, "assets/mark.png");
  assert.equal(c.start, "guide/start.md");
  assert.equal(c.other_pages, "hidden");
  assert.equal(c.margin, "zen");
  assert.deepEqual(c.wrong, {});
});

test("wrong values read as their defaults, and say why", () => {
  const hub = hubWith({
    "a.md": "# A\n",
    "b/c.md": "# C\n",
    "wide.png": png(200, 100),
    "notes.txt": "not a picture",
    ".paperboat/reader.toml": 'title = 42\nicon = "wide.png"\nstart = "gone.md"\nother_pages = "folded"\n',
  });
  const c = readerConf(hub, notesOf(hub));
  assert.equal(c.title, "Malachite reader", "a title that isn't text is the default");
  assert.equal(c.wrong.title?.id, "malachite.msg.reader-not-text");
  assert.equal(c.icon, null, "not square: Malachite's mark");
  assert.equal(c.wrong.icon?.title, "The icon wide.png isn't square");
  assert.equal(c.wrong.icon?.detail, "200 × 100: the reader shows Malachite's mark");
  assert.equal(c.start, "a.md", "the first note by path");
  assert.equal(c.wrong.start?.title, "The start note gone.md isn't in the hub");
  assert.equal(c.other_pages, "listed");
  assert.equal(c.wrong.other_pages?.id, "malachite.msg.reader-other-pages");

  fs.writeFileSync(readerFile(hub.root), 'icon = "missing.png"\n');
  assert.equal(readerConf(hub, notesOf(hub)).wrong.icon?.id, "malachite.msg.reader-icon-missing");
  fs.writeFileSync(readerFile(hub.root), 'icon = "notes.txt"\n');
  assert.equal(readerConf(hub, notesOf(hub)).wrong.icon?.id, "malachite.msg.reader-icon-not-picture");
  fs.writeFileSync(readerFile(hub.root), 'icon = "../outside.png"\n');
  assert.equal(
    readerConf(hub, notesOf(hub)).wrong.icon?.id,
    "malachite.msg.reader-icon-missing",
    "never out of the hub",
  );
  // no index.md and no file: the default start says so too
  fs.rmSync(readerFile(hub.root));
  assert.equal(readerConf(hub, notesOf(hub)).wrong.start?.detail, "the reader opens on a.md, the first note by path");
});

test("shots_scale: a number from 1 to 4, written by hand; anything else is said, and the pictures stay as they are", () => {
  const hub = hubWith({ "index.md": "# Guide\n", ".paperboat/reader.toml": "" });
  const conf = (value: string) => {
    fs.writeFileSync(readerFile(hub.root), `title = "Guide"\nshots_scale = ${value}\n`);
    return readerConf(hub, notesOf(hub));
  };
  for (const [value, scale] of [
    ["2", 2],
    ["2.0  # taken at 2x", 2],
    ["1.5", 1.5],
    ["1", 1],
    ["4", 4],
  ] as const) {
    assert.equal(conf(value).shots_scale, scale, value);
    assert.deepEqual(conf(value).wrong, {}, value);
  }
  for (const value of ['"2"', "0.5", "0", "-2", "5", "true", "nan", "[2]"]) {
    const c = conf(value);
    assert.equal(c.shots_scale, 1, value);
    assert.equal(c.wrong.shots_scale?.title, `shots_scale is a number from 1 to 4, not ${value}`);
  }
  // a key set in Settings leaves the line as it is written, and it is no setting of the pane or of hub config
  conf("2  # taken at 2x");
  setReader(hub, "title", "Our guide");
  assert.equal(read(hub), 'title = "Our guide"\nshots_scale = 2  # taken at 2x\n');
  assert.throws(() => setReader(hub, "shots_scale", "3"), /shots_scale is not a reader setting/);
});

test("margin: Zen, Normal or Fill; anything else reads and is written as Normal", () => {
  const hub = hubWith({ "index.md": "# Guide\n" });
  assert.equal(readerConf(hub, notesOf(hub)).margin, "normal", "no file: Normal");
  for (const [written, margin] of [
    ["zen", "zen"],
    ["normal", "normal"],
    ["fill", "fill"],
    ["wide", "normal"],
    ["", "normal"],
  ]) {
    fs.writeFileSync(readerFile(hub.root), `margin = "${written}"\n`);
    const c = readerConf(hub, notesOf(hub));
    assert.equal(c.margin, margin, written);
    assert.equal(c.written.margin, written, "the file's own text, for the pane");
    assert.equal(
      c.wrong.margin?.title,
      written === "wide" ? 'margin is "zen", "normal" or "fill", not "wide"' : undefined,
      "a margin there isn't is said",
    );
  }
  fs.writeFileSync(readerFile(hub.root), "margin = 3\n");
  const notText = readerConf(hub, notesOf(hub));
  assert.equal(notText.margin, "normal");
  assert.equal(notText.wrong.margin?.id, "malachite.msg.reader-not-text");

  // set from the pane: the preset in its place; back at Normal (or an unknown value) the line leaves
  fs.rmSync(readerFile(hub.root));
  setReader(hub, "margin", " zen ");
  assert.match(read(hub), /^margin = "zen"$/m);
  assert.equal(readerConf(hub, notesOf(hub)).margin, "zen");
  setReader(hub, "margin", "fill");
  assert.match(read(hub), /^margin = "fill"$/m);
  setReader(hub, "margin", "wide");
  assert.ok(!fs.existsSync(readerFile(hub.root)), "an unknown value is Normal: the key goes, and the file with it");
  const log = hub.events(50).filter((e) => "action" in e && e.action === "hub.reader");
  assert.deepEqual(
    [...log].reverse().map((e) => ("details" in e ? e.details?.to : undefined)), // newest first
    ["zen", "fill", "normal"],
    "one event a change",
  );
});

test("pictures' sizes: PNG, GIF, JPEG, WebP, SVG", () => {
  assert.deepEqual(pictureSize(png(32, 16)), { width: 32, height: 16 });
  const gif = Buffer.from("GIF89a\x20\x00\x20\x00", "latin1");
  assert.deepEqual(pictureSize(gif), { width: 32, height: 32 });
  // SOI, an APP0 of 16 bytes, then SOF0 with height 48, width 64
  const jpeg = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
    Buffer.alloc(14),
    Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x30, 0x00, 0x40, 0x03]),
  ]);
  assert.deepEqual(pictureSize(jpeg), { width: 64, height: 48 });
  const webp = Buffer.alloc(30);
  webp.write("RIFF", 0, "latin1");
  webp.write("WEBPVP8X", 8, "latin1");
  webp.writeUIntLE(99, 24, 3);
  webp.writeUIntLE(99, 27, 3);
  assert.deepEqual(pictureSize(webp), { width: 100, height: 100 });
  assert.deepEqual(pictureSize(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">')), {
    width: 24,
    height: 24,
  });
  assert.deepEqual(pictureSize(Buffer.from('<svg width="10px" height="20" viewBox="0 0 1 1">')), {
    width: 10,
    height: 20,
  });
  assert.equal(pictureSize(Buffer.from("plain text")), null);
  // only a size the drawing says itself: 0 by 0 where it says none, null where it says one the page is left to read
  const own = (attrs: string) => pictureSize(Buffer.from(`<svg ${attrs} viewBox="0 0 24 24">`), true);
  assert.deepEqual(own(""), { width: 0, height: 0 });
  assert.deepEqual(own('width="100%" height="100%" stroke-width="2"'), { width: 0, height: 0 });
  assert.equal(own('width="4cm" height="2cm"'), null);
  assert.equal(own('width="120"'), null);
  assert.equal(pictureSize(Buffer.from("<svg>"), true), null);
  // a photo its EXIF turns a quarter is shown that way: an APP1 with one entry, orientation 6, before the SOF0
  const exif = Buffer.concat([
    Buffer.from("Exif\0\0MM\0*", "latin1"),
    Buffer.from([0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]),
  ]);
  const turned = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, exif.length + 2]),
    exif,
    Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x30, 0x00, 0x40, 0x03]),
  ]);
  assert.deepEqual(pictureSize(turned), { width: 48, height: 64 });
});

test("a key is changed in its place: the rest of the file stays as written; one back at its default goes", () => {
  const text =
    '# Ours: keep this\ntitle = "Old"   # the bar\nfuture = { a = 1 }\n\n[extra]\nstart = "not the reader\'s"\n';
  const t1 = withReaderKey(text, "title", 'The "new" one')!;
  assert.equal(
    t1,
    '# Ours: keep this\ntitle = "The \\"new\\" one"   # the bar\nfuture = { a = 1 }\n\n[extra]\nstart = "not the reader\'s"\n',
  );
  assert.equal(readerValues(t1).title, 'The "new" one');
  const t2 = withReaderKey(t1, "other_pages", "hidden")!;
  assert.match(t2, /^future = \{ a = 1 \}\nother_pages = "hidden"\n\n\[extra\]/m, "before the first table");
  assert.equal(readerValues(t2).start, "", "a table's key isn't the reader's");
  const t3 = withReaderKey(withReaderKey(t2, "title", "")!, "other_pages", "listed")!;
  assert.equal(t3, text.replace('title = "Old"   # the bar\n', ""), "defaults leave the file");
  // a file of Malachite's own with only its default keys left goes
  const made = withReaderKey("", "title", "Guide")!;
  assert.match(made, /^# How Malachite reader shows this hub/);
  assert.equal(withReaderKey(made, "title", ""), null);
  // one that an earlier Malachite made too: its first comment named another way to set the keys
  const older = made.replace("› Reader.", "› Reader or `paperboat hub config`.");
  assert.notEqual(older, made);
  assert.equal(withReaderKey(older, "title", ""), null);
});

test("setReader: checked, written, logged; the file goes when all are defaults", () => {
  const hub = hubWith({ "index.md": "# Guide\n", "img/m.png": png(8, 8) });
  setReader(hub, "title", "  My guide ");
  setReader(hub, "icon", "/img/m.png");
  assert.deepEqual(readerValues(read(hub)), {
    title: "My guide",
    icon: "img/m.png",
    accent: "",
    start: "",
    other_pages: "",
    margin: "",
    on_this_page: "",
    hidden: "",
  });
  setReader(hub, "start", "index.md");
  assert.doesNotMatch(read(hub), /start/, "the default isn't written");
  assert.throws(() => setReader(hub, "colour", "red"), /not a reader setting/);
  assert.throws(() => setReader(hub, "other_pages", "folded"), /"listed" or "hidden"/);
  assert.throws(() => setReader(hub, "on_this_page", "folded"), /"shown" or "hidden"/);
  assert.throws(() => setReader(hub, "title", "two\nlines"), /one line/);
  assert.throws(
    () => setReader(hub, "icon", "../x.png"),
    (e: Error) => /outside|hub/.test(e.message),
  );
  const log = hub.events(50).filter((e) => "action" in e && e.action === "hub.reader");
  assert.equal(log.length, 2, "one event a change");
  setReader(hub, "title", "");
  setReader(hub, "icon", "");
  assert.ok(!fs.existsSync(readerFile(hub.root)), "nothing but defaults: no file");
});

test("on_this_page: shown or hidden; anything else reads as shown and says why; written in its place, gone when shown", () => {
  const hub = hubWith({ "index.md": "# Guide\n" });
  assert.equal(readerConf(hub, notesOf(hub)).on_this_page, "shown", "no file: shown");
  for (const written of ["shown", "hidden"] as const) {
    fs.mkdirSync(path.dirname(readerFile(hub.root)), { recursive: true });
    fs.writeFileSync(readerFile(hub.root), `on_this_page = "${written}"\n`);
    const c = readerConf(hub, notesOf(hub));
    assert.equal(c.on_this_page, written);
    assert.equal(c.written.on_this_page, written, "the file's own text, for the pane");
    assert.deepEqual(c.wrong, {});
  }
  fs.writeFileSync(readerFile(hub.root), 'on_this_page = "folded"\n');
  const bad = readerConf(hub, notesOf(hub));
  assert.equal(bad.on_this_page, "shown");
  assert.equal(bad.wrong.on_this_page?.id, "malachite.msg.reader-on-this-page");
  fs.writeFileSync(readerFile(hub.root), "on_this_page = true\n");
  assert.equal(readerConf(hub, notesOf(hub)).wrong.on_this_page?.id, "malachite.msg.reader-not-text");
  fs.rmSync(readerFile(hub.root));
  setReader(hub, "on_this_page", " hidden ");
  assert.match(read(hub), /^on_this_page = "hidden"$/m);
  assert.equal(readerConf(hub, notesOf(hub)).on_this_page, "hidden");
  setReader(hub, "on_this_page", "shown");
  assert.ok(!fs.existsSync(readerFile(hub.root)), "shown is the default: it leaves the file");
});

test("accent: one of the kit's five; anything else reads as green and says why; written in its place, gone when green", () => {
  const kit = fs.readFileSync("node_modules/@paperboatlab/ui/src/reader/readerModel.ts", "utf8");
  const list = /READER_ACCENTS = \[([^\]]*)\]/.exec(kit)?.[1] ?? "";
  assert.deepEqual(
    [...list.matchAll(/value: "(\w+)"/g)].map((m) => m[1]),
    [...ACCENTS],
    "the kit's READER_ACCENTS",
  );
  const hub = hubWith({ "index.md": "# Guide\n", ".paperboat/reader.toml": 'accent = "teal"\n' });
  const bad = readerConf(hub, notesOf(hub));
  assert.equal(bad.accent, "green");
  assert.equal(bad.written.accent, "teal");
  assert.equal(bad.wrong.accent?.id, "malachite.msg.reader-accent");
  setReader(hub, "accent", " purple ");
  assert.equal(readerConf(hub, notesOf(hub)).accent, "purple");
  assert.deepEqual(readerConf(hub, notesOf(hub)).wrong, {});
  assert.throws(() => setReader(hub, "accent", "#aabbcc"), /not "#aabbcc"/);
  assert.match(read(hub), /^accent = "purple"$/m, "a refused one changes nothing");
  setReader(hub, "accent", "green");
  assert.ok(!fs.existsSync(readerFile(hub.root)), "green is the default: it leaves the file");
});

const LINK = (title: string, icon = "github", url = "https://example.org") =>
  `[[links]]\ntitle = "${title}"\nicon = "${icon}"\nurl = "${url}"\n`;

test("[[links]]: those that can be drawn, three at most; each of the others says why", {
  skip: !kitIcons().github && "no dist/icons.json (npm run build)",
}, () => {
  const { links, wrongLinks } = readerLinks(
    `title = "Lab"\n\n[[links]] # one\ntitle = 'Our lab' # its name\nicon="github"\nurl = "https://example.org/a#b"\n\n` +
      `[other]\ntitle = "Not a link"\n\n${LINK("Mail", "comment", "mailto:lab@example.org")}`,
  );
  assert.deepEqual(links, [
    { title: "Our lab", icon: "github", url: "https://example.org/a#b" },
    { title: "Mail", icon: "comment", url: "mailto:lab@example.org" },
  ]);
  assert.deepEqual(wrongLinks, []);
  const ids = (text: string) => readerLinks(text).wrongLinks.map((w) => w.id.replace("malachite.msg.reader-", ""));
  for (const [text, id] of [
    [LINK(""), "link-title"],
    ['[[links]]\nicon = "github"\nurl = "https://example.org"\n', "link-title"],
    [LINK("A", "nothing"), "link-icon"],
    [LINK("A", "toString"), "link-icon"],
    [LINK("A", "github", "javascript:alert(1)"), "link-url"],
    [LINK("A", "github", "file:///etc/hosts"), "link-url"],
    [LINK("A", "github", "notes/a.md"), "link-url"],
    [LINK("A", "github", "https://"), "link-url"],
    ['[[links]]\ntitle = "A"\nicon = "github"\nurl = 3\n', "link-url"],
  ]) {
    assert.deepEqual(readerLinks(text).links, [], text);
    assert.deepEqual(ids(text), [id], text);
  }
  // a setting of the reader under a link is the link's, so it does nothing: said, and the link is drawn all the same
  const below = readerLinks(`margin = "zen"\n${LINK("A")}shots_scale = 2\nmargin = "fill"\nnote = "ours"\n`);
  assert.equal(below.links.length, 1);
  assert.deepEqual(
    below.wrongLinks.map((w) => w.title),
    ["margin", "shots_scale"].map((k) => `${k} stands below a [[links]] line in reader.toml`),
  );
  const many = readerLinks(["A", "B", "C", "D", "E"].map((t) => LINK(t)).join("\n") + LINK("F", "nothing"));
  assert.deepEqual(
    many.links.map((l) => l.title),
    ["A", "B", "C"],
  );
  assert.deepEqual(
    many.wrongLinks.map((w) => w.title),
    ["The link F asks for an icon there isn't: nothing", "The link D is one too many", "The link E is one too many"],
  );
});

test("a setting changed keeps the links as written, and the last one gone keeps the file", () => {
  const links = `# our links\n${LINK("Lab")}`;
  const hub = hubWith({ "index.md": "# Guide\n", ".paperboat/reader.toml": `title = "Lab"\n\n${links}` });
  setReader(hub, "accent", "blue");
  assert.equal(read(hub), `title = "Lab"\naccent = "blue"\n\n${links}`);
  setReader(hub, "title", "");
  setReader(hub, "accent", "green");
  assert.equal(read(hub).trim(), links.trim());
});

test("reader.toml belongs to the hub: versioned, kept by an example's copy, shown in All files", () => {
  const hub = hubWith({ "index.md": "# Guide\n" }),
    h = new History(hub);
  h.save();
  setReader(hub, "title", "Guide");
  fs.mkdirSync(path.join(hub.root, ".paperboat", "out"), { recursive: true });
  fs.writeFileSync(path.join(hub.root, ".paperboat", "out", "x.json"), "{}");
  assert.ok(h.save(), "a version of it");
  const files = execFileSync("git", ["ls-tree", "-r", "--name-only", "HEAD"], {
    env: { ...process.env, GIT_DIR: path.join(process.env.PAPERBOAT_HOME!, "hubs", hub.id, "git") },
    encoding: "utf8",
  });
  assert.match(files, /^\.paperboat\/reader\.toml$/m);
  assert.doesNotMatch(files, /\.paperboat\/out/);
  const dot = hub.shown().find((e) => e.path === ".paperboat");
  assert.deepEqual(
    dot?.children?.map((e) => e.path),
    [".paperboat/hub.toml", ".paperboat/reader.toml"],
  );
  const copy = tmp("reader-copy-");
  fs.cpSync(hub.root, copy, { recursive: true });
  detach(copy);
  assert.deepEqual(fs.readdirSync(path.join(copy, ".paperboat")).sort(), ["hub.toml", "reader.toml"]);
});

test("routes: GET /api/reader/conf, POST /api/hub/reader and its refusals", async () => {
  const hub = hubWith({ "index.md": "# Guide\n", "m.png": png(4, 4) });
  const { server } = serve(hub.root, 0, new Control(path.join(hub.root, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const port = (server.address() as import("node:net").AddressInfo).port;
  const call = (method: string, url: string, body?: object) =>
    fetch(`http://127.0.0.1:${port}${url}`, {
      method,
      headers: { "content-type": "application/json", origin: `http://127.0.0.1:${port}` },
      body: body && JSON.stringify(body),
    }).then(async (r) => ({ status: r.status, json: await r.json() }));
  try {
    const g = await call("GET", "/api/reader/conf");
    assert.equal(g.status, 200, JSON.stringify(g.json));
    assert.equal(g.json.title, "Malachite reader");
    const s = await call("POST", "/api/hub/reader", { key: "icon", value: "m.png" });
    assert.equal(s.status, 200, JSON.stringify(s.json));
    assert.equal(s.json.icon, "m.png");
    assert.equal(s.json.written.icon, "m.png");
    assert.match(read(hub), /^icon = "m\.png"$/m);
    const bad = await call("POST", "/api/hub/reader", { key: "theme", value: "dark" });
    assert.equal(bad.status, 400);
    assert.equal(bad.json.id, "malachite.msg.not-a-reader-setting");
    assert.equal((await call("POST", "/api/hub/reader", { key: "other_pages", value: "x" })).status, 400);
    const m = await call("POST", "/api/hub/reader", { key: "margin", value: "fill" });
    assert.equal(m.status, 200, JSON.stringify(m.json));
    assert.equal(m.json.margin, "fill");
    assert.match(read(hub), /^margin = "fill"$/m);
  } finally {
    server.close();
  }
});
