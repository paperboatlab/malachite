// The control client: where the socket lives, and a missing paperboatd that must not end the server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runtimeDir } from "../server/control.ts";

test("an empty PAPERBOAT_RUNTIME_DIR counts as unset", () => {
  assert.equal(runtimeDir({ PAPERBOAT_RUNTIME_DIR: "", XDG_RUNTIME_DIR: "/run/user/7" }), "/run/user/7/paperboat");
  assert.equal(runtimeDir({ PAPERBOAT_RUNTIME_DIR: "/x", XDG_RUNTIME_DIR: "/run/user/7" }), "/x");
});

test("a $PAPERBOATD that isn't there doesn't end the process", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malachite-control-"));
  const control = path.resolve(import.meta.dirname, "../server/control.ts");
  // the client waits 20 s for the daemon: still alive after 1 s is enough
  const script = `import { Control } from ${JSON.stringify(control)};
new Control(${JSON.stringify(path.join(dir, "control.sock"))}).call("status").catch(() => {});
setTimeout(() => { console.log("alive"); process.exit(0); }, 1000);`;
  const env = { ...process.env, PAPERBOATD: path.join(dir, "missing-paperboatd"), PAPERBOAT_RUNTIME_DIR: dir };
  const out = await new Promise<string>((resolve) =>
    execFile(process.execPath, ["--input-type=module", "-e", script], { env }, (_e, stdout) => resolve(stdout)));
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(out.trim(), "alive");
});
