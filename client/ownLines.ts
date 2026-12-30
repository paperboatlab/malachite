// The lines this window saved into the hub's files, so that it can tell when somebody's Keep mine takes one of them
// (malachite#562). The server says a file was written over, with the version that has it as it was before
// (`replaced`); a window with a line in that version that the file no longer has is told.

/** The lines worth telling of, without their indents: not a blank one, a lone bracket or a rule. */
const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /[\p{L}\p{N}]/u.test(l));
/** The lines of `a` that `b` has fewer of. */
const less = (a: string[], b: string[]) => {
  const left = new Map<string, number>();
  for (const l of b) left.set(l, (left.get(l) ?? 0) + 1);
  return a.filter((l) => {
    const n = left.get(l);
    if (!n) return true;
    left.set(l, n - 1);
    return false;
  });
};

/** The lines of one file that are remembered, the oldest forgotten first. */
const KEPT = 5000;

export class OwnLines {
  private files = new Map<string, Set<string>>();
  /** A save of this window's made `was` into `now`. */
  wrote(path: string, was: string, now: string) {
    const before = lines(was),
      after = lines(now),
      mine = this.files.get(path) ?? new Set<string>();
    for (const l of less(before, after)) mine.delete(l);
    for (const l of less(after, before)) mine.add(l);
    for (const l of mine) {
      if (mine.size <= KEPT) break;
      mine.delete(l);
    }
    if (mine.size) this.files.set(path, mine);
    else this.files.delete(path);
  }
  has(path: string) {
    return this.files.has(path);
  }
  /** Whether a line this window wrote is in `before` and no longer in `after`. */
  taken(path: string, before: string, after: string) {
    const mine = this.files.get(path);
    return !!mine && less(lines(before), lines(after)).some((l) => mine.has(l));
  }
  /** `from` (a file or a folder) is called `to` now. */
  moved(from: string, to: string) {
    for (const [p, mine] of [...this.files])
      if (p === from || p.startsWith(`${from}/`)) {
        this.files.delete(p);
        this.files.set(to + p.slice(from.length), mine);
      }
  }
  clear() {
    this.files.clear();
  }
}
