// The language of an `algorithm` block (malachite#718): a head (`Algorithm:`, `Input:`, `Output:`) and steps, a step
// indented more than the one above inside it, `// words` a remark, and a line of no known kind a step in words. Nothing
// is refused or lost: each line is kept as the words between its fields and the fields, so an algorithm read is written
// back letter for letter. No page in it: what draws an algorithm (shared/reader/algorithm.ts) reads it from here.

export type Kind = "set" | "do" | "each" | "for" | "while" | "repeat" | "if" | "elif" | "else" | "return";
export type HeadPart = "title" | "input" | "output";

/** A line as written: `indent`, then `text[0] fields[0] text[1] … fields[n-1] text[n]`, then a remark (`mark` is its
 *  `//` and the spaces after it, "" when there is none), then `end`: the spaces after all, and the line's end. */
export type Line = {
  indent: string;
  text: string[];
  fields: string[];
  mark: string;
  remark: string;
  end: string;
};
/** A head line, `before` the empty lines above it. */
export type Head = Line & { part: HeadPart; before: string };
/** A step, `before` the empty lines above it, `steps` those inside it. */
export type Step = Line & { kind: Kind; before: string; steps: Step[] };
/** `after`: the empty lines at the end. */
export type Algorithm = { head: Head[]; steps: Step[]; after: string };

/** Whether a fenced block's info string makes it an algorithm. */
export const isAlgorithm = (info: string) => /^\s*algorithm\s*$/i.test(info);

/** What a line of each kind looks like, the first that fits. The groups go by turns: the words between the fields, a
 *  field, the words, … A line none fits is a step in words. */
const KINDS: readonly (readonly [Kind, RegExp])[] = [
  ["each", /^(for\s+each\s+)(.+?)(\s+in\s+)(.+)()$/i],
  ["for", /^(for\s+)(.+?)(\s+from\s+)(.+?)(\s+to\s+)(.+)()$/i],
  ["while", /^(while\s+)(?!\s*(?:<-|←))(.+)()$/i], // `while <- 1` gives a value to a name, as `if` and `return` do
  ["repeat", /^(repeat\s+until\s+)(.+)()$/i],
  ["elif", /^(else\s+if\s+)(.+)()$/i],
  ["else", /^(else)$/i],
  ["if", /^(if\s+)(?!\s*(?:<-|←))(.+)()$/i],
  ["return", /^(return\s+)(?!\s*(?:<-|←))(.+)()$/i],
  ["return", /^(return)()()$/i],
  ["set", /^()((?:"[^"]*"|[^"])+?)(\s*(?:<-|←)\s*)(.*)()$/], // an arrow in quoted words is none
];
const HEAD = /^((algorithm|input|output)\s*:\s*)(.*)$/i;
const PARTS: Record<string, HeadPart> = { algorithm: "title", input: "input", output: "output" };

/** Where a line's remark starts: its first `//` that is in no quoted words or link, and is not an address's (`://`). */
function remarkAt(s: string): number {
  for (const m of s.matchAll(/"[^"]*"|\[\[[^\]]*\]\]|(?<!:)\/\//g)) if (m[0] === "//") return m.index;
  return -1;
}

/** How far in a line starts, a tab to the next fourth column (as Markdown counts it). */
function column(indent: string): number {
  let n = 0;
  for (const c of indent) n += c === "\t" ? 4 - (n % 4) : 1;
  return n;
}

type Read = { indent: string; content: string; gap: string; mark: string; remark: string; end: string; before: string };

/** The block's lines that say something, cut into their pieces, each with the empty lines above it, and the empty lines
 *  at the end. */
function readLines(src: string): { read: Read[]; after: string } {
  const read: Read[] = [];
  let before = "";
  for (const raw of src.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g) ?? []) {
    const [, indent, rest, end] = /^([^\S\r\n]*)(.*?)([^\S\r\n]*(?:\r\n|\r|\n)?)$/s.exec(raw)!;
    if (!rest) {
      before += raw;
      continue;
    }
    const at = remarkAt(rest),
      content = at < 0 ? rest : rest.slice(0, at).trimEnd(),
      mark = at < 0 ? "" : /^\/\/\s*/.exec(rest.slice(at))![0];
    read.push({
      indent,
      content,
      gap: at < 0 ? "" : rest.slice(content.length, at),
      mark,
      remark: at < 0 ? "" : rest.slice(at + mark.length),
      end,
      before,
    });
    before = "";
  }
  return { read, after: before };
}

/** A line whose content is `groups`: by turns the words between the fields and a field. The spaces before a remark stay
 *  with the last words. */
function cut({ indent, gap, mark, remark, end }: Read, groups: string[]): Line {
  const text = groups.filter((_, i) => i % 2 === 0),
    fields = groups.filter((_, i) => i % 2 === 1);
  text[text.length - 1] += gap;
  return { indent, text, fields, mark, remark, end };
}

export function parse(src: string): Algorithm {
  const { read, after } = readLines(src),
    head: Head[] = [],
    steps: Step[] = [];
  let first = 0;
  for (; first < read.length; first++) {
    const l = read[first],
      h = HEAD.exec(l.content);
    if (!h) break;
    head.push({ ...cut(l, [h[1], h[3], ""]), part: PARTS[h[2].toLowerCase()], before: l.before });
  }
  // a remark alone holds no steps, and closes none that goes on after it: it is as far in as the next step, or further
  const next: number[] = [];
  for (let i = read.length - 1, at = 0; i >= first; i--) {
    if (read[i].content) at = column(read[i].indent);
    next[i] = at;
  }
  const open: { column: number; step: Step }[] = [];
  for (let i = first; i < read.length; i++) {
    const l = read[i];
    let kind: Kind = "do",
      groups = ["", l.content, ""];
    for (const [k, re] of KINDS) {
      const m = re.exec(l.content);
      if (!m) continue;
      kind = k;
      groups = m.slice(1);
      break;
    }
    const step: Step = { ...cut(l, groups), kind, before: l.before, steps: [] },
      at = l.content ? column(l.indent) : Math.max(column(l.indent), next[i]);
    while (open.length && open[open.length - 1].column >= at) open.pop();
    (open[open.length - 1]?.step.steps ?? steps).push(step);
    if (l.content) open.push({ column: at, step });
  }
  return { head, steps, after };
}

const writeLine = (l: Line) =>
  l.indent + l.text.reduce((s, t, i) => s + (i ? l.fields[i - 1] : "") + t, "") + l.mark + l.remark + l.end;

export function write(a: Algorithm): string {
  const step = (s: Step): string => s.before + writeLine(s) + s.steps.map(step).join("");
  return a.head.map((h) => h.before + writeLine(h)).join("") + a.steps.map(step).join("") + a.after;
}

/** A name, in a formula or a sentence. */
export const NAME = /\p{L}[\p{L}\p{M}\p{N}]*/gu;

/** Upright in a formula, as words. An operator joins two names; a function takes the name after it (`log n`). */
const OPERATORS = new Set(["and", "or", "not", "mod", "div", "xor"]);
const FUNCTIONS = new Set(
  "min max log ln exp sin cos tan abs sign sqrt length floor ceil gcd det lim argmin argmax".split(" "),
);
const CONSTANTS = new Set(["true", "false", "none", "nil"]);
export const upright = (name: string) => OPERATORS.has(name) || FUNCTIONS.has(name) || CONSTANTS.has(name);

/** Names that are drawn as a sign. */
export const GREEK: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    ["alpha α", "beta β", "gamma γ", "delta δ", "epsilon ε", "zeta ζ", "eta η", "theta θ", "iota ι", "kappa κ"]
      .concat(["lambda λ", "mu μ", "nu ν", "xi ξ", "pi π", "rho ρ", "sigma σ", "tau τ", "phi φ", "chi χ", "psi ψ"])
      .concat(["omega ω", "Gamma Γ", "Delta Δ", "Theta Θ", "Lambda Λ", "Xi Ξ", "Pi Π", "Sigma Σ", "Phi Φ"])
      .concat(["Psi Ψ", "Omega Ω", "inf ∞", "infinity ∞", "sqrt √"])
      .map((pair) => pair.split(" ")),
  ),
};

/** Signs a formula writes as a name, which name nothing. */
const SIGNS = new Set(["inf", "infinity", "sqrt"]);

/** Quoted words and links, which are no names: what is read for names has them taken out. */
const QUOTED = /"[^"]*"|\[\[[^\]]*\]\]/g;

/** A name a formula writes, not a word of a sentence: one letter (with its index), or a Greek one. */
const symbol = (name: string) => /^\p{L}\p{N}*(?:_[\p{L}\p{N}]+)*$/u.test(name) || Object.hasOwn(GREEK, name);

/** Words, or a formula: two names side by side, with nothing between them but spaces and numbers, are words (`Q is not
 *  empty`); anything else is a formula (`b - a > tol`), an operator or a function beside its name too (`a and b`,
 *  `n log n`). Quoted words and a link count as a name here. */
export function isWords(s: string): boolean {
  const tokens = s.replace(QUOTED, " q. ").match(/[\p{L}\p{M}\p{N}_]+|\S/gu) ?? [];
  const named = (t = "") => /\p{L}/u.test(t);
  const applied = (t = "") => t === "(" || /^\p{N}+$/u.test(t) || symbol(t);
  let last = "";
  for (const [i, t] of tokens.entries()) {
    if (/^\p{N}+$/u.test(t)) continue; // a number between two names is nothing between them
    if (!named(t)) {
      last = "";
      continue;
    }
    const joined =
      OPERATORS.has(last) ||
      OPERATORS.has(t) ||
      (FUNCTIONS.has(last) && symbol(t)) ||
      (FUNCTIONS.has(t) && symbol(last) && applied(tokens[i + 1]));
    if (last && !joined) return true;
    last = t;
  }
  return false;
}

/** The names the steps work with: those in the formulas of the steps that are not words. A sentence draws them as a
 *  formula does. */
export function namesOf(a: Algorithm): Set<string> {
  const names = new Set<string>();
  const read = (steps: Step[]) => {
    for (const s of steps) {
      if (s.kind !== "do")
        for (const f of s.fields)
          if (!isWords(f))
            for (const [w] of f.replace(QUOTED, " ").matchAll(NAME)) if (!upright(w) && !SIGNS.has(w)) names.add(w);
      read(s.steps);
    }
  };
  read(a.steps);
  return names;
}

// ---- What the card changes in the text (client/editor/algorithmCard.tsx). A field changes its own characters only, so
// that two people in one note, or in one field, keep what both type; a step's change touches that step's lines only.

/** What stands in the text for a part of a step that is still to be written (`… <- …`), so that its line keeps its kind.
 *  The card shows an empty field. */
export const UNWRITTEN = "…";
const unwritten = (field: string) => !field || field === UNWRITTEN;

/** `insert` in place of what stands from `from` to `to`. Of several, each is on the text that the one before left. */
export type Change = { from: number; to: number; insert: string };
export const applied = (src: string, changes: readonly Change[]) =>
  changes.reduce((s, c) => s.slice(0, c.from) + c.insert + s.slice(c.to), src);

/** What a key or a click does to the text, and where the caret is then: the row (-1: none has a field), its field (after
 *  the last one, its remark), and how far into it. */
export type Edit = { changes: Change[]; row: number; field: number; caret: number };

/** A line in the text: it goes from `from` to `to`, the lines inside it to `end`. `parent`: the row it is inside, or -1. */
export type Row = { line: Head | Step; from: number; to: number; end: number; depth: number; parent: number };
export const isStep = (line: Head | Step): line is Step => "kind" in line;

/** The lines that say something, in their order: those of the head, then the steps. */
export function rowsOf(a: Algorithm): Row[] {
  const rows: Row[] = [];
  let at = 0;
  const add = (line: Head | Step, depth: number, parent: number) => {
    const from = at + line.before.length;
    at = from + writeLine(line).length;
    rows.push({ line, from, to: at, end: at, depth, parent });
  };
  const steps = (list: Step[], depth: number, parent: number) => {
    for (const s of list) {
      const k = rows.length;
      add(s, depth, parent);
      steps(s.steps, depth + 1, k);
      rows[k].end = at;
    }
  };
  for (const h of a.head) add(h, 0, -1);
  steps(a.steps, 0, -1);
  return rows;
}
const read = (src: string) => rowsOf(parse(src));

type Span = { from: number; to: number };
/** Where each field of a row stands in the text, and after them its remark (without one: the end of what it says). */
export function spansOf({ line, from }: Row): Span[] {
  let at = from + line.indent.length + line.text[0].length;
  const spans = line.fields.map((f, i) => {
    const span = { from: at, to: at + f.length };
    at = span.to + line.text[i + 1].length;
    return span;
  });
  at += line.mark.length;
  return [...spans, { from: at, to: at + line.remark.length }];
}
/** What a row says, without its indent and its remark. */
function said(row: Row): Span & { text: string } {
  const { line } = row,
    text = writeLine({ ...line, indent: "", mark: "", remark: "", end: "" }).trimEnd(),
    from = row.from + line.indent.length;
  return { from, to: from + text.length, text };
}

/** The smallest change that makes `was`, which stands at `at`, into `now`. What is after the caret stood there before, so
 *  a letter typed among the same letters goes in where it was typed. */
function smallest(was: string, now: string, at: number, caret = now.length): Change[] {
  if (was === now) return [];
  const most = Math.min(was.length, now.length),
    same = (n: number) => was[was.length - 1 - n] === now[now.length - 1 - n];
  let start = 0,
    end = 0;
  while (end < Math.min(most, now.length - caret) && same(end)) end++;
  while (start < most - end && was[start] === now[start]) start++;
  while (end < most - start && same(end)) end++;
  // never half of a character that is written as two
  if (start && /[\uD800-\uDBFF]/.test(now[start - 1])) start--;
  if (end && /[\uDC00-\uDFFF]/.test(now[now.length - end])) end--;
  return [{ from: at + start, to: at + was.length - end, insert: now.slice(start, now.length - end) }];
}

/** `value` in field `i` of a row. Emptied, a part that a step needs is left to be written; the result of a `return`, a
 *  line of the head and a remark go with the space or the slashes before them. */
export function setField(row: Row, i: number, value: string, caret = value.length): Change[] {
  const { line } = row,
    { from, to } = spansOf(row)[i],
    was = line.fields[i],
    before = line.text[i];
  if (i === line.fields.length) {
    const words = said(row);
    if (line.mark && (value || !words.text)) return smallest(line.remark, value, from, caret);
    if (value) return [{ from: words.to, to: words.to, insert: `  // ${value}` }];
    return line.mark ? [{ from: words.to, to, insert: "" }] : [];
  }
  if (value && unwritten(was)) {
    const space = !was && /\S$/.test(before) ? " " : "",
      gap = !was && line.mark && !line.text[i + 1] ? "  " : "";
    return [{ from, to, insert: space + value + gap }];
  }
  if (value) return smallest(was, value, from, caret);
  if (unwritten(was)) return [];
  if (isStep(line) && line.kind !== "return") return [{ from, to, insert: UNWRITTEN }];
  return [{ from: from - (before.length - before.trimEnd().length), to, insert: "" }];
}

/** The words of each kind, between which its fields stand. */
const WRITTEN: Record<Kind, readonly string[]> = {
  set: ["", " <- ", ""],
  do: ["", ""],
  each: ["for each ", " in ", ""],
  for: ["for ", " from ", " to ", ""],
  while: ["while ", ""],
  repeat: ["repeat until ", ""],
  if: ["if ", ""],
  elif: ["else if ", ""],
  else: ["else"],
  return: ["return ", ""],
};
/** The kinds that hold steps. (Any step may hold some in the file.) */
export const HOLDS: ReadonlySet<Kind> = new Set(["each", "for", "while", "repeat", "if", "elif", "else"]);

/** What a line of a kind says with these fields, the rest still to be written. */
function lineOf(kind: Kind, fields: readonly string[] = []): string {
  const words = WRITTEN[kind];
  return words
    .reduce((s, w, i) => s + (i ? fields[i - 1] || (kind === "return" ? "" : UNWRITTEN) : "") + w, "")
    .trimEnd();
}

/** The words that end a field when they are typed after it: the caret goes on to the next field. */
const ENDS: Partial<Record<Kind, readonly RegExp[]>> = {
  set: [/\s*(?:<-|←)$/],
  each: [/\s+in\s$/i],
  for: [/\s+from\s$/i, /\s+to\s$/i],
};
/** How a line of another kind begins, typed in a step that says nothing else yet, and the fields it has by then. */
const STARTS: readonly (readonly [Kind, RegExp])[] = [
  ["while", /^while\s$/i],
  ["repeat", /^repeat\s+until\s$/i],
  ["if", /^if\s$/i],
  ["elif", /^else\s+if\s$/i],
  ["return", /^return\s$/i],
  ["each", /^for\s+each\s$/i],
  ["for", /^for\s+(.+?)\s+from\s$/i],
];

/** What typing does: field `i` of row `k` now holds `value`, the caret at `caret` of it. The words of the language do
 *  what they say (`<-` and `in` go on to the next field, `//` to the remark, `while ` in a new step makes it one). Null:
 *  as it stands the line would read as something with no place for the caret (`edge in` on the way to `edge inc`), so
 *  nothing is written until it does, or until the field is left (setField). */
export function typed(src: string, k: number, i: number, value: string, caret: number): Edit | null {
  const rows = read(src),
    row = rows[k],
    { line } = row,
    fields = line.fields.length,
    go = (changes: Change[], field: number, at = 0): Edit => ({ changes, row: k, field, caret: at });
  if (caret === value.length && i < fields) {
    const slashes = line.mark ? -1 : remarkAt(value);
    if (slashes >= 0 && value.slice(slashes).trim() === "//")
      return go(setField(row, i, value.slice(0, slashes).trim()), fields);
    const kind = isStep(line) ? line.kind : null,
      end = kind && ENDS[kind]?.[i]?.exec(value);
    if (end) return go(setField(row, i, value.slice(0, end.index).trim()), i + 1);
    if (kind === "do" || (kind === "set" && i === 0 && unwritten(line.fields[1])))
      for (const [to, begins] of STARTS) {
        const m = begins.exec(value.trimStart());
        if (!m) continue;
        const { from, text } = said(row);
        return go(smallest(text, lineOf(to, m.slice(1)), from), m.length - 1);
      }
  }
  const words = value.trim(),
    at = Math.max(0, Math.min(caret - (value.length - value.trimStart().length), words.length)),
    changes = setField(row, i, words, at),
    now = read(applied(src, changes))[k],
    same = (a: string, b: string) => a === b || (unwritten(a) && unwritten(b));
  if (!now) return null;
  const kept =
    (isStep(line) ? isStep(now.line) && now.line.kind === line.kind : !isStep(now.line)) &&
    [...line.fields, line.remark].every((f, j) =>
      same(j === i ? words : f, j < fields ? now.line.fields[j] : now.line.remark),
    );
  if (kept) return go(changes, i, at);
  // the line reads otherwise now: the caret stays where it is in the text, if a field is there
  const here = spansOf(row)[i].from + at,
    spans = spansOf(now),
    field = spans.findIndex((s, j) => s.from <= here && here <= s.to && (j < spans.length - 1 || now.line.mark));
  return field < 0 ? null : go(changes, field, here - spans[field].from);
}

/** Where a new step goes: after a row and all that is inside it, or in it (-1: in none), as the last there or before one of
 *  the steps there. */
export type Place = { after: number } | { in: number; before?: number };

/** Where a step of this kind goes when it is asked for at row `k`: into a loop or a choice that is still empty, else after
 *  the row, and never between a choice and its `else`. An `else` goes after the choice it belongs to. */
export function placeFor(src: string, k: number, kind: Kind): Place {
  const rows = read(src),
    here = rows[k]?.line,
    is = (i: number, ...kinds: Kind[]) => {
      const line = rows[i]?.line;
      return !!line && isStep(line) && kinds.includes(line.kind);
    },
    /** The last of the choices that go on from the one at `i`, by `kinds`. */
    past = (i: number, ...kinds: Kind[]): number => {
      const next = is(i, "if", "elif") ? rows.findIndex((r) => r.from >= rows[i].end) : -1;
      return next >= 0 && rows[next].parent === rows[i].parent && is(next, ...kinds) ? past(next, ...kinds) : i;
    };
  if (!here || !isStep(here)) return { in: -1 };
  if (kind === "else" || kind === "elif")
    for (let i = k; i >= 0; i = rows[i].parent)
      if (is(i, "if", "elif")) return { after: kind === "else" ? past(i, "elif") : i };
  return HOLDS.has(here.kind) && !here.steps.length ? { in: k } : { after: past(k, "elif", "else") };
}

/** A new step, all of it still to be written. An `else`, which has nothing to write, comes with a step in it. */
export function addStep(src: string, place: Place, kind: Kind): Edit {
  const a = parse(src),
    rows = rowsOf(a),
    [inside, next] = "in" in place ? [place.in, place.before ?? -1] : [-1, -1],
    before = "after" in place ? place.after : (stepsIn(rows, inside).at(-1) ?? -1);
  let at: number,
    indent = "",
    blank = "";
  if (next >= 0) {
    at = rows[next].from;
    indent = rows[next].line.indent;
  } else if (before >= 0) {
    at = rows[before].end;
    indent = rows[before].line.indent;
  } else if (inside >= 0) {
    at = rows[inside].to;
    indent = rows[inside].line.indent;
    indent += indent.endsWith("\t") ? "\t" : "  ";
  } else {
    at = src.length;
    blank = a.head.length && !a.after ? "\n" : ""; // an empty line under the head
  }
  const starts = !at || /[\r\n]/.test(src[at - 1]),
    text = blank + indent + lineOf(kind),
    insert = !starts ? `\n${text}` : src ? `${text}\n` : text,
    row = rows.filter((r) => r.from < at).length,
    changes = [{ from: at, to: at, insert }];
  if (kind !== "else") return { changes, row, field: 0, caret: 0 };
  const first = addStep(applied(src, changes), { in: row }, "set");
  return { ...first, changes: [...changes, ...first.changes] };
}

/** A step and all that is inside it taken away; the caret goes to the end of the line before it, else into the next. */
export function removeStep(src: string, k: number): Edit {
  const rows = read(src),
    { from, end } = rows[k],
    ends = /(?:\r\n|\r|\n)$/,
    // the last line, with no line end of its own, takes the one before it along
    start = end === src.length && !ends.test(src) ? src.slice(0, from).replace(ends, "").length : from,
    changes = [{ from: start, to: end, insert: "" }],
    now = read(applied(src, changes)),
    fields = (r: Row) => r.line.fields.length > 0,
    before = now.findLastIndex((r, i) => i < k && fields(r)),
    row = before < 0 ? now.findIndex(fields) : before,
    field = before < 0 ? 0 : now[row].line.fields.length - 1,
    last = before < 0 ? "" : now[row].line.fields[field];
  return { changes, row, field, caret: unwritten(last) ? 0 : last.length };
}

/** The steps that are in a row (-1: in none), not those in them. */
const stepsIn = (rows: readonly Row[], k: number) =>
  rows.flatMap((r, i) => (isStep(r.line) && r.parent === k ? [i] : []));
const kindAt = (rows: readonly Row[], k: number) => {
  const line = rows[k]?.line;
  return line && isStep(line) ? line.kind : undefined;
};
const chooses = (kind?: Kind) => kind === "if" || kind === "elif",
  goesOn = (kind?: Kind) => kind === "elif" || kind === "else";
/** Step `k` and those that are moved with it: an `if` takes its `else if` and its `else` along. */
export function together(rows: readonly Row[], k: number): number[] {
  const beside = stepsIn(rows, rows[k].parent),
    at = beside.indexOf(k),
    kind = (i: number) => kindAt(rows, beside[i]);
  let end = at + 1;
  if (kind(at) === "if") while (chooses(kind(end - 1)) && goesOn(kind(end))) end++;
  return beside.slice(at, end);
}

/** A place between the steps in a row (-1: in none): before one of them, or behind the last (-1). */
export type Gap = { in: number; before: number };

/** Where step `k`, or a new one of a kind, can be put, in the order of the lines. Every `else` stays behind its choice, so
 *  there is no gap between the two; one that is moved goes to another choice. For a step, where it is now is a gap too. */
export function gapsFor(src: string, what: number | Kind): Gap[] {
  const rows = read(src),
    isNew = typeof what === "string",
    kind = isNew ? what : kindAt(rows, what),
    moved = isNew ? [] : together(rows, what),
    within = (k: number): boolean => k >= 0 && (moved.includes(k) || within(rows[k].parent)),
    holds = (k: number) => k < 0 || HOLDS.has(kindAt(rows, k) ?? "do") || stepsIn(rows, k).length > 0;
  return [-1, ...rows.keys()].flatMap((k) => {
    if (within(k) || !holds(k)) return [];
    const beside = stepsIn(rows, k);
    return [...beside, -1].flatMap((before, i) => {
      const [last, next] = [beside[i - 1], beside[i]],
        here = [last, next].filter((j) => moved.includes(j)).length,
        fits = (!goesOn(kindAt(rows, next)) || kind === "elif") && (!goesOn(kind) || chooses(kindAt(rows, last)));
      return here === 1 || (!here && fits) ? [{ in: k, before }] : [];
    });
  });
}

/** Where an arrow key takes step `k`: up or down past the one beside it, left out of the step it is in, right into the one
 *  above it, as its last. */
export function gapBy(src: string, k: number, key: string): Gap | null {
  const rows = read(src),
    { parent } = rows[k],
    gaps = gapsFor(src, k),
    here = gaps.filter((g) => g.in === parent),
    at = here.findIndex((g) => g.before === k),
    above = stepsIn(rows, parent).findLast((i) => i < k),
    out = rows[parent]?.parent,
    to: Record<string, () => Gap | undefined> = {
      ArrowUp: () => here[at - 1],
      ArrowDown: () => here[at + 2], // the next one is where it is
      ArrowLeft: () => gaps.find((g) => g.in === out && (g.before < 0 || g.before > parent)),
      ArrowRight: () => gaps.findLast((g) => g.in === above),
    };
  return to[key]?.() ?? null;
}

/** Step `k`, with all that is inside it, moved to another place. Another level changes only the spaces before its lines, so
 *  nobody's typing is touched. To take it past other lines comes to the same as taking those past it: where somebody else
 *  writes in the step (`others`, places in the text) and nobody in the lines between, those are the ones that go. Null:
 *  it is there already, or would be inside itself. */
export function moveStep(src: string, k: number, gap: Gap, others: readonly number[] = []): Edit | null {
  const rows = read(src),
    moved = together(rows, k),
    lastIn = (i: number) => rows.findLastIndex((r) => r.from < rows[i].end),
    last = lastIn(moved[moved.length - 1]),
    inside = (i: number) => i >= k && i <= last;
  if (inside(gap.in) || inside(gap.before)) return null;
  // the level: that of the steps there
  const beside = stepsIn(rows, gap.in).findLast((i) => !inside(i)) ?? -1,
    out = rows[gap.in]?.line.indent ?? "",
    indent =
      rows[gap.before < 0 ? beside : gap.before]?.line.indent ??
      (gap.in === rows[k].parent ? rows[k].line.indent : gap.in < 0 ? "" : out + (out.endsWith("\t") ? "\t" : "  ")),
    changes: Change[] = [];
  for (let i = last; i >= k; i--) {
    const { from, line } = rows[i],
      of = rows[moved.findLast((m) => m <= i) ?? k].line.indent.length;
    changes.push(...smallest(line.indent, indent + line.indent.slice(of), from));
  }
  // its place: the whole lines from `a` to `m` and from `m` to `b` change places; one of the two is the step
  const text = applied(src, changes),
    now = read(text),
    [from, end] = [now[k].from, now[last].to],
    above = beside < 0 ? gap.in : lastIn(beside),
    to = gap.before >= 0 ? now[gap.before].from : above < 0 ? from : now[above].to,
    down = to >= end,
    [a, m, b] = down ? [from, end, to] : [to, from, end],
    count = (x: number, y: number) => now.filter((r) => r.from >= x && r.from < y).length,
    past = down ? count(m, b) : count(a, m);
  if (past) {
    const busy = (x: number, y: number) =>
        others.some((at) => {
          const row = now[rows.findLastIndex((r) => r.from <= at)];
          return !!row && row.from >= x && row.from < y;
        }),
      stays = down ? busy(a, m) && !busy(m, b) : busy(m, b) && !busy(a, m),
      ends = /(?:\r\n|\r|\n)$/,
      nl = ends.test(text) || b < text.length ? "" : (ends.exec(text.slice(a, m))?.[0] ?? ""); // the last line has no end
    if (down !== stays) {
      changes.push({ from: b, to: b, insert: nl + text.slice(a, m - nl.length) });
      changes.push({ from: a, to: m, insert: "" });
    } else {
      changes.push({ from: m - nl.length, to: b, insert: "" });
      changes.push({ from: a, to: a, insert: text.slice(m, b) + nl });
    }
  }
  return changes.length ? { changes, row: down ? k + past : k - past, field: 0, caret: 0 } : null;
}

type Written = { from: number; text: string; says: string };
/** The lines that are not empty; `says`: without the spaces round it. */
const linesOf = (src: string): Written[] =>
  [...src.matchAll(/[^\r\n]*\S[^\r\n]*/g)].map((m) => ({ from: m.index, text: m[0], says: m[0].trim() }));

/** Whether `line` is made of all of `typed` and of letters of `old`, both in their order. */
function woven(line: string, typed: string, old: string): boolean {
  /** For each length of `typed` that is used up: how much of `old` is, at the least. */
  let least: number[] = [0];
  for (const c of line) {
    const next: number[] = [];
    const reach = (n: number, used: number) => {
      next[n] = Math.min(next[n] ?? used, used);
    };
    least.forEach((used, n) => {
      const at = old.indexOf(c, used);
      if (at >= 0) reach(n, at + c.length);
      if (typed.startsWith(c, n)) reach(n + c.length, used);
    });
    least = next;
  }
  return least[typed.length] !== undefined;
}

/** A step goes to another place by being taken out there and put in here (moveStep, and its undo), as it was when it was
 *  moved. What somebody typed in it meanwhile is then on the wrong line: at an end of the one beside the place it left.
 *  The changes that put it back in its step, and the caret there (-1: it stays where it is). Null: no step went past
 *  another line, or nothing is out of place.
 *
 *  Without a caret: one's own undo of a move, with letters of anybody. With one (`caret`: where one writes, in `was`;
 *  `at`: where that has come to in `now`): somebody else's move, and one's own last letters. Those can be gone too. */
export function gathered(was: string, now: string, caret = -1, at = -1): { changes: Change[]; caret: number } | null {
  const [before, after] = [linesOf(was), linesOf(now)],
    less = (a: Written[], b: Written[]) => {
      const n = new Map<string, number>();
      for (const { says } of b) n.set(says, (n.get(says) ?? 0) + 1);
      return a.filter(({ says }) => {
        const left = n.get(says) ?? 0;
        n.set(says, left - 1);
        return left <= 0;
      });
    },
    // the lines that say something else now; one with other spaces before it is the same
    [gone, came] = [less(before, after), less(after, before)],
    begins = (l: Written) => l.from + l.text.indexOf(l.says),
    on = (lines: Written[], place: number) =>
      place < 0 ? undefined : lines.find((l) => l.from <= place && place <= l.from + l.text.length),
    mine = on(before, caret),
    /** Whether `line`, now `old`, is before or behind other lines than it was. `other` is the line `text`, with letters. */
    moved = (line: Written, old: Written, other?: Written, text = "") => {
      const lines = [before.map((l) => l.says), after.map((l) => (l === other ? text.trim() : l.says))],
        [i, k] = [before.indexOf(line), after.indexOf(old)],
        count = (all: string[], says: string) => all.filter((s) => s === says).length;
      return lines[0].some(
        (s) =>
          count(lines[0], s) === count(lines[1], s) &&
          count(lines[0].slice(0, i), s) !== count(lines[1].slice(0, k), s),
      );
    },
    /** `line` as it was typed, in place of `old`. `cut`: the letters on another line, which are taken out before that. */
    restored = (line: Written, old: Written, cut?: Change) => {
      const start = begins(old) - (cut && cut.from < old.from ? cut.to - cut.from : 0),
        into = line === mine ? Math.max(0, Math.min(caret - begins(line), line.says.length)) : -1;
      return {
        changes: [...(cut ? [cut] : []), ...smallest(old.says, line.says, start, into < 0 ? undefined : into)],
        caret: into < 0 ? -1 : start + into,
      };
    },
    many = (s: string) => s.split(/\r\n|\r|\n/).length,
    whole = many(was) === many(now); // a move makes no line and takes none away
  // letters on another line, which they are the start or the end of, or alone on one: the fewest that explain it
  const out: { off: number; step: Written; old: Written; cut: Change }[] = [],
    steps = caret < 0 ? gone : gone.filter((l) => l === mine),
    beside = new Set(before.filter((l) => gone.some((g) => g.says === l.says)).map((l) => l.text));
  if (steps.length && gone.length + came.length < 40 && whole)
    for (const other of came)
      for (const text of came.length > gone.length ? ["", ...beside] : beside) {
        const first = other.text.endsWith(text),
          from = other.from + (first ? 0 : text.length),
          to = from + other.text.length - text.length,
          typed = now.slice(from, to),
          letters = [typed, typed.trimEnd(), typed.trim()]; // a line's own end has no spaces here
        if (!typed.trim() || !(first || other.text.startsWith(text)) || (caret >= 0 && (at < from || at > to)))
          continue;
        for (const step of steps)
          for (const old of came) {
            const rest = step.says.length - typed.length, // what is not typed is from the step as it was, most of it
              was = old.says.replaceAll(UNWRITTEN, "").length,
              found = letters.some((l) => woven(step.says, l, old.says));
            if (step.says !== text.trim() && old !== other && found && 2 * rest >= was && moved(step, old, other, text))
              out.push({ off: typed.length + Math.abs(rest - was), step, old, cut: { from, to, insert: "" } });
          }
      }
  if (out.length) {
    const { step, old, cut } = out.reduce((a, b) => (b.off < a.off ? b : a));
    return restored(step, old, cut);
  }
  // one's own line, with the caret no longer in it
  if (!mine || on(after, at)?.says === mine.says) return null;
  const same = (l: Written) => l.says === mine.says,
    into = caret - begins(mine),
    /** Whether `l` is one's line without the last letters that one typed. */
    lacks = ({ says }: Written) =>
      [says, ...[...says.matchAll(/…/g)].map((m) => says.slice(0, m.index) + says.slice(m.index + 1))].some((s) => {
        const n = mine.says.length - s.length;
        return n > 0 && n <= into && mine.says.slice(0, into - n) + mine.says.slice(into) === s;
      }),
    still = after.filter(same).length >= before.filter(same).length,
    old = after.find((l) => (still ? same(l) : whole && came.includes(l) && lacks(l)) && moved(mine, l));
  return old ? restored(mine, old) : null;
}

/** What was being typed at an end of row `k` as somebody else took the step away, or the one it is in: those letters were
 *  not part of what went, and stand on the line beside it (`now`), where they say nothing. The change that takes them
 *  out too, or null for any other change from `was`. */
export function strayed(was: string, k: number, now: string): Change | null {
  const rows = read(was),
    line = rows[k] && isStep(rows[k].line) ? said(rows[k]).text : "";
  for (let i = line ? k : -1; i >= 0; i = rows[i].parent) {
    const [{ from, to }] = removeStep(was, i).changes,
      after = was.slice(to),
      end = now.length - after.length;
    if (end <= from || !now.endsWith(after) || !now.startsWith(was.slice(0, from))) continue;
    const letters = now.slice(from, end);
    if (letters !== line && !/[\r\n]/.test(letters) && line.includes(letters.trim()))
      return { from, to: end, insert: "" };
  }
  return null;
}

/** A step made of another kind. What is written in it stays, in as many fields as the kind has (for an `else`, which has
 *  none, as its remark), and nobody's typing in them is touched. Steps inside one that holds none come out after it. */
export function turnStep(src: string, k: number, kind: Kind): Edit {
  const rows = read(src),
    row = rows[k],
    line = row.line as Step,
    spans = spansOf(row),
    words = WRITTEN[kind],
    wanted = words.length - 1,
    whole = said(row),
    changes: Change[] = [];
  let here = line.fields.map((_, i) => i).filter((i) => line.fields[i]);
  if (here.length !== wanted) here = here.filter((i) => !unwritten(line.fields[i]));
  // the steps inside, from the last one, so that a change leaves the places of the ones before
  if (!HOLDS.has(kind) && line.steps.length) {
    const more = line.steps[0].indent.slice(line.indent.length);
    for (let i = rows.length - 1; i > k; i--) {
      const { from, line: inner } = rows[i];
      if (from < row.end && more && inner.indent.startsWith(line.indent + more))
        changes.push({ from: from + line.indent.length, to: from + line.indent.length + more.length, insert: "" });
    }
  }
  if (!wanted) {
    const kept = [...here.map((i) => line.fields[i]), line.remark].filter(Boolean).join(" ");
    changes.push(...smallest(src.slice(whole.from, spans.at(-1)!.to), words[0] + (kept && `  // ${kept}`), whole.from));
    return { changes, row: k, field: 0, caret: 0 };
  }
  // the words between the fields that stay, from the last
  const more = Array.from({ length: Math.max(0, wanted - here.length) }, (_, i) => {
      const j = here.length + i;
      return (j ? words[j] : "") + (kind === "return" ? "" : UNWRITTEN);
    }).join(""),
    between = [words[0], ...here.slice(1).map((_, i) => (i + 1 < wanted ? words[i + 1] : " ")), more + words[wanted]];
  if (!here.length) {
    const gap = !whole.text && line.mark ? "  " : "";
    changes.push(...smallest(whole.text, (words[0] + more).trimEnd() + gap, whole.from));
  } else
    for (let i = here.length; i >= 0; i--) {
      const from = i ? spans[here[i - 1]].to : whole.from,
        to = i < here.length ? spans[here[i]].from : whole.to;
      changes.push(...smallest(src.slice(from, to), between[i], from));
    }
  return { changes, row: k, field: 0, caret: 0 };
}

/** What Enter does in field `i` of step `k`: the next field, and at the last one a new step, inside a loop or a choice that
 *  is still empty. A new step that says nothing goes out of the loop it ends. A name with no value is a step in words. Null:
 *  nothing. */
export function entered(src: string, k: number, i: number): Edit | null {
  const rows = read(src),
    row = rows[k],
    line = row.line as Step,
    go = (changes: Change[], next: (text: string) => Edit | null): Edit | null => {
      const then = next(applied(src, changes));
      return then && { ...then, changes: [...changes, ...then.changes] };
    };
  if ((line.kind === "set" || line.kind === "do") && line.fields.every(unwritten) && !line.mark && !line.steps.length) {
    const out = rows[row.parent];
    if (out?.end === row.end)
      return { changes: smallest(line.indent, out.line.indent, row.from), row: k, field: 0, caret: 0 };
    if (i === line.fields.length - 1) return null;
  }
  if (line.kind === "set" && i < 2 && unwritten(line.fields[1])) {
    const [name] = line.fields,
      as = parse(name).steps[0]?.kind,
      { from, text } = said(row);
    if (!unwritten(name) && (i === 1 || (as === "do" ? isWords(name) : as && as !== "set")))
      return go(smallest(text, name, from), (now) => {
        const { fields } = read(now)[k].line;
        return entered(now, k, Math.max(0, fields.length - 1));
      });
  }
  if (i < line.fields.length - 1) return { changes: [], row: k, field: i + 1, caret: 0 };
  return addStep(src, placeFor(src, k, "set"), "set");
}

const ORDER: readonly HeadPart[] = ["title", "input", "output"];
const NAMES: Record<HeadPart, string> = { title: "Algorithm", input: "Input", output: "Output" };

/** A line of the head that is not there yet, in its place: the title, the input, the output, then an empty line. */
export function addHead(src: string, part: HeadPart, value: string): Edit {
  const a = parse(src),
    rows = rowsOf(a),
    before = a.head.findLastIndex((h) => ORDER.indexOf(h.part) < ORDER.indexOf(part)),
    row = before + 1,
    at = before < 0 ? 0 : rows[before].to,
    under = a.head.length || !a.steps.length || a.steps[0].before ? "" : "\n",
    text = `${NAMES[part]}: ${value}`,
    insert = at && !/[\r\n]/.test(src[at - 1]) ? `\n${text}` : src ? `${text}\n${under}` : text,
    changes = [{ from: at, to: at, insert }],
    { mark, remark } = rowsOf(parse(applied(src, changes)))[row].line;
  // a `//` that came with it (pasted) makes a remark: the caret goes on at its end
  return mark ? { changes, row, field: 1, caret: remark.length } : { changes, row, field: 0, caret: value.length };
}

/** A field that holds `mine`, typed on what the text said (`was`), when somebody else makes that `now`: what it holds then,
 *  with what both did, and where the places `at` of `mine` are in it. */
export function joined(was: string, mine: string, now: string, at: readonly number[]): { text: string; at: number[] } {
  const [ours = { from: was.length, to: was.length, insert: "" }] = smallest(was, mine, 0),
    [theirs] = smallest(was, now, 0),
    longer = ours.insert.length - (ours.to - ours.from),
    changes: Change[] = [];
  if (theirs) {
    const { from, to, insert } = theirs;
    if (to <= ours.from) changes.push(theirs);
    else if (from >= ours.to) changes.push({ from: from + longer, to: to + longer, insert });
    else {
      // the same words changed: theirs, then what was typed here
      const end = ours.from + ours.insert.length;
      changes.push({ from: end, to: Math.max(end, to + longer), insert: "" });
      changes.push({ from: Math.min(from, ours.from), to: ours.from, insert });
    }
  }
  const after = (n: number, c: Change) =>
    n >= c.to ? n + c.insert.length - (c.to - c.from) : n <= c.from ? n : c.from + c.insert.length;
  return { text: applied(mine, changes), at: at.map((n) => changes.reduce(after, n)) };
}

/** The field that a place in the text is in, or the one after it in its line, or the last before it. */
export function fieldAt(rows: readonly Row[], at: number): { row: number; field: number; caret: number } | null {
  const row = Math.max(
      0,
      rows.findLastIndex((r) => r.from <= at),
    ),
    line = rows[row]?.line;
  if (!line) return null;
  const spans = spansOf(rows[row]).slice(0, line.mark ? undefined : -1),
    next = spans.findIndex((s) => at <= s.to),
    field = next < 0 ? spans.length - 1 : next;
  if (field < 0) return { row, field: 0, caret: 0 };
  const { from, to } = spans[field],
    caret = line.fields[field] === UNWRITTEN ? 0 : Math.max(0, Math.min(at, to) - from);
  return { row, field, caret };
}
