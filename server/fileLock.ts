// A lock between processes, for work that must not run twice at once on one folder or file (two servers opening one
// hub: Git's `init` and its index.lock, the line added to a .gitignore). It is a folder holding the owner's pid, so a
// lock left by a process that died is taken over, and never one whose owner still runs, however long it works
// (`paperboat hub` takes the same ones by the same rule: its DirLock). `make` says how it is made.
//
// A hub's history can be in use for minutes, and a server that waited for it answered nobody (malachite#661). So it waits
// with `whenFree`, and goes on meanwhile. `hold` and `withLock` stop the process: for a lock held for a few ms, and for
// a process with nobody to answer (a command, a server that starts or stops).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { say } from "../shared/messages.ts";
import { diskFull } from "./disk.ts";
import { HubError } from "./hub.ts";

/** After how long a lock that says no owner is nobody's. */
const NOBODYS_MS = 120_000;
/** How long a lock is waited for: a few seconds, as a person waits for the answer. */
const SOON_MS = 5_000;
/** How long where nobody waits for an answer: a command, the last version of a server that stops. */
export const LONG_MS = 120_000;
/** What a lock is of, in the words a person reads when it can't be had. */
const NAMES: Record<string, string> = { "git.lock": "the hub's history", "hubs.lock": "the list of hubs" };
/** The refusal where another program has the lock `lock`; `use`: what it is of, and who has it. */
export type Busy = HubError & { lock: string; use: string };
export const isBusy = (e: unknown): e is Busy => e instanceof HubError && "lock" in e;
function busy(lock: string, pid: number): Busy {
  const use = `${NAMES[path.basename(lock)] ?? "the hub"} is in use by ${pid ? `process ${pid}` : "another program"}`;
  return Object.assign(
    new HubError(say("malachite.msg.server-failed", { error: `${use}: try again when it is done` }), 409),
    { lock, use },
  );
}
/** The locks this process has, each with how many of its calls are in it. */
const held = new Map<string, number>();

export function alive(pid: number): boolean {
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

/** The pid in the lock, 0 when it says none: left so by an older version, or on a disk that takes no links. */
function owner(dir: string): number {
  try {
    return Number.parseInt(fs.readFileSync(path.join(dir, "pid"), "utf8"), 10) || 0;
  } catch {
    return 0;
  }
}

/** Whether a lock is nobody's: its owner is gone, or it is older than NOBODYS_MS and doesn't say whose it is, or names a
 *  process that wasn't there yet when it was made. */
function stale(dir: string, pid: number): boolean {
  if (pid && pid !== process.pid && !alive(pid)) return true;
  try {
    const made = fs.statSync(dir).mtimeMs;
    return Date.now() - made > NOBODYS_MS && !(pid && thereAt(pid, made));
  } catch {
    return leadsNowhere(dir); // else gone meanwhile
  }
}

/** A link that leads nowhere: what it led to is gone, and it still stands. Read twice, as whoever lets a lock go removes
 *  the link before the folder. */
function leadsNowhere(dir: string): boolean {
  try {
    const to = fs.readlinkSync(dir);
    return !fs.existsSync(path.resolve(path.dirname(dir), to)) && fs.readlinkSync(dir) === to;
  } catch {
    return false;
  }
}

/** Makes the lock `dir` with its owner in it from the first moment, so that a process killed on the way leaves none that
 *  says no owner (malachite#901): the folder is made beside it and linked into place, which no two can do, and an older
 *  version finds there the folder it knows. False: somebody has it. */
function make(dir: string): boolean {
  if (fs.lstatSync(dir, { throwIfNoEntry: false })) return false;
  const beside = `${dir}.${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    fs.mkdirSync(beside);
    fs.writeFileSync(path.join(beside, "pid"), String(process.pid));
    fs.symlinkSync(path.basename(beside), dir, "junction");
    return true;
  } catch (e) {
    fs.rmSync(beside, { recursive: true, force: true });
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return false;
    if (diskFull(e)) throw e;
  }
  // a disk that takes no links (FAT): the folder is made in place, its owner written after
  try {
    fs.mkdirSync(dir);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw e;
  }
  try {
    fs.writeFileSync(path.join(dir, "pid"), String(process.pid));
  } catch {
    /* a lock without its pid is still a lock: it ages out */
  }
  return true;
}

/** Removes the lock `dir`: a link and the folder it leads to, or an older version's folder. The link goes first, so that
 *  no lock is left that says no owner. */
function remove(dir: string): void {
  let beside = "";
  try {
    beside = path.basename(fs.readlinkSync(dir));
  } catch {
    /* an older version's: the folder itself */
  }
  fs.rmSync(dir, { recursive: true, force: true }); // of a link, the link alone
  if (!beside.startsWith(`${path.basename(dir)}.`)) return;
  try {
    fs.rmSync(path.join(path.dirname(dir), beside), { recursive: true, force: true });
  } catch {
    /* what nothing leads to is nobody's lock */
  }
}

/** Removes the lock `dir` if it is nobody's. Several programs can find it so at one moment, and one that removed it a
 *  little later would take away the lock another had just made in its place. So one at a time removes it, under a lock
 *  for that alone, and looks at it again first. False: another program is at it. */
function clear(dir: string): boolean {
  const free = take(`${dir}.free`);
  if (isBusy(free)) return false;
  try {
    if (stale(dir, owner(dir))) remove(dir);
  } finally {
    free();
  }
  return true;
}

/** Takes the lock `dir` (a path that does not exist yet; its parent is made) if it is free: what lets it go again, or
 *  who has it. One this process has already is free to it, and goes with its last call. On a disk with no room for the
 *  lock the work goes on without it: a note is saved though the settings disk is full (malachite#535). */
function take(dir: string): (() => void) | Busy {
  if (!held.has(dir)) {
    try {
      fs.mkdirSync(path.dirname(dir), { recursive: true });
    } catch (e) {
      if (diskFull(e)) return () => {};
      throw e;
    }
    for (;;) {
      try {
        if (make(dir)) break;
      } catch (e) {
        if (diskFull(e)) return () => {};
        throw e;
      }
      const pid = owner(dir);
      if (!stale(dir, pid)) return busy(dir, pid);
      if (!clear(dir)) return busy(dir, 0);
    }
  }
  held.set(dir, (held.get(dir) ?? 0) + 1);
  return () => {
    const others = held.get(dir)! - 1;
    if (others) held.set(dir, others);
    else {
      held.delete(dir);
      remove(dir);
    }
  };
}

const sleep = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** The lock `dir`, waited for up to `wait` ms (0: asked once) with the whole process: what lets it go again. */
export function hold(dir: string, wait = SOON_MS): () => void {
  const until = Date.now() + wait;
  for (let pause = 5; ; pause = Math.min(pause * 2, 50)) {
    const got = take(dir);
    if (!isBusy(got)) return got;
    if (Date.now() >= until) throw got;
    sleep(pause);
  }
}

/** Runs `fn` while holding the lock `dir`, waited for as `hold` does. */
export function withLock<T>(dir: string, fn: () => T, wait?: number): T {
  const free = hold(dir, wait);
  try {
    return fn();
  } finally {
    free();
  }
}

/** Runs `fn` while holding all of `dirs`, once every one is free, and lets the server go on until then. It keeps none
 *  while it waits for another, so two programs never wait for each other. Not free within `wait` ms: refused, and said who
 *  has it. */
export async function whenFree<T>(dirs: string[], fn: () => T | Promise<T>, wait = SOON_MS): Promise<T> {
  const until = Date.now() + wait;
  for (;;) {
    const got: (() => void)[] = [];
    let refused: Busy | undefined;
    try {
      for (const dir of dirs) {
        const one = take(dir);
        if (isBusy(one)) {
          refused = one;
          break;
        }
        got.push(one);
      }
      if (!refused) return await fn();
    } finally {
      for (const free of got) free();
    }
    if (Date.now() >= until) throw refused;
    await new Promise((r) => setTimeout(r, 50));
  }
}
