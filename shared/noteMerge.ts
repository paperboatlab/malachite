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

/** How far `text` is from the text of `was`, in tokens taken out and put in. */
export const apart = (was: string, text: string) =>
  diff(tokens(was), tokens(text)).reduce((n, h) => n + h.to - h.from + h.with.length, 0);

/** Whether half or more of the words `latest` put into `was` are still in `text`. */
export function keeps(text: string, was: string, latest: string) {
  const now = tokens(latest),
    gone = diff(now, tokens(text));
  let grown = 0,
    put = 0,
    left = 0;
  for (const h of diff(tokens(was), now)) {
    const at = h.from + grown;
    grown += h.with.length - (h.to - h.from);
    h.with.forEach((word, i) => {
      if (!word.trim()) return;
      put++;
      if (!gone.some((g) => at + i >= g.from && at + i < g.to)) left++;
    });
  }
  return left > 0 && left * 2 >= put;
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
    out += was.slice(at, h.from).join("") + h.with.join("");
    at = Math.max(at, h.to);
  }
  return out + was.slice(at).join("");
}

/** What no file holds: an empty line made here, a diagram not drawn yet. It stays where it is. */
const unwritten = (n: Node) =>
  (n.type.name === "paragraph" && !n.content.size) || (n.type.name === "embed" && !!n.attrs.draft);
/** A node as what it says, whatever the lines around it (`gap`, `eol`: each block's own blank lines). */
const said = (n: Node) =>
  JSON.stringify(n.toJSON(), (k, v) => (k === "gap" || k === "eol" || k === "orig" ? undefined : v));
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

/** A line's characters and inline nodes, each one position wide, with their marks. */
function letters(n: Node) {
  const out: string[] = [];
  n.content.forEach((c) => {
    const rest = JSON.stringify(c.marks.map((m) => m.toJSON()));
    if (c.isText) for (let i = 0; i < c.text!.length; i++) out.push(c.text![i] + rest);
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

/** The note in `tr` takes what `b` changed from `a`, both as read from a text: block by block (inside a block item by
 *  item, and in a line only the words), so a caret stays where it is. */
export function take(tr: Transform, a: Node, b: Node) {
  rebase(tr, tr.doc, 0, a, b);
  for (const k of ["front", "lead", "tail"]) if (a.attrs[k] !== b.attrs[k]) tr.setDocAttribute(k, b.attrs[k]);
  learn(tr.doc, b); // a block changed in place is written as the other side wrote it
  // never less than the merged text: where the blocks placed don't read as it does, what still differs is put in
  if (!same(parse(serialize(tr.doc)), b)) {
    towards(tr, tr.doc, b, 0);
    for (const k of ["front", "lead", "tail", "orig"]) tr.setDocAttribute(k, b.attrs[k]);
  }
}
