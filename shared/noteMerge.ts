// Two changes of one note made from the same text, put together. The window does this with what another window or
// program wrote (client/editor/mergeDoc.ts, malachite#523), and the server with what a program wrote to a note that is
// being typed in (server/live.ts).
import { Fragment, type Node } from "prosemirror-model";
import type { Transform } from "prosemirror-transform";
import { diff, type Hunk } from "./diff.ts";
import { learn, parse, serialize } from "./noteDocument.ts";

/** A text as line ends, runs of space, words and single signs. */
const TOKENS = /\r\n|[\r\n]|[^\S\r\n]+|[\p{L}\p{M}\p{N}_]+|./gu;
const tokens = (text: string): string[] => text.match(TOKENS) ?? [];

/** The most that may differ between two texts, in characters of the lines only one of them has, for them to be
 *  compared word by word: more takes the server too long. */
const MUCH = 8000;
/** The most that may differ, counted the same way, for the server to place a program's changes one by one: placing
 *  more stops it for seconds. */
const WHOLE = 100_000;
/** How long the server looks for the text a program read: the older ones it hasn't reached by then are left. */
const SEARCH_MS = 40;
/** A text as its lines, each with its end. */
function lined(text: string) {
  const out: string[] = [];
  let from = 0;
  for (let end = text.indexOf("\n") + 1; end; end = text.indexOf("\n", from) + 1)
    out.push(text.slice(from, (from = end)));
  out.push(text.slice(from));
  return out;
}

/** The characters in the lines that `hunks` takes out of `a` and puts in. */
const counted = (a: string[], hunks: Hunk<string>[]) =>
  hunks.reduce((n, h) => [...a.slice(h.from, h.to), ...h.with].reduce((m, line) => m + line.length, n), 0);

function muchApart(a: string[], b: string[]) {
  const inA = new Set(a),
    inB = new Set(b);
  let n = 0;
  for (const line of a) if (!inB.has(line)) n += line.length;
  for (const line of b) if (!inA.has(line)) n += line.length;
  return n > MUCH;
}

/** What makes the tokens of the lines `a` into those of `b`, compared line by line first, and where `a` has a token
 *  that `b` hadn't in the changed lines, wherever in them it stood. `at`: the token each line of `a` begins at. None
 *  when the lines that differ are more than MUCH. */
function changes(a: string[], at: number[], b: string[]) {
  const lines = diff(a, b);
  if (counted(a, lines) > MUCH) return;
  const hunks: Hunk<string>[] = [],
    added: number[] = [];
  for (const h of lines) {
    const here = a.slice(h.from, h.to).flatMap(tokens),
      there = h.with.flatMap(tokens),
      from = at[h.from];
    for (const t of diff(here, there)) hunks.push({ from: from + t.from, to: from + t.to, with: t.with });
    const had = new Map<string, number>();
    for (const word of there) had.set(word, (had.get(word) ?? 0) + 1);
    here.forEach((word, i) => {
      const left = had.get(word);
      if (left) had.set(word, left - 1);
      else added.push(from + i);
    });
  }
  return { hunks, added };
}

/** Whether `text` differs so much from `was` that the note takes it whole. Lines that only moved count too. */
export function rewritten(was: string, text: string) {
  const lines = lined(was);
  return counted(lines, diff(lines, lined(text))) > WHOLE;
}

const filled = (words: string[]) => words.filter((w) => w.trim()).length;

/** The text among `past` (oldest first) that a program read before it wrote `text`, when that isn't `latest`, what the
 *  file held just before: of those whose words put in since are mostly not in `text`, the nearest to it. Words that
 *  went along with older ones, more taken out than put in their place, were removed, not missed by an old copy. None
 *  when `text` is one of them, put back as it was, and none when much differs. The newest are looked at first. */
export function readBefore(text: string, past: string[], latest: string): string | undefined {
  if (past.includes(text)) return;
  const until = performance.now() + SEARCH_MS,
    now = lined(latest),
    there = lined(text);
  if (muchApart(now, there)) return;
  const words = tokens(latest),
    at = [0];
  words.forEach((word, i) => word.endsWith("\n") && at.push(i + 1));
  at.push(words.length);
  // compared with the program's text once; each older one's distance from it follows from that
  const theirs = changes(now, at, there);
  if (!theirs) return;
  const lost = new Uint8Array(words.length),
    put = theirs.hunks.map((h) => filled(h.with));
  for (const h of theirs.hunks) lost.fill(1, h.from, h.to);
  let base: string | undefined,
    least = Infinity;
  // the newest few whatever the time: what a program most likely read
  for (let i = past.length - 1; i >= 0 && (i >= past.length - 5 || performance.now() < until); i--) {
    const since = changes(now, at, lined(past[i]));
    if (!since) break; // the ones before it differ more still
    const newer = new Uint8Array(words.length),
      removed = new Uint8Array(words.length);
    for (const k of since.added) newer[k] = 1;
    theirs.hunks.forEach((h, j) => {
      let older = 0;
      for (let k = h.from; k < h.to; k++) if (!newer[k] && words[k].trim()) older++;
      if (older > put[j]) removed.fill(1, h.from, h.to);
    });
    let typed = 0,
      missed = 0,
      apart = 0;
    for (const k of since.added) {
      if (!words[k].trim()) continue;
      typed++;
      if (lost[k] && !removed[k]) missed++;
    }
    for (const h of since.hunks) {
      // [h.from, h.to) of `latest` was put in since that text, and h.with taken out
      apart += h.with.length - (h.to - h.from);
      for (let k = h.from; k < h.to; k++) if (!lost[k]) apart += 2;
      if (!h.with.length) continue;
      const back = theirs.hunks.filter((t) => t.from <= h.to && t.to >= h.from).flatMap((t) => t.with);
      for (const word of h.with) {
        const j = back.indexOf(word);
        if (j >= 0) {
          back.splice(j, 1);
          apart -= 2;
        }
      }
    }
    if (missed * 2 > typed && apart < least) [base, least] = [past[i], apart];
  }
  return base;
}

/** `typed` and `written`, both made from `base`, as one text: what either put in is in it, and what either took out of
 *  `base` is not. Unlike a Git merge there is no conflict: two changes of one place are both there. */
export function mergeText(base: string, typed: string, written: string): string {
  if (typed === base || typed === written) return written;
  if (written === base) return typed;
  const was = tokens(base),
    theirs = diff(was, tokens(written)),
    mine = diff(was, tokens(typed));
  const same = (p: Hunk<string>, q: Hunk<string>) =>
    p.from === q.from && p.to === q.to && p.with.join("") === q.with.join("");
  const hunks = [...theirs, ...mine.filter((m) => !theirs.some((t) => same(t, m)))];
  // at one place: what is only put in goes before what replaces, and of two such the one that ends a line first
  const rank = (h: Hunk<string>) => (h.from < h.to ? 2 : /[\r\n]$/.test(h.with.join("")) ? 0 : 1);
  hunks.sort((p, q) => p.from - q.from || rank(p) - rank(q));
  let out = "",
    at = 0;
  for (const h of hunks) {
    let put = h.with.join("");
    // words put into a line the other side took out stay a line of their own
    if (h.from === h.to && h.from < at && !/[\r\n]$/.test(put))
      put += /[\r\n]*$/.exec(was.slice(h.from, at).join(""))![0];
    out += was.slice(at, h.from).join("") + put;
    at = Math.max(at, h.to);
  }
  return out + was.slice(at).join("");
}

/** What no file holds: an empty line made here, a diagram not drawn yet. It stays where it is. */
const unwritten = (n: Node) =>
  (n.type.name === "paragraph" && !n.content.size) || (n.type.name === "embed" && !!n.attrs.draft);
/** A node as what it says, whatever the lines around it (`gap`, `eol`: each block's own blank lines). */
const sayings = new WeakMap<Node, string>(); // a node never changes, and a long note compares each many times
function said(n: Node) {
  let out = sayings.get(n);
  if (out === undefined) {
    out = JSON.stringify(n.toJSON(), (k, v) => (k === "gap" || k === "eol" || k === "orig" ? undefined : v));
    sayings.set(n, out);
  }
  return out;
}
const same = (a: Node, b: Node) => said(a) === said(b);

type Kid = { node: Node; pos: number };
/** A node's children that a file holds, each at its position; `start`: where its content begins. */
function kidsOf(n: Node, start: number): Kid[] {
  const out: Kid[] = [];
  n.forEach((node, offset) => {
    if (!unwritten(node)) out.push({ node, pos: start + offset });
  });
  return out;
}

/** The attributes `b` changed from `a`, over what the node has now. */
function attrs(tr: Transform, pos: number, cur: Node, a: Node, b: Node) {
  const next: Record<string, unknown> = { ...cur.attrs };
  let changed = false;
  for (const k of Object.keys(b.attrs))
    if (JSON.stringify(a.attrs[k]) !== JSON.stringify(b.attrs[k])) {
      next[k] = b.attrs[k];
      changed = true;
    }
  if (changed) tr.setNodeMarkup(pos, undefined, next);
}

/** `cur` (its content at `start`) takes what `b` changed from `a`. The last change first: the ones before stay put. */
function rebase(tr: Transform, cur: Node, start: number, a: Node, b: Node) {
  const mine = kidsOf(cur, start),
    was = kidsOf(a, 0).map((k) => k.node),
    now = kidsOf(b, 0).map((k) => k.node);
  // the file as typed reads as other blocks than the editor's (a list that joins the next): the editor's then
  const before = mine.length === was.length ? was : mine.map((k) => k.node);
  const hunks = diff(before, now, same);
  // the blocks between two changes: only their blank lines may have moved
  let i = before.length,
    j = now.length;
  const unchanged = (to: number) => {
    while (i > to) {
      i--;
      j--;
      attrs(tr, mine[i].pos, mine[i].node, before[i], now[j]);
    }
  };
  for (const h of hunks.reverse()) {
    unchanged(h.to);
    const old = mine.slice(h.from, h.to);
    if (old.length === h.with.length && old.every((k, n) => k.node.type === h.with[n].type))
      for (let n = old.length - 1; n >= 0; n--) change(tr, old[n], before[h.from + n], h.with[n]);
    else {
      // where they start, else after the block before them
      const at = mine[h.from]?.pos ?? (mine.length ? mine.at(-1)!.pos + mine.at(-1)!.node.nodeSize : start);
      for (let n = old.length - 1; n >= 0; n--) tr.delete(old[n].pos, old[n].pos + old[n].node.nodeSize);
      if (h.with.length) tr.insert(at, Fragment.from(h.with));
    }
    i = h.from;
    j -= h.with.length;
  }
  unchanged(0);
}

/** A line's characters and inline nodes, each one position wide, with their marks. An emoji takes two positions, each
 *  with all of it: another in its place is a change of both, never of the half they don't share. */
function letters(n: Node) {
  const out: string[] = [];
  n.content.forEach((c) => {
    const rest = JSON.stringify(c.marks.map((m) => m.toJSON()));
    if (c.isText) for (const sign of c.text!) for (let i = 0; i < sign.length; i++) out.push(i + sign + rest);
    else out.push(JSON.stringify(c.toJSON()));
  });
  return out;
}

/** What `b` changed in a line from `a`, each change on its own (the caret between two stays between them), at its
 *  place in the line as typed (`cur`, at `start`). */
function words(tr: Transform, cur: Node, start: number, a: Node, b: Node) {
  const was = letters(a),
    typed = diff(was, letters(cur)),
    theirs = diff(was, letters(b));
  // where each change stands in `b`, and in the line as typed (which may hold what the file doesn't: a space at its end)
  let grown = 0;
  const placed = theirs.map((h) => {
    const inB = h.from + grown;
    grown += h.with.length - (h.to - h.from);
    const shift = typed.reduce((n, t) => (t.to <= h.from ? n + t.with.length - (t.to - t.from) : n), 0);
    return { from: start + h.from + shift, to: start + h.to + shift, slice: b.slice(inB, inB + h.with.length) };
  });
  for (const p of placed.reverse()) tr.replace(p.from, p.to, p.slice);
}

/** One block (or item, row, cell) changed into another of its kind. */
function change(tr: Transform, { node: cur, pos }: Kid, a: Node, b: Node) {
  if (cur.isLeaf || cur.isAtom) {
    tr.replaceWith(pos, pos + cur.nodeSize, b);
    return;
  }
  if (cur.isTextblock) words(tr, cur, pos + 1, a, b);
  else rebase(tr, cur, pos + 1, a, b);
  attrs(tr, pos, cur, a, b);
}

/** What still differs between `a` (its content at `start`) and `b`, changed where it differs. collab's `towards`, which
 *  only its editor entry has, and what is installed with the server has no editor. */
export function towards(tr: Transform, a: Node, b: Node, start: number) {
  const was = a.content.content;
  const at = (i: number) => was.slice(0, i).reduce((n, k) => n + k.nodeSize, start);
  for (const h of diff(was, b.content.content, (x, y) => x.eq(y)).reverse()) {
    const old = was[h.from];
    // a block becomes the one of its kind that has most of it; the others of the change go, or come, whole
    const pair = old && h.to > h.from ? h.with.findIndex((n) => n.hasMarkup(old.type, old.attrs)) : -1;
    const to = h.with[pair];
    if (!old || !to || old.isLeaf || old.isAtom) {
      tr.replaceWith(at(h.from), at(h.to), h.with);
      continue;
    }
    if (h.to - h.from > 1 || pair + 1 < h.with.length) tr.replaceWith(at(h.from + 1), at(h.to), h.with.slice(pair + 1));
    const pos = at(h.from);
    if (old.isTextblock) {
      const from = old.content.findDiffStart(to.content),
        end = old.content.findDiffEnd(to.content);
      if (from !== null && end) {
        const over = Math.max(0, from - Math.min(end.a, end.b));
        tr.replace(pos + 1 + from, pos + 1 + end.a + over, to.slice(from, end.b + over));
      }
    } else towards(tr, old, to, pos + 1);
    if (pair) tr.insert(pos, h.with.slice(0, pair));
  }
}

/** The blocks that say what `b`'s say take the blank lines around them from there, where they stand. `towards` tells
 *  blocks apart by those too: it would put such a block in anew, and the place beside it, where the undo of a move
 *  puts a block back, would be gone. */
function blankLines(tr: Transform, b: Node) {
  const was = tr.doc.content.content,
    now = b.content.content;
  let i = 0,
    j = 0,
    pos = 0;
  for (const h of [...diff(was, now, same), { from: was.length, to: was.length, with: [] }]) {
    for (; i < h.from; pos += was[i++].nodeSize, j++)
      for (const k of ["gap", "eol"])
        if (was[i].attrs[k] !== now[j].attrs[k]) tr.setNodeAttribute(pos, k, now[j].attrs[k]);
    while (i < h.to) pos += was[i++].nodeSize;
    j += h.with.length;
  }
}

/** The note in `tr` becomes `b`, all of it at once. */
export function become(tr: Transform, b: Node) {
  tr.replaceWith(0, tr.doc.content.size, b.content);
  for (const k of ["front", "lead", "tail", "orig"]) tr.setDocAttribute(k, b.attrs[k]);
}

/** The note in `tr` takes what `b` changed from `a`, both as read from a text: block by block (inside a block item by
 *  item, and in a line only the words), so a caret stays where it is. */
export function take(tr: Transform, a: Node, b: Node) {
  rebase(tr, tr.doc, 0, a, b);
  for (const k of ["front", "lead", "tail"]) if (a.attrs[k] !== b.attrs[k]) tr.setDocAttribute(k, b.attrs[k]);
  learn(tr.doc, b); // a block changed in place is written as the other side wrote it
  // never less than the merged text: where the blocks placed don't read as it does, what still differs is put in
  if (!same(parse(serialize(tr.doc)), b)) {
    blankLines(tr, b);
    towards(tr, tr.doc, b, 0);
    for (const k of ["front", "lead", "tail", "orig"]) tr.setDocAttribute(k, b.attrs[k]);
  }
}
