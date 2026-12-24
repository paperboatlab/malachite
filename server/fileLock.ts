// A lock between processes, for work that must not run twice at once on one folder or file (two servers opening one
// hub: Git's `init` and its index.lock, the line added to a .gitignore). `mkdir` is atomic everywhere; the folder holds
// the owner's pid, so a lock left by a process that died is taken over, and never one whose owner still runs, however
// long it works (`paperboat hub` takes the same folders by the same rule: its DirLock). The code that holds it is
// synchronous, like the Git calls it guards, so a process waits with Atomics.wait, for up to WAIT_MS.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { say } from "../shared/messages.ts";
import { diskFull } from "./disk.ts";
import { HubError } from "./hub.ts";

/** How long a lock is waited for, and after how long one that says no owner is nobody's. */
const WAIT_MS = 120_000;
/** What a lock is of, in the words a person reads when it can't be had. */
const NAMES: Record<string, string> = { "git.lock": "the hub's history", "hubs.lock": "the list of hubs" };
const held = new Map<string, number>();

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

const known = new Map<string, boolean>();
/** Whether the process `pid` was there when a lock made at `made` (ms) was, and so is its owner: a pid is given again
 *  (after a restart of the computer, soon). False too when the system doesn't say. The answer stays, and a lock is asked
 *  about every 50 ms. */
function thereAt(pid: number, made: number): boolean {
  const key = `${pid} ${made}`,
    was = known.get(key);
  if (was !== undefined) return was;
  let there = false;
  try {
    // how long it has run: [[dd-]hh:]mm:ss
    const ran = execFileSync("/bin/ps", ["-o", "etime=", "-p", String(pid)], {
      encoding: "utf8",
      timeout: 10_000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const m = /^(?:(?:(\d+)-)?(\d+):)?(\d+):(\d+)$/.exec(ran);
    if (m) {
      const [d, h, min, s] = m.slice(1).map((x) => Number(x ?? 0));
      there = Date.now() - (((d * 24 + h) * 60 + min) * 60 + s) * 1000 <= made + 10_000;
    }
  } catch {
    /* no ps here */
  }
  known.set(key, there);
  return there;
}

/** The pid in the lock, 0 when it says none: its owner is between mkdir and writing it (a few ms), or had no room. */
function owner(dir: string): number {
  try {
    return Number.parseInt(fs.readFileSync(path.join(dir, "pid"), "utf8"), 10) || 0;
  } catch {
    return 0;
  }
}

/** Whether a lock is nobody's: its owner is gone, or it is older than WAIT_MS and doesn't say whose it is, or names a
 *  process that wasn't there yet when it was made. */
function stale(dir: string, pid: number): boolean {
  if (pid && pid !== process.pid && !alive(pid)) return true;
  try {
    const made = fs.statSync(dir).mtimeMs;
    return Date.now() - made > WAIT_MS && !(pid && thereAt(pid, made));
  } catch {
    return false; // gone meanwhile
  }
}

const sleep = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Runs `fn` while holding the lock `dir` (a path that does not exist yet; its parent is made). Held again by the same
 *  process, it is not waited for twice. On a disk with no room for the lock, `fn` runs without it: a note is saved
 *  though the settings disk is full (malachite#535). */
export function withLock<T>(dir: string, fn: () => T): T {
  const n = held.get(dir) ?? 0;
  if (n) {
    held.set(dir, n + 1);
    try {
      return fn();
    } finally {
      held.set(dir, n);
    }
  }
  // before the loop: where the parent's path is a file this throws EEXIST too, which below means a held lock
  try {
    fs.mkdirSync(path.dirname(dir), { recursive: true });
  } catch (e) {
    if (diskFull(e)) return fn();
    throw e;
  }
  const until = Date.now() + WAIT_MS;
  for (let wait = 5; ; wait = Math.min(wait * 2, 50)) {
    try {
      fs.mkdirSync(dir);
      break;
    } catch (e) {
      if (diskFull(e)) return fn();
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      const pid = owner(dir);
      if (stale(dir, pid)) fs.rmSync(dir, { recursive: true, force: true });
      else if (Date.now() > until)
        throw new HubError(
          say("malachite.msg.server-failed", {
            error: `${NAMES[path.basename(dir)] ?? "the hub"} is in use by ${pid ? `process ${pid}` : "another program"}: try again when it is done`,
          }),
          409,
        );
      else sleep(wait);
    }
  }
  try {
    fs.writeFileSync(path.join(dir, "pid"), String(process.pid));
  } catch {
    /* a lock without its pid is still a lock: it ages out */
  }
  held.set(dir, 1);
  try {
    return fn();
  } finally {
    held.delete(dir);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
