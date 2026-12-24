// The lock between processes (server/fileLock.ts): taken over when its owner is gone, never from one that still works,
// however old the lock is. `paperboat hub` has the same rule for the same folders.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { withLock } from "../server/fileLock.ts";
import { HubError } from "../server/hub.ts";
import { tempDir } from "./browser.ts";

/** A lock made five minutes ago by the process `pid`. */
function oldLock(pid: number) {
  const dir = path.join(tempDir("mlc-lock-"), "git.lock");
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, "pid"), String(pid));
  const then = Date.now() / 1000 - 300;
  fs.utimesSync(dir, then, then);
  return dir;
}

test("a lock is taken over when its owner is gone, or its pid is another process's by now", { timeout: 20_000 }, () => {
  const gone = Number(execFileSync(process.execPath, ["-p", "process.pid"], { encoding: "utf8" }));
  // this process started after the lock was made
  for (const pid of [gone, process.pid]) {
    const dir = oldLock(pid);
    assert.equal(
      withLock(dir, () => "done"),
      "done",
    );
    assert.equal(fs.existsSync(dir), false);
  }
});

test("two programs that find a dead program's lock at one moment go in one after the other", {
  timeout: 20_000,
}, async () => {
  const dir = oldLock(Number(execFileSync(process.execPath, ["-p", "process.pid"], { encoding: "utf8" })));
  // the one that was killed was removing another's
  fs.cpSync(dir, `${dir}.free`, { recursive: true });
  const at = (name: string) => path.join(path.dirname(dir), name);
  const nap = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  // the other program stops for a moment between looking at the lock and removing it
  const other = spawn(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import fs from "node:fs";
      import { withLock } from ${JSON.stringify(path.join(import.meta.dirname, "../server/fileLock.ts"))};
      const [dir, found, go, inside] = ${JSON.stringify([dir, at("found"), at("go"), at("inside")])};
      const remove = fs.rmSync;
      fs.rmSync = (what, how) => {
        if (what === dir && !fs.existsSync(found)) {
          fs.writeFileSync(found, "");
          for (let i = 0; i < 100 && !fs.existsSync(go); i++)
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
        }
        remove(what, how);
      };
      withLock(dir, () => fs.writeFileSync(inside, ""));`,
    ],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  const closed = once(other, "close");
  while (!fs.existsSync(at("found"))) await new Promise((r) => setTimeout(r, 10));
  withLock(dir, () => {
    if (fs.existsSync(at("inside"))) return; // it was there before
    fs.writeFileSync(at("go"), "");
    for (let i = 0; i < 100; i++) {
      assert.equal(fs.existsSync(at("inside")), false, "both are in");
      nap(10);
    }
  });
  assert.deepEqual(await closed, [0, null]);
  assert.ok(fs.existsSync(at("inside")));
  assert.deepEqual(fs.readdirSync(path.dirname(dir)).sort(), ["found", "inside"]);
});

/** The system's first process, when it has been there for longer than the lock: an owner that still runs. */
const up = () => {
  try {
    return /\d[-:]\d\d:\d\d|[1-9]\d:\d\d/.test(
      execFileSync("/bin/ps", ["-o", "etime=", "-p", "1"], { encoding: "utf8" }),
    );
  } catch {
    return false;
  }
};
test("an old lock whose owner still works is waited for", {
  timeout: 20_000,
  skip: !up() && "no process here is older than the lock",
}, async () => {
  const dir = oldLock(1);
  const lock = JSON.stringify(path.join(import.meta.dirname, "../server/fileLock.ts"));
  const waits = spawn(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import { withLock } from ${lock}; console.log("here"); withLock(${JSON.stringify(dir)}, () => console.log("in"));`,
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  let said = "";
  waits.stdout.setEncoding("utf8").on("data", (t: string) => {
    said += t;
  });
  const closed = once(waits, "close");
  while (!said.includes("here")) await new Promise((r) => setTimeout(r, 20));
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(said.trim(), "here");
  assert.equal(fs.readFileSync(path.join(dir, "pid"), "utf8"), "1");
  fs.rmSync(dir, { recursive: true });
  await closed;
  assert.equal(said.trim(), "here\nin");
});

test("a lock whose owner still works when the wait is over is refused in words, and stays its owner's", {
  timeout: 20_000,
  skip: !up() && "no process here is older than the lock",
}, (t) => {
  const dir = oldLock(1);
  // the wait goes by at once
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  t.mock.method(Atomics, "wait", () => t.mock.timers.tick(10_000));
  assert.throws(
    () => withLock(dir, () => assert.fail("it went in")),
    (e: Error) =>
      e instanceof HubError && e.message === "the hub's history is in use by process 1: try again when it is done",
  );
  assert.equal(fs.readFileSync(path.join(dir, "pid"), "utf8"), "1");
});
