// A hub's own files: the walk (server/hub.ts) and the note index, which list the same ones; its settings in `.paperboat/`
// (no `.malachite/` shim); and `commands.toml`, the hub commands that stay Malachite's.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { mock, test } from "node:test";
import { Control } from "../server/control.ts";
import { History } from "../server/history.ts";
import { Hub, peek } from "../server/hub.ts";
import { serve } from "../server/main.ts";
import { Index } from "../server/noteIndex.ts";
import { tempDir } from "./browser.ts";

const repoRoot = path.join(import.meta.dirname, "..");
const skipPosix = process.platform === "win32" ? "no POSIX links/modes" : false;

function makePaperboatHub(
  dir: string,
  { id, name, schema = 3, ignore }: { id: string; name: string; schema?: number; ignore?: string },
) {
  fs.mkdirSync(path.join(dir, ".paperboat"), { recursive: true });
  const lines = [`id = ${JSON.stringify(id)}`, `name = ${JSON.stringify(name)}`, `schema = ${schema}`];
  if (ignore !== undefined) lines.push(`ignore = ${JSON.stringify(ignore)}`);
  fs.writeFileSync(path.join(dir, ".paperboat", "hub.toml"), `${lines.join("\n")}\n`);
  return dir;
}

function writeAt(root: string, rel: string, content: string, mtimeMs?: number) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
  if (mtimeMs !== undefined) {
    const t = new Date(mtimeMs);
    fs.utimesSync(abs, t, t);
  }
  return abs;
}

test("Hub.files() skips transient per-entry ENOENT races while propagating hub-root errors", () => {
  const tmp = tempDir("mlc-ov-race-");
  try {
    const dir = makePaperboatHub(path.join(tmp, "hub"), { id: "h_race", name: "Race" });
    writeAt(dir, "keep.md", "# Keep\n");
    const vanished = writeAt(dir, "gone.md", "# Gone\n");
    const realStat = fs.statSync;
    const stub = mock.method(fs, "statSync", (p: fs.PathLike, opts?: fs.StatSyncOptions) => {
      if (String(p) === vanished) {
        const err = new Error(`ENOENT: no such file or directory, stat '${String(p)}'`) as NodeJS.ErrnoException;
        err.code = "ENOENT";
        throw err;
      }
      return realStat(p, opts);
    });
    try {
      const files = new Hub(dir, { readOnly: true }).files("");
      assert.deepEqual(
        files.map((f) => f.path),
        ["keep.md"],
      );
    } finally {
      stub.mock.restore();
    }

    // Hub root missing still propagates cleanly
    const missing = path.join(tmp, "does-not-exist");
    assert.throws(
      () => new Hub(missing, { readOnly: true }),
      (e: NodeJS.ErrnoException) => e.code === "ENOENT",
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("no legacy .malachite/ shim: peek returns null for a .malachite-only folder; commands.toml keeps only hub site, trust and untrust", () => {
  const tmp = tempDir("mlc-no-shim-");
  try {
    const legacy = path.join(tmp, "legacy");
    fs.mkdirSync(path.join(legacy, ".malachite"), { recursive: true });
    fs.writeFileSync(path.join(legacy, ".malachite", "hub.toml"), 'id = "h_old"\nname = "Old"\nschema = 3\n');
    assert.equal(peek(legacy), null, ".malachite/hub.toml is no longer recognized");

    // paperboat ships ten hub commands natively; site, trust and untrust stay Malachite's, registered here
    const cmds = fs.readFileSync(path.join(repoRoot, "commands.toml"), "utf8");
    assert.match(cmds, /^cli\s*=\s*"bin\/malachite"/m);
    assert.deepEqual(
      [...cmds.matchAll(/^name = "([^"]+)"/gm)].map((m) => m[1]),
      ["hub site", "hub trust", "hub untrust"],
    );
    assert.deepEqual(
      [...cmds.matchAll(/^id = "([^"]+)"/gm)].map((m) => m[1]),
      ["hub.site", "hub.trust", "hub.untrust"],
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a migrated hub's stale .malachite/out/ ignore entry is data: opening the hub leaves hub.toml as it is", () => {
  const tmp = tempDir("mlc-ov-stale-");
  try {
    const dir = makePaperboatHub(path.join(tmp, "hub"), {
      id: "h_stale",
      name: "Stale",
      ignore: ".malachite/out/ out/ *.tmp",
    });
    writeAt(dir, "a.md", "# a\n");
    const toml = path.join(dir, ".paperboat", "hub.toml");
    const before = fs.readFileSync(toml);
    const hub = new Hub(dir);
    assert.equal(hub.conf.ignore, ".malachite/out/ out/ *.tmp");
    new History(hub).save();
    assert.ok(fs.readFileSync(toml).equals(before), "hub.toml is not rewritten by an open");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("the index lists what the walk lists: no link, no file of a dot folder, however its path comes to update()", {
  skip: skipPosix,
}, () => {
  const tmp = tempDir("mlc-ov-links-");
  try {
    const dir = makePaperboatHub(path.join(tmp, "hub"), { id: "h_links", name: "Links" });
    writeAt(dir, "a.md", "# a\n");
    writeAt(dir, "real/z.md", "# z\n");
    const hub = new Hub(dir, { readOnly: true });
    const index = new Index(hub);
    index.build();
    const walk = () =>
      hub
        .files("")
        .map((f) => f.path)
        .sort();
    assert.deepEqual([...index.items.keys()].sort(), ["a.md", "real/z.md"]);

    // made after the index was built: a link to a file, a link to a folder, and what a dot folder or a name holds
    fs.symlinkSync("a.md", path.join(dir, "link.md"));
    fs.symlinkSync("real", path.join(dir, "linkdir"));
    writeAt(dir, ".hidden/x.md", "# hidden\n");
    writeAt(dir, "real/.dot.md", "# dot\n");
    writeAt(dir, "pending.tmp/x.md", "# tmp\n");
    const odd = ["link.md", "linkdir", "linkdir/z.md", ".hidden/x.md", "real/.dot.md", "pending.tmp/x.md"];
    assert.deepEqual(walk(), ["a.md", "real/z.md"], "the walk lists none of them");
    for (const p of odd) assert.equal(index.update(p), null, `update(${p})`);
    assert.deepEqual([...index.items.keys()].sort(), walk(), "update admitted none");
    // and as the watcher and the routes hand them over, a folder or a file
    index.apply(odd);
    assert.deepEqual([...index.items.keys()].sort(), walk(), "apply admitted none");

    // one that was a file and becomes a link leaves the index
    fs.rmSync(path.join(dir, "real", "z.md"));
    fs.symlinkSync("../a.md", path.join(dir, "real", "z.md"));
    index.apply(["real/z.md"]);
    assert.deepEqual([...index.items.keys()].sort(), ["a.md"]);
    assert.deepEqual(walk(), ["a.md"]);

    // and what is listed still comes in
    writeAt(dir, "real/new.md", "# new\n");
    assert.equal(index.update("real/new.md")?.path, "real/new.md");
    index.apply(["real"]);
    assert.deepEqual([...index.items.keys()].sort(), walk());

    // a folder that is moved, and a link left in its place: its files are the moved folder's now, not the link's
    writeAt(dir, "moved/m.md", "# m\n");
    index.apply(["moved"]);
    assert.ok(index.items.has("moved/m.md"));
    fs.renameSync(path.join(dir, "moved"), path.join(dir, "moved2"));
    fs.symlinkSync("moved2", path.join(dir, "moved"));
    index.apply(["moved", "moved2"]);
    assert.ok(!index.items.has("moved/m.md"), "nothing under the link");
    assert.ok(index.items.has("moved2/m.md"));
    assert.deepEqual([...index.items.keys()].sort(), walk());
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a link and a dot file made while the server runs are not in the list of files the page gets: it is still what the walk lists", {
  skip: skipPosix,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mlc-live-");
  try {
    const dir = makePaperboatHub(path.join(tmp, "hub"), { id: "h_live", name: "Live" });
    writeAt(dir, "a.md", "# a\n");
    writeAt(dir, "notes/b.md", "# b\n");
    writeAt(dir, "real/z.md", "# z\n");
    const oldHome = process.env.PAPERBOAT_HOME;
    process.env.PAPERBOAT_HOME = path.join(tmp, "home");
    const { server } = serve(dir, 0, new Control(path.join(tmp, "none.sock"), false));
    await new Promise((r) => server.once("listening", r));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const listed = async () =>
      ((await (await fetch(`${base}/api/index`)).json()) as { path: string }[]).map((f) => f.path).sort();
    try {
      assert.deepEqual(await listed(), ["a.md", "notes/b.md", "real/z.md"]);
      fs.symlinkSync("a.md", path.join(dir, "link.md"));
      fs.symlinkSync("real", path.join(dir, "linkdir"));
      fs.symlinkSync("../a.md", path.join(dir, "notes", "alias.md"));
      writeAt(dir, ".hidden/x.md", "# hidden\n");
      writeAt(dir, "notes/.dot.md", "# dot\n");
      // an API write at a dot folder's path, or through the link, reaches index.update with that path
      const put = (p: string) =>
        fetch(`${base}/api/note?path=${encodeURIComponent(p)}`, {
          method: "PUT",
          headers: { origin: base, "content-type": "application/json" },
          body: JSON.stringify({ text: "# api\n" }),
        });
      await put(".hidden/y.md");
      await put("linkdir/w.md");
      // a listed file made after them: once the page is given it, the watcher has handled the rest of the batch too
      writeAt(dir, "notes/after.md", "# after\n");
      const until = Date.now() + 10_000;
      while (!(await listed()).includes("notes/after.md")) {
        assert.ok(Date.now() < until, "the list never followed the files");
        await new Promise((r) => setTimeout(r, 100));
      }
      await new Promise((r) => setTimeout(r, 600)); // and the watcher's own delay, for the events behind it
      const now = await listed();
      // the write through the link made a file of real/ (real/w.md), which is listed once, under the folder's own name
      assert.deepEqual(now, ["a.md", "notes/after.md", "notes/b.md", "real/w.md", "real/z.md"]);
      assert.deepEqual(
        now,
        new Hub(dir, { readOnly: true })
          .files("")
          .map((f) => f.path)
          .sort(),
      );
    } finally {
      server.closeAllConnections();
      server.close();
      process.env.PAPERBOAT_HOME = oldHome;
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
