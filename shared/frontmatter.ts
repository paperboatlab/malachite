// A note's front matter in a YAML subset: read and written here, by the server and by
// the page (its properties table edits the text the editor holds), so both agree on every byte.
export type Props = Record<string, string | string[]>;

// ponytail: a YAML subset (scalars, flow and block lists, quotes); nested maps are kept as text.
const KEY = /^([A-Za-z_][\w-]*):(.*)$/s;
const ITEM = /^\s*-(?:\s+(.*))?$/s; // a block list's item, as Obsidian writes them: `tags:` then `  - pump`
/** A quoted value, alone but for a comment after it. */
const QUOTED = /^(?:"((?:[^"\\]|\\.)*)"|'((?:[^']|'')*)')\s*(?:\s#.*)?$/s;
/** What a list in brackets is made of: a quoted item, a bracket or a comma, and the words between them. */
const PART = /"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[[\]{},]|\s+|[^\s[\]{},][^[\]{},]*/gs;
/** The items of a list in brackets, or null when `v` isn't one from end to end. A quoted item may hold a comma or be
 *  empty; nothing between two commas is no item; a list or a map in the list is kept as text. */
function listOf(v: string): string[] | null {
  if (!v.startsWith("[")) return null;
  const items: string[] = [];
  let item = "",
    depth = 0;
  for (const { 0: part, index } of v.slice(1).matchAll(PART)) {
    if (depth || !",]".includes(part)) {
      depth = Math.max(0, depth + ("[{".includes(part) ? 1 : "]}".includes(part) ? -1 : 0));
      item += part;
      continue;
    }
    if (item.trim()) items.push(unquote(item.trim()));
    item = "";
    if (part === "]") return /^\s*(?:\s#.*)?$/s.test(v.slice(index + 2)) ? items : null;
  }
  return null;
}
/** YAML's escapes in "…": JSON's, and those only other tools write (Python writes é as \xE9). */
// biome-ignore format: a table, a line for JSON's and one for the others
const ESCAPES: Record<string, string> = {
  '"': '"', "/": "/", "\\": "\\", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t",
  " ": " ", "\t": "\t", "\n": "", 0: "\0", a: "\x07", e: "\x1b", v: "\v", N: "\x85", _: "\xa0", L: "\u2028", P: "\u2029",
};
/** A value's lines as one text, as YAML joins them: a line end is a space, an empty line a line end. */
const fold = (s: string) => s.replace(/\n+/g, (ends) => "\n".repeat(ends.length - 1) || " ");
function unquote(v: string): string {
  const m = QUOTED.exec(v);
  if (!m) return fold(v);
  if (m[1] === undefined) return fold(m[2]).replaceAll("''", "'");
  let known = true;
  const text = m[1].replace(/\\(?:x([\da-fA-F]{2})|u([\da-fA-F]{4})|U([\da-fA-F]{8})|(.))|\n+/gs, (all, x, u, U, c) => {
    if (all[0] === "\n") return fold(all);
    const code = Number.parseInt(x ?? u ?? U, 16),
      to = c === undefined ? (code <= 0x10ffff ? String.fromCodePoint(code) : undefined) : ESCAPES[c];
    known &&= to !== undefined;
    return to ?? all;
  });
  return known ? text : m[1]; // no escape at all: a Windows path somebody typed
}
const plain = (s: string) =>
  /^[^"[\]{},#:?\p{Cc}\p{Zl}\p{Zp}\uFEFF]+$/u.test(s) && !/^['&*!|>%@`-]/.test(s) && s === s.trim();
/** `s` in quotes, on one line whatever it holds: also the line ends JSON leaves as they are. */
const quote = (s: string) =>
  plain(s)
    ? s
    : JSON.stringify(s).replace(
        /[\x7f-\x9f\u2028\u2029\uFEFF]/g,
        (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
      );

/** A note's front matter: `---` lines first, after a byte order mark if the file has one (an editor on Windows
 *  writes it; unseen, it hid the note's id and even its seal). Written back, the mark goes: UTF-8 needs none (#76). */
const FRONT = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/** What is kept as the text of its first line: a map, a `|` or `>` block, a tag or an anchor. */
const KEPT = /^[|>{&*!]|^[^"'[]*:(?:\s|$)/;
/** The value that starts with `text` on line `i` and the line after its last one: another tool wraps a long one, its
 *  other lines indented. Null: nothing there, or no value read here (KEPT, a quote or a bracket that never closes). */
function valueAt(lines: string[], i: number, text: string, item = false) {
  text = text.trim();
  if (!text || KEPT.test(text)) return null;
  const quoted = /^["']/.test(text),
    list = text.startsWith("["),
    closed = () => (list ? listOf(text) !== null : quoted && QUOTED.test(text)),
    stop = quoted ? /^\S/ : item ? /^\S|^\s*(?:#|-(?:\s|$))/ : /^\S|^\s*#/;
  let end = i + 1;
  for (let j = end; !closed() && j < lines.length && !stop.test(lines[j]); j++) {
    if (!lines[j].trim()) continue;
    text += "\n".repeat(j - end + 1) + lines[j].trim();
    end = j + 1;
  }
  if ((list || quoted) && !closed()) return null;
  return { value: list && !item ? listOf(text)! : list ? fold(text) : unquote(text), end };
}
/** The property whose key is on line `i`: its value, and the line after its last one. `block`: a list with an item on
 *  each line. */
function propAt(lines: string[], i: number) {
  const kv = KEY.exec(lines[i]);
  if (!kv) return null;
  const key = kv[1],
    text = kv[2].trim(),
    next = lines[i + 1] ?? "";
  if (!text && ITEM.test(next)) {
    const value: string[] = [];
    let end = i + 1;
    for (let m = ITEM.exec(next); m; m = ITEM.exec(lines[end] ?? "")) {
      const got = valueAt(lines, end, m[1] ?? "", true);
      if (got || m[1]?.trim()) value.push((got?.value as string) ?? m[1].trim()); // a bare `-` is no item
      end = got?.end ?? end + 1;
    }
    return { key, value, end, block: true };
  }
  const got = valueAt(lines, i, text) ?? (!text && /^\s/.test(next) ? valueAt(lines, i + 1, next) : null);
  return { key, value: got?.value ?? text, end: got?.end ?? i + 1, block: false };
}

/** The front matter and the body after it. A note without one has empty props. */
export function split(text: string): { props: Props; body: string } {
  const m = FRONT.exec(text);
  if (!m) return { props: {}, body: text };
  const props: Props = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; ) {
    const p = propAt(lines, i);
    if (p) props[p.key] = p.value;
    i = p?.end ?? i + 1;
  }
  return { props, body: text.slice(m[0].length) };
}

const entry = (k: string, v: string | string[], block = false) =>
  Array.isArray(v) && block && v.length
    ? `${k}:\n${v.map((x) => `  - ${quote(x)}`).join("\n")}`
    : `${k}: ${Array.isArray(v) ? `[${v.map(quote).join(", ")}]` : quote(v)}`;

/** `text` with its front matter set to `props`, as an edit would make it: a line stays as written while its
 *  value is the same, a changed one is rewritten, a removed one goes, a new one is added at the end. */
export function patch(text: string, props: Props): string {
  const m = FRONT.exec(text);
  const { props: old, body } = split(text);
  if (!m) return join(props, body);
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const out: string[] = [],
    seen = new Set<string>(),
    lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; ) {
    const p = propAt(lines, i),
      end = p?.end ?? i + 1;
    if (p) seen.add(p.key);
    if (!p || (p.key in props && same(old[p.key], props[p.key])))
      out.push(...lines.slice(i, end)); // a comment stays
    else if (p.key in props) out.push(entry(p.key, props[p.key], p.block)); // a block list stays one
    i = end;
  }
  for (const k of Object.keys(props)) if (!seen.has(k)) out.push(entry(k, props[k]));
  return out.some((l) => l.trim()) ? `---\n${out.join("\n")}\n---\n${body}` : body;
}

export function join(props: Props, body: string): string {
  const keys = Object.keys(props);
  if (!keys.length) return body;
  const lines = keys.map((k) => entry(k, props[k]));
  return `---\n${lines.join("\n")}\n---\n${body}`;
}

/** `text` as another note's, for Save as: without what makes a note this one (its id and seal). */
export function asAnother(text: string): string {
  const { props } = split(text);
  for (const k of ["id", "sealed", "sealed_by", "hash"]) delete props[k];
  return patch(text, props);
}

/** `text` after a card of a board went from the column `from` to the column `to` ("" is the one for none): the property
 *  `key` it groups by. In a list only that value changes, and `to` stands in it once. A list without `from` (the tag is
 *  in the note's words, or somebody else changed the list) gets `to` as its first value, the one a board goes by. */
export function moveCard(text: string, key: string, from: string, to: string): string {
  const { props } = split(text),
    was = props[key];
  let now: string | string[] = to;
  if (Array.isArray(was)) {
    const name = (v: string) => (key === "tags" ? v.replace(/^#/, "") : v),
      at = was.findIndex((v) => name(v) === from),
      others = (list: string[]) => list.filter((v) => name(v) !== to);
    now = to
      ? [...others(was.slice(0, Math.max(at, 0))), to, ...others(was.slice(at + 1))]
      : was.filter((_, i) => i !== at);
  }
  if (JSON.stringify(now) === JSON.stringify(was ?? "")) return text;
  if (now.length) props[key] = now;
  else delete props[key];
  return patch(text, props);
}
