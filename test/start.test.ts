// Starting Malachite where something of the machine is in the way (malachite#562): it says what in one line, or goes on
// without what it can do without.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mock, test } from "node:test";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";

const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "mlc-start-")));
const asRoot = process.platform === "win32" || process.getuid?.() === 0;

/** Runs `f` with a Paperboat home of its own. */
async function withHome(dir: string, f: () => unknown) {
  const was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(dir, "home");
  try {
    await f();
  } finally {
    process.env.PAPERBOAT_HOME = was;
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("a hub.toml that is a folder, or can't be read, stops the start with one line naming it", async () => {
  const dir = tmp();
  await withHome(dir, () => {
    const start = (hub: string) =>
      spawnSync(process.execPath, ["server/main.ts", hub, "--port", "0"], {
        encoding: "utf8",
        timeout: 30_000,
        env: { ...process.env },
      });
    const hub = (name: string) => {
      const file = path.join(dir, name, ".paperboat", "hub.toml");
      fs.mkdirSync(path.dirname(file), { recursive: true });
      return { root: path.join(dir, name), file };
    };
    const folder = hub("folder");
    fs.mkdirSync(folder.file);
    let started = start(folder.root);
    assert.equal(started.status, 1);
    assert.equal(started.stderr.trim(), `malachite: ${folder.file} is a folder`);
    if (asRoot) return;
    const locked = hub("locked");
    fs.writeFileSync(locked.file, 'id = "h_locked"\nschema = 3\n', { mode: 0 });
    started = start(locked.root);
    assert.equal(started.status, 1);
    assert.equal(started.stderr.trim(), `malachite: ${locked.file} can't be read: no permission`);
  });
});

test("with no file watcher to be had (inotify instances used up), the server starts all the same", async () => {
  const dir = tmp();
  await withHome(dir, async () => {
    fs.mkdirSync(path.join(dir, "hub"));
    const watch = mock.method(fs, "watch", () => {
      throw Object.assign(new Error("EMFILE: too many open files, watch"), { code: "EMFILE" });
    });
    const said = mock.method(console, "error", () => {});
    let server: ReturnType<typeof serve>["server"] | undefined;
    try {
      server = serve(path.join(dir, "hub"), 0, new Control(path.join(dir, "none.sock"), false)).server;
      await new Promise((r) => server!.once("listening", r));
      const port = (server.address() as { port: number }).port;
      assert.equal((await fetch(`http://127.0.0.1:${port}/api/workspace`)).status, 200);
    } finally {
      watch.mock.restore();
      said.mock.restore();
      server?.closeAllConnections();
      server?.close();
    }
  });
});
