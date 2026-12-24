// A hub's `ignore`, case by case: test/data/hub-ignore.json, the table `paperboat hub` and @paperboat/client are held to
// too (paperboat's tests/data/hub-ignore.json). The copies must stay identical, byte for byte: its sha256 is beside it.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { after, test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { History } from "../server/history.ts";
import { type Entry, Hub, ignoreTest } from "../server/hub.ts";
import { tempDir } from "./browser.ts";

const data = path.join(path.dirname(fileURLToPath(import.meta.url)), "data");
const table = fs.readFileSync(path.join(data, "hub-ignore.json"));
const { cases } = JSON.parse(table.toString("utf8")) as {
  cases: { why: string; patterns: string; path: string; folds?: boolean; leftOut: boolean }[];
};

test("the table is the one its sha256 names", () => {
  const named = fs.readFileSync(path.join(data, "hub-ignore.json.sha256"), "utf8").split(/\s+/)[0];
  assert.equal(createHash("sha256").update(table).digest("hex"), named);
});

test("what a hub's ignore leaves out, as paperboat says it", () => {
  for (const c of cases)
    for (const folds of c.folds === undefined ? [true, false] : [c.folds])
      assert.equal(ignoreTest(c.patterns, folds)(c.path), c.leftOut, `${c.why}: ${c.patterns} · ${c.path}`);
});

const home = process.env.PAPERBOAT_HOME;
process.env.PAPERBOAT_HOME = tempDir("pb-");
after(() => {
  if (home === undefined) delete process.env.PAPERBOAT_HOME;
  else process.env.PAPERBOAT_HOME = home;
});
/** A hub with these files and this `ignore`; `shown` and `versioned`: its files as Files and the last version have them. */
function made(patterns: string, ...files: string[]) {
  const hub = new Hub(tempDir("hub-"));
  hub.set("ignore", patterns);
  const put = (f: string, text = "x\n") => {
    fs.mkdirSync(path.dirname(path.join(hub.root, f)), { recursive: true });
    fs.writeFileSync(path.join(hub.root, f), text);
  };
  for (const f of files) put(f);
  const all = (es: Entry[]): string[] => es.flatMap((e) => (e.children ? all(e.children) : [e.path]));
  const history = new History(hub);
  return {
    hub,
    history,
    put,
    shown: () => all(hub.tree()).sort(),
    versioned: (id = "HEAD") =>
      execFileSync("git", ["ls-tree", "-r", "-z", "--name-only", id], { cwd: history.gitDir, encoding: "utf8" })
        .split("\0")
        .filter((f) => f && !f.startsWith(".paperboat/"))
        .sort(),
  };
}

const versions = (folds: boolean) => (t: TestContext) => {
  disk(t, folds);
  const h = made("");
  for (const c of cases.filter((c) => (c.folds ?? folds) === folds)) {
    h.hub.set("ignore", c.patterns);
    h.history.excludes();
    h.put(c.path);
    h.history.save();
    const why = `${c.why}: ${c.patterns} · ${c.path}`;
    assert.deepEqual(h.shown(), c.leftOut ? [] : [c.path], `Files, ${why}`);
    assert.deepEqual(h.versioned(), h.shown(), `the version, ${why}`);
    assert.deepEqual(h.history.changed(), [], `nothing is unsaved, ${why}`);
    fs.rmSync(path.join(h.hub.root, c.path.split("/")[0]), { recursive: true });
  }
};
test("a version has what Files shows, and nothing that it leaves out", versions(false));
test("and so where the disk takes A and a for one name", versions(true));

test("a file with versions that Leave out takes away later is in no new one, and its old ones stay", async () => {
  const h = made("", "a.md", "café.md", "données/b.md"),
    first = h.history.save()!;
  assert.deepEqual(h.versioned(), ["a.md", "café.md", "données/b.md"]);
  h.hub.set("ignore", "caf?.md donn?es/");
  h.history.excludes();
  assert.deepEqual(
    (await h.history.diffSummary(first)).map((f) => [f.path, f.status]).filter(([f]) => !f.startsWith(".paperboat/")),
    [
      ["café.md", "deleted"],
      ["données/b.md", "deleted"],
    ],
  );
  h.history.save();
  assert.deepEqual(h.versioned(), ["a.md"]);
  assert.equal(fs.readFileSync(path.join(h.hub.root, "café.md"), "utf8"), "x\n", "the file itself stays");
  h.put("café.md", "changed\n");
  assert.equal(h.history.save(), null, "a change of it makes no version");
  assert.deepEqual(h.versioned(first), ["a.md", "café.md", "données/b.md"]);
  assert.equal(await h.history.show(first, "café.md"), "x\n");
});

test("a folder that is left out takes the name of a file with versions: the file is in no new one", () => {
  const h = made("caf?/", "café", "a.md");
  h.history.save();
  assert.deepEqual(h.versioned(), ["a.md", "café"]);
  fs.rmSync(path.join(h.hub.root, "café"));
  h.put("café/b.md");
  h.history.save();
  assert.deepEqual(h.versioned(), ["a.md"]);
  assert.deepEqual(h.history.changed(), []);
});

/** The hubs opened from here on are on a disk that takes `A` and `a` for one name, as a Mac's does, or on one that doesn't. */
function disk(t: TestContext, folds: boolean) {
  const there = fs.existsSync;
  t.mock.method(fs, "existsSync", (p: fs.PathLike) => (String(p).endsWith("HUB.TOML") ? folds : there(p)));
}

test("where A and a are one name, Leave out takes a file in either case out of Files and of the versions", (t) => {
  disk(t, true);
  for (const [patterns, out, shown] of [
    ["Out/ Draft.md *.LOG !Keep.log", ["a.log", "draft.md", "out/a.md", "sub/draft.md"], ["b.md", "keep.log"]],
    ["* !Keep.md", ["a.md"], ["keep.md"]],
    ["* !Été.md", ["a.md"], ["été.md"]],
    ["É*", ["école.md"], ["e.md"]],
  ] as const) {
    const h = made(patterns, ...out, ...shown);
    h.history.save();
    assert.deepEqual(h.shown(), shown, `Files: ${patterns}`);
    assert.deepEqual(h.versioned(), shown, `the version: ${patterns}`);
    assert.deepEqual(h.history.changed(), [], patterns);
  }
});

test("where A and a are two names in the hub but one on the disk the versions are on, the hub's disk counts", (t) => {
  disk(t, false);
  const h = made("Out/", "out/a.md"),
    config = path.join(h.history.gitDir, "config");
  // as Git sets it on a Mac's disk
  fs.writeFileSync(config, fs.readFileSync(config, "utf8").replace("[core]", "[core]\n\tignorecase = true"));
  new History(h.hub).save();
  assert.deepEqual(h.shown(), ["out/a.md"]);
  assert.deepEqual(h.versioned(), ["out/a.md"]);
});

test("an accent that is a character of its own, as a Mac writes it: Files and the versions agree", () => {
  const apart = "cafe\u0301.md";
  for (const patterns of ["caf?.md", "caf??.md", "caf\u00e9.md"]) {
    const h = made(patterns, apart);
    h.history.save();
    assert.deepEqual(h.versioned().length, h.shown().length, patterns);
  }
  // Git on a Mac has such names with the letter and its accent as one, and so has the hub there
  const here = Object.getOwnPropertyDescriptor(process, "platform")!;
  Object.defineProperty(process, "platform", { ...here, value: "darwin" });
  try {
    for (const patterns of ["caf?.md", "caf\u00e9.md", apart]) assert.ok(ignoreTest(patterns)(apart), patterns);
    assert.ok(!ignoreTest("caf??.md")(apart));
  } finally {
    Object.defineProperty(process, "platform", here);
  }
});
