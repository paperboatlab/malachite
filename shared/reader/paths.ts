// A link's path in the hub, as the server, the page and the reader all read it: which file it names (`[[ ]]` and
// Markdown), decoded, `..` folded, and where a link to a file not written yet would make it.
import { isWebAddress } from "../wikilink.ts";

/** A link's path decoded (`%20`, `%23` too); one that doesn't decode (a stray `%`: `results-50%.csv`) as written, never
 *  thrown (it blanked the page). Every link the page reads is decoded here. */
export const decoded = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
/** a/b/../c → a/c */
export const normal = (p: string) =>
  p
    .split("/")
    .reduce<string[]>((o, s) => (s === ".." ? o.slice(0, -1) : s && s !== "." ? [...o, s] : o), [])
    .join("/");
/** The hub path a Markdown link's or image's path (decoded) names from the note `here`, as the renderer reads it. */
export const mdTarget = (here: string, p: string) => normal(dirOf(here) + p);
/** The folder of a hub path, with its trailing `/`; "" at the root. */
export const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "");

/** Where a link from the note `here` makes its file: `[[name]]` a note beside it (`name.md`), `[[models/plant.jl]]`
 *  that path from the hub's root (as the hub resolves it first), `[text](path)` and `![](path)` the path from the note's folder. */
export function createPath(target: string, wiki: boolean, here: string): string {
  const t = target.trim().replace(/\\/g, "/");
  if (!wiki) return normal(dirOf(here) + decoded(t));
  const named = /\.\w+$/.test(t) ? t : `${t}.md`; // a type on its last name: \w never crosses a /
  return normal(t.includes("/") ? named : dirOf(here) + named);
}

/** Two names as the hub lists them, numbers by their value: one collator for the tree's order (`localeCompare` with
 *  options builds one per call, seconds on a big hub). */
export const byName = new Intl.Collator(undefined, { numeric: true }).compare;

/** Two paths as the hub's walk lists their files, folders before files at each level: the order the index takes them
 *  in, so the one a link finds of two as near. */
export function walkOrder(a: string, b: string): number {
  const x = a.split("/"),
    y = b.split("/");
  for (let i = 0; ; i++) {
    const inX = i < x.length - 1,
      inY = i < y.length - 1;
    if (inX !== inY) return inX ? -1 : 1;
    const c = byName(x[i], y[i]);
    if (c || !inX) return c;
  }
}

/** The names `[[x]]` finds a file by, lower-cased: its name (a note's without `.md`) and its file name. */
export const linkNames = (p: string) => {
  const file = p.slice(p.lastIndexOf("/") + 1).toLowerCase();
  return [file.replace(/\.md$/, ""), file];
};

/** `l` as a path from the folder of the note `from`; null when it names no file: it climbs above the hub's root, or
 *  ends in `/`. */
function beside(from: string, l: string): string | null {
  const out: string[] = [];
  for (const s of (dirOf(from) + l).split("/"))
    if (s === "..") {
      if (!out.pop()) return null;
    } else if (s && s !== ".") out.push(s);
  return l.endsWith("/") ? null : out.join("/");
}

/** How many folders two paths share from the root: how near a file is to the note that links it. */
const shared = (a: string, b: string) => {
  const x = a.split("/"),
    y = b.split("/");
  let n = 0;
  while (n < x.length && x[n] === y[n]) n++;
  return n;
};

/** `[[x]]` to a file among some: a hub path, a path from the linking note's folder, a note's name (case-insensitive),
 *  any file's name with its extension, or the end of a path. The one rule, for Backlinks, the reader and the page.
 *  `has`: is this path one of them; `named`: each of `linkNames` to the paths that have it (every match has the link's
 *  last part as such a name: only those are looked at). The nearest to the linking note `from` wins (as Obsidian
 *  does); of two as near, the first of `named`'s. */
export function resolveIn(
  has: (p: string) => boolean,
  named: ReadonlyMap<string, ReadonlySet<string>>,
  link: string,
  from = "",
): string | null {
  if (isWebAddress(link)) return null; // no file of the hub, whatever its last part is called
  const l = link.replace(/\\/g, "/").replace(/^\.?\//, "");
  if (has(l)) return l;
  if (has(`${l}.md`)) return `${l}.md`;
  const rel = beside(from, l);
  if (rel !== null && has(rel)) return rel;
  if (rel !== null && has(`${rel}.md`)) return `${rel}.md`;
  const low = l.toLowerCase();
  let best: string | null = null;
  for (const p of named.get(low.slice(low.lastIndexOf("/") + 1)) ?? []) {
    const [stem, file] = linkNames(p);
    if (stem === low || file === low || p.toLowerCase().endsWith(`/${low}`) || p.toLowerCase().endsWith(`/${low}.md`)) {
      if (!best || shared(p, from) > shared(best, from)) best = p;
    }
  }
  return best;
}

/** How links resolve among `paths`, taken in their order where two are as near: the page's files (in `walkOrder`), or
 *  a state of the hub that isn't the one on disk (a move about to happen, or one that just did). */
export function linkResolver(paths: Iterable<string>): (link: string, from?: string) => string | null {
  const all = new Set(paths),
    named = new Map<string, Set<string>>();
  for (const p of all)
    for (const k of linkNames(p)) {
      let s = named.get(k);
      if (!s) named.set(k, (s = new Set()));
      s.add(p);
    }
  return (link, from = "") => resolveIn((p) => all.has(p), named, link, from);
}

/** How a Markdown path (decoded) from a note finds a file among the paths `has` holds: that path from the note's
 *  folder, or that path's note (`[t](other)` for `other.md`); never by name. */
export function mdResolver(has: (p: string) => boolean): (p: string, from: string) => string | null {
  return (p, from) => {
    const t = mdTarget(from, p);
    return t && has(t) ? t : t && has(`${t}.md`) ? `${t}.md` : null;
  };
}
