// Closing a hub waits for its version, not for the history to be packed into the hub: packing takes as long as the
// history is big. A `git` before the real one in PATH takes its time over a bundle, as a big history does. Not on
// Windows, where the stand-in can't be run.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { History } from "../server/history.ts";
import { Hub, machine } from "../server/hub.ts";
import { serve } from "../server/main.ts";
import { makeHub, tempDir } from "./browser.ts";

const skip = process.platform === "win32" ? "a shell script stands in for Git" : false;
const git = skip ? "" : execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();

/** A hub with a server's home of its own, where a bundle takes `seconds` to write. */
function rig(seconds: number) {
  const tmp = tempDir("mlc-packs-"),
    root = makeHub(path.join(tmp, "hub"), { id: "h_packs", name: "Furuta Lab" }),
    home = path.join(tmp, "home"),
    bin = path.join(tmp, "bin"),
    bundle = path.join(root, ".paperboat", "history", `${machine()}.bundle`);
  fs.writeFileSync(path.join(root, "a.md"), "# A\n");
  fs.mkdirSync(home);
  fs.mkdirSync(bin);
  fs.writeFileSync(
    path.join(bin, "git"),
    `#!/bin/sh\nif [ "$1 $2" = "bundle create" ]; then sleep ${seconds}; fi\nexec '${git}' "$@"\n`,
    { mode: 0o755 },
  );
  const was = { home: process.env.PAPERBOAT_HOME, path: process.env.PATH };
  process.env.PAPERBOAT_HOME = home;
  process.env.PATH = `${bin}${path.delimiter}${was.path}`;
  let server: ReturnType<typeof serve>["server"] | undefined;
  const stop = () => new Promise((r) => (server ? server.close(r) : r(undefined)));
  return {
    root,
    bundle,
    /** Whether the bundle in the hub ends at the newest version. */
    packed() {
      if (!fs.existsSync(bundle)) return false;
      const run = (...args: string[]) => execFileSync(git, args, { encoding: "utf8" });
      const newest = run("--git-dir", path.join(home, "hubs", "h_packs", "git"), "rev-parse", "main").trim();
      return run("bundle", "list-heads", bundle).startsWith(`${newest} `);
    },
    stop,
    /** A server on the hub: what `POST /api/workspace` answers. */
    async open() {
      const app = serve(root, 0, new Control(path.join(tmp, "none.sock"), false)).server;
      server = app;
      await new Promise((r) => app.once("listening", r));
      const base = `http://127.0.0.1:${(app.address() as { port: number }).port}`;
      return async (body: object) => {
        const r = await fetch(`${base}/api/workspace`, {
          method: "POST",
          headers: { origin: base, "content-type": "application/json", connection: "close" },
          body: JSON.stringify(body),
        });
        assert.equal(r.status, 200, await r.text());
      };
    },
    async end() {
      await stop(); // a test that failed leaves none listening
      process.env.PATH = was.path;
      if (was.home === undefined) delete process.env.PAPERBOAT_HOME;
      else process.env.PAPERBOAT_HOME = was.home;
      fs.rmSync(tmp, { recursive: true, force: true });
    },
  };
}

async function until(done: () => boolean) {
  for (const end = Date.now() + 30_000; !done(); await new Promise((r) => setTimeout(r, 50)))
    assert.ok(Date.now() < end, "never");
}

test("Close hub answers before the history is packed, and it is packed after", { skip }, async () => {
  const r = rig(2);
  try {
    const post = await r.open();
    fs.writeFileSync(path.join(r.root, "b.md"), "# B\n");
    await post({});
    assert.equal(r.packed(), false, "the close waited for the bundle");
    await until(() => r.packed());
  } finally {
    await r.end();
  }
});

test("a server that stops while a bundle is written writes it first", { skip }, async () => {
  const r = rig(2);
  try {
    const post = await r.open();
    fs.writeFileSync(path.join(r.root, "b.md"), "# B\n");
    await post({});
    await r.stop();
    assert.equal(r.packed(), true);
    assert.deepEqual(fs.readdirSync(path.dirname(r.bundle)), [path.basename(r.bundle)], "nothing half written stays");
  } finally {
    await r.end();
  }
});

test("a bundle is written into a file of its own, packed at once or behind", { skip }, async () => {
  const r = rig(0);
  try {
    const history = new History(new Hub(r.root));
    history.save();
    // files that are there with names like a temporary file's stay as they are
    fs.mkdirSync(path.dirname(r.bundle), { recursive: true });
    const beside = [`${r.bundle}.${process.pid}.tmp`, `${r.bundle}.${process.pid}.later.tmp`];
    for (const f of beside) fs.writeFileSync(f, "a marker\n");
    history.pack();
    assert.equal(r.packed(), true);
    fs.writeFileSync(path.join(r.root, "b.md"), "# B\n");
    history.save();
    history.packSoon(assert.fail);
    await until(() => r.packed());
    for (const f of beside) assert.equal(fs.readFileSync(f, "utf8"), "a marker\n", f);
  } finally {
    await r.end();
  }
});

test("a bundle that has the newest version is not written again", { skip }, async () => {
  const r = rig(0);
  try {
    const history = new History(new Hub(r.root));
    history.save();
    history.pack();
    assert.equal(r.packed(), true);
    const file = () => fs.statSync(r.bundle).ino;
    const first = file();
    history.pack();
    assert.equal(file(), first);
    fs.writeFileSync(path.join(r.root, "b.md"), "# B\n");
    history.save();
    history.packSoon(assert.fail);
    history.packSoon(assert.fail); // one for the file at a time
    await until(() => r.packed());
    assert.notEqual(file(), first);
  } finally {
    await r.end();
  }
});
