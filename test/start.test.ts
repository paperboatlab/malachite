// Starting Malachite where something of the machine is in the way (malachite#562): it says what in one line, or goes on
// without what it can do without.
import "./ownFolders.ts";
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

test("--version says it, and an option it hasn't is refused: neither makes a folder of that name", () => {
  const dir = tmp(),
    main = path.resolve("server/main.ts"),
    { version } = JSON.parse(fs.readFileSync("package.json", "utf8"));
  const start = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [main, ...args], {
      cwd: dir,
      encoding: "utf8",
      timeout: 30_000,
      env: { ...process.env, PAPERBOAT_HOME: path.join(dir, "home") },
    });
    return [status, stdout.trim(), stderr.trim()];
  };
  try {
    assert.deepEqual(start("--version"), [0, `malachite ${version}`, ""]);
    assert.deepEqual(start("--verison"), [
      2,
      "",
      "malachite: --verison is not a command or an option · malachite --help lists them",
    ]);
    assert.deepEqual(fs.readdirSync(dir), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("with no file watcher to be had (inotify instances used up), the server starts all the same, and says so once", async () => {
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
      const asked = await fetch(`http://127.0.0.1:${port}/api/workspace`);
      assert.equal(asked.status, 200);
      const { notices } = (await asked.json()) as { notices: { id: string; title: string }[] };
      assert.deepEqual(
        notices.filter((n) => n.id === "malachite.msg.not-watched").map((n) => n.title),
        process.platform === "linux" ? ["hub doesn't show what other programs change"] : [],
      );
    } finally {
      watch.mock.restore();
      said.mock.restore();
      server?.closeAllConnections();
      server?.close();
    }
  });
});
