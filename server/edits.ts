// Whose edit is whose in a hub others are on too (share.ts). A version is made once the files are still for a while, so
// what two people typed by then would be one version under one name. This keeps, for each file saved since the last
// version, who wrote each line, and makes a version for each of them: the first with their lines only, the last the file
// as it is. Git then knows every line's author (`git blame`). Without `--share` there is none of this.
import fs from "node:fs";
import { diff } from "../shared/diff.ts";
import type { History, Step } from "./history.ts";
import type { Hub } from "./hub.ts";
import { type Who, whoActs } from "./who.ts";

/** Saves of one file's text, whose line is whose, with the path each route reads (fileRoutes.ts): another one in the
 *  request would have the change under someone else's name. */
export const LINES: ReadonlyMap<string, (url: URL, body: { path?: unknown }) => unknown> = new Map([
  ["PUT /api/note", (url: URL) => url.searchParams.get("path")],
  ["POST /api/prop", (_: URL, body: { path?: unknown }) => body.path],
]);
/** Every other change to the hub's files: a version of its own, under the name of who made it. */
export const FILES: ReadonlySet<string> = new Set([
  "POST /api/note",
  "POST /api/create",
  "POST /api/create/undo",
  "POST /api/folder",
  "POST /api/icon",
  "POST /api/move",
  "POST /api/seal",
  "POST /api/rewrite-links",
  "POST /api/upload",
  "PUT /api/view",
  "POST /api/view/trash",
  "POST /api/view/rename",
  "POST /api/trash",
  "POST /api/trash/restore",
  "POST /api/versions/restore",
]);

/** A line of a file: one it had at the last version (`gone`: who took it out since), or one written since (`by`).
 *  null: the hub's author. */
type Line = { text: string; by?: Who | null; gone?: Who | null };
/** `start`: the file before the first save since the last version, null: none; `now`: as it is. The last of `lines` is
 *  the file's end. */
type File = { start: Buffer | null; now: Buffer; lines: Line[] };

const BIG = 1 << 20; // a bigger text is one line: the last one who saved it has it
const linesOf = (b: Buffer | null): string[] => {
  const text = b?.toString("utf8") ?? "";
  return [...(text.length > BIG ? [text] : text.split(/(?<=\n)/).filter(Boolean)), ""];
};
const key = (w: Who | null | undefined) => w?.guest ?? "";

const opened = (now: Buffer | null): File => ({
  start: now,
  now: now ?? Buffer.alloc(0),
  lines: linesOf(now).map((text) => ({ text })),
});
/** The file's lines as it is, and what makes them into `now`'s. */
const change = (f: File, now: Buffer) => {
  const live = f.lines.filter((l) => l.gone === undefined);
  return {
    live,
    hunks: diff(
      live.map((l) => l.text),
      linesOf(now),
    ),
  };
};

/** Whether `by` made `now` by writing over a line someone else wrote since the last version. */
function over(f: File, now: Buffer, by: Who | null): boolean {
  if (now.equals(f.now)) return false;
  const { live, hunks } = change(f, now);
  return hunks.some((h) => live.slice(h.from, h.to).some((l) => l.by !== undefined && key(l.by) !== key(by)));
}

/** `f` is `now`: what is new in it, and what isn't there any more, is `by`'s doing. */
function take(f: File, now: Buffer, by: Who | null) {
  if (now.equals(f.now)) return;
  const { live, hunks } = change(f, now),
    added = new Map(hunks.map((h) => [live[h.from], h.with])),
    out = new Set(hunks.flatMap((h) => live.slice(h.from, h.to)));
  f.lines = f.lines.flatMap((l) => [
    ...(added.get(l) ?? []).map((text) => ({ text, by })),
    ...(!out.has(l) ? [l] : l.by === undefined ? [{ ...l, gone: by }] : []),
  ]);
  f.now = now;
}

/** The file with only these people's changes since the last version, null: not there yet; with everyone's, as it is, to
 *  the byte. */
function withChangesOf(f: File, who: ReadonlySet<string>): Buffer | null {
  const not = (w: Who | null | undefined) => w !== undefined && !who.has(key(w));
  if (!f.lines.some((l) => not(l.by) || not(l.gone))) return f.now;
  const has = (l: Line) => !not(l.by) && (l.gone === undefined || not(l.gone));
  const text = f.lines
    .filter(has)
    .map((l) => l.text)
    .join("");
  return text || f.start ? Buffer.from(text) : null;
}

export class Edits {
  private files = new Map<string, File>();
  private hub: Hub;
  /** Who saved since the last version, in that order. */
  private people = new Map<string, Who | null>();
  /** A file that was just written over: its version is of the text before. */
  private held = "";
  /** Others' changes that aren't done yet (an upload). */
  private busy = 0;
  constructor(hub: Hub) {
    this.hub = hub;
  }

  private read(rel: string): Buffer | null {
    try {
      return fs.readFileSync(this.hub.resolve(rel));
    } catch {
      return null;
    }
  }

  /** Runs a route's change to the hub, kept as that of who asks for it. `commit` makes a version now (what was no one's
   *  save here is `rest`'s). `file`: the one a save names, as LINES has it. */
  async change<T>(route: string, file: unknown, commit: (rest?: Who) => unknown, run: () => Promise<T>): Promise<T> {
    const who = whoActs();
    if (LINES.has(route)) {
      const abs = this.hub.resolve(String(file ?? ""));
      // through a link the file that changes has another name: then it is a change as any other
      if (this.hub.real(abs) === abs) return this.save(this.hub.rel(abs), who ?? null, commit, run);
    } else if (!FILES.has(route)) return run();
    // what was done until now first, by the names of who did it
    if (who || this.files.size) commit();
    if (who) this.busy++;
    try {
      return await run();
    } finally {
      if (who) this.busy--;
      if (who || this.busy) commit(who);
    }
  }

  private save<T>(p: string, by: Who | null, commit: () => unknown, run: () => Promise<T>): Promise<T> {
    const was = this.read(p);
    if (was && this.files.has(p)) this.wrote(p, was, was, null, commit); // what another program wrote meanwhile
    const done = run(); // it is written before this first waits, so no other save comes between
    const now = this.read(p);
    if (now && !was?.equals(now)) this.wrote(p, was, now, by, commit);
    return done;
  }
  private wrote(p: string, was: Buffer | null, now: Buffer, by: Who | null, commit: () => unknown) {
    const f = this.files.get(p);
    // a line has one author in a version: what the first one wrote there is a version before it is the second's
    if (f && over(f, now, by)) {
      const before = f.now;
      this.held = p;
      try {
        commit();
      } finally {
        this.held = "";
      }
      was = before;
    }
    const mine = this.files.get(p) ?? opened(was);
    if (mine.now.equals(now)) return;
    this.files.set(p, mine);
    this.people.set(key(by), by);
    take(mine, now, by);
  }

  /** Versions of whatever changed, one for each person; the last one's id, or null when nothing did. `rest`: whose the
   *  changes are that were no one's save here. */
  version(history: History, rest?: Who): string | null {
    const files = new Map<string, File>(),
      people = new Map(this.people);
    let later = false;
    for (const [rel, f] of this.files) {
      const now = rel === this.held ? f.now : this.read(rel);
      if (!now) continue; // gone since: as any file that went
      files.set(rel, f);
      if (now.equals(f.now)) continue;
      // another program's, after the last save here: the hub's author's
      if (over(f, now, null)) later = true;
      else {
        people.set("", null);
        take(f, now, null);
      }
    }
    const is = new Map([...files].map(([rel, f]) => [rel, f.start])),
      steps: Step[] = [{ by: rest, files: new Map(is) }],
      done = new Set<string>();
    for (const [k, by] of people) {
      done.add(k);
      const step: Step = { by: by ?? undefined, files: new Map() };
      for (const [rel, f] of files) {
        const next = withChangesOf(f, done),
          last = is.get(rel);
        if (next === last || (next && last && next.equals(last))) continue;
        is.set(rel, next);
        step.files.set(rel, next);
      }
      steps.push(step);
    }
    const id = history.saveSteps(steps);
    this.files.clear(); // not before: what couldn't be saved is tried again, with its names
    this.people.clear();
    return (later && history.save()) || id;
  }
}
