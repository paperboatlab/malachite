// An `algorithm` block as it looks in a paper (malachite#718): a rule, **Algorithm 1** and its title, the input and
// output, the steps as numbered lines, and a rule. One drawing for the reader, an exported page, a note's embed and the
// note's editor, with a real heading and lists for a screen reader. The formulas are drawn here from plain text, a few
// signs (`<=` ≤, `x_1` low, `x^2` high, `alpha` α) and names slanted: nothing reads LaTeX. What a block's lines are is
// shared/algorithm.ts's.
import { GREEK, type HeadPart, isWords, NAME, namesOf, parse, type Step, upright } from "../algorithm.ts";
import { wikiLink, wikiWords } from "../wikilink.ts";

/** A `[[link]]` in a block, drawn (its groups are `wikiLink`'s), or null for brackets that are no link. */
export type AlgorithmLink = (link: RegExpExecArray) => string | null;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const SIGNS: Readonly<Record<string, string>> = {
  "<-": "←",
  "->": "→",
  "<=": "≤",
  ">=": "≥",
  "!=": "≠",
  "...": "…",
  "*": "·",
  "-": "−",
};

const NAME_AT = new RegExp(NAME.source, "uy");

/** `re` (sticky) at `s[i]`, or nothing. */
function at(re: RegExp, s: string, i: number): string | undefined {
  re.lastIndex = i;
  return re.exec(s)?.[0];
}

/** Where the bracket opened at `s[i]` closes, or -1. */
function closing(s: string, i: number): number {
  for (let j = i, depth = 0; j < s.length; j++) {
    if (s[j] === "(") depth++;
    else if (s[j] === ")" && !--depth) return j;
  }
  return -1;
}

/** What an index or a power at `s[i]` (after `_` or `^`) holds and where it ends: `(i+1)`, `1`, `-1`, `max`. */
function indexAt(s: string, i: number): [string, number] | null {
  if (s[i] === "(") {
    const j = closing(s, i);
    return j < 0 ? null : [s.slice(i + 1, j), j + 1];
  }
  const word = at(/-?[\p{L}\p{N}]+/uy, s, i);
  return word ? [word, i + word.length] : null;
}

function name(n: string): string {
  const sign = GREEK[n];
  if (sign) return sign === "∞" || sign === "√" ? sign : `<i>${sign}</i>`;
  return upright(n) ? `<span class="algo-upright">${esc(n)}</span>` : `<i>${esc(n)}</i>`;
}

/** A formula: names slanted, `x_1` low, `x^2` high, the signs as they are written on paper. */
function formula(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; ) {
    const quoted = at(/"[^"]*"/y, s, i),
      word = at(NAME_AT, s, i),
      index = (s[i] === "_" || s[i] === "^") && indexAt(s, i + 1),
      sign = at(/<-|->|<=|>=|!=|\.\.\.|[-*]/y, s, i);
    if (quoted) out += `<span class="algo-upright">${esc(quoted.slice(1, -1))}</span>`;
    else if (word) out += name(word);
    else if (index) {
      const tag = s[i] === "_" ? "sub" : "sup";
      out += `<${tag}>${formula(index[0])}</${tag}>`;
    } else out += sign ? SIGNS[sign] : esc(s[i]);
    i = index ? index[1] : i + (quoted ?? word ?? sign ?? s[i]).length;
  }
  return out;
}

const math = (s: string) => `<span class="algo-math">${formula(s)}</span>`;

/** What may follow a variable called `a`: it is then no article (`a to b`, `a is sorted`). */
const AFTER_A_NAME = new Set("and or mod div to with from in into by at is are of as on for if than then".split(" "));

/** Whether the word at `s[from, to)` is the article: `a`, or `A` and `I` opening a sentence, before another word. */
function article(word: string, s: string, from: number, to: number): boolean {
  if (word !== "a" && !((word === "A" || word === "I") && /(^|[.:;]\s+)$/.test(s.slice(0, from)))) return false;
  const next = /^\s+(\p{L}+)/u.exec(s.slice(to));
  return !!next && !AFTER_A_NAME.has(next[1]);
}

/** A sentence: the names the steps work with (`names`) drawn as in a formula, also with an index, in a call or in
 *  brackets; the article "a" stays a word. */
function sentence(s: string, names: ReadonlySet<string>): string {
  let out = "";
  for (let i = 0; i < s.length; ) {
    // quoted words, a web address and a short form (e.g., i.e.) are as written
    const asWritten = at(/"[^"]*"|[a-z]+:\/\/\S+|(?<![\p{L}\p{N}])\p{L}\.(?:\p{L}\.)+/uy, s, i),
      word = !asWritten && at(/\p{L}[\p{L}\p{M}\p{N}]*(?:['’]\p{L}+)*/uy, s, i),
      group = !asWritten && at(/[[({][^[\](){}]*[\])}]/y, s, i),
      sign = at(/<=|>=|!=|<-|->|\.\.\.|(?<=\s)[-*](?=\s)/y, s, i);
    if (word) {
      let to = i + word.length;
      for (let x = indexAt(s, to + 1); (s[to] === "_" || s[to] === "^") && x; x = indexAt(s, to + 1)) to = x[1];
      const indexed = to > i + word.length,
        mathematical =
          !/['’]/.test(word) &&
          !article(word, s, i, to) &&
          (names.has(word) || (indexed && (word.length === 1 || word in GREEK)));
      if (mathematical) {
        const end = s[to] === "(" ? closing(s, to) : -1;
        if (end > 0 && !isWords(s.slice(to + 1, end))) to = end + 1;
        out += math(s.slice(i, to));
      } else out += word === "inf" ? "∞" : esc(s.slice(i, to));
      i = to;
      continue;
    }
    const inner = group ? [...group.slice(1, -1).matchAll(NAME)].map((m) => m[0]) : [];
    if (group && inner.length && !isWords(group.slice(1, -1)) && inner.every((n) => names.has(n) || upright(n))) {
      out += math(group);
      i += group.length;
      continue;
    }
    out += asWritten ? esc(asWritten) : sign ? SIGNS[sign] : esc(s[i]);
    i += (asWritten || sign || s[i]).length;
  }
  return out;
}

/** `s` drawn by `draw`, its links by `link`. */
function linked(s: string, link: AlgorithmLink, draw: (piece: string) => string): string {
  let out = "",
    last = 0;
  for (const m of s.matchAll(wikiLink("g", { empty: true }))) {
    const html = link(m);
    if (html === null) continue;
    out += draw(s.slice(last, m.index)) + html;
    last = m.index + m[0].length;
  }
  return out + draw(s.slice(last));
}

const WORDS: Partial<Record<Step["kind"], string>> = {
  while: "while",
  repeat: "repeat until",
  if: "if",
  elif: "else if",
};
const LABELS: Record<HeadPart, string> = { title: "Algorithm", input: "Input", output: "Output" };
const breaks = (s: string) => s.match(/\r\n|\r|\n/g)?.length ?? 0;

/** The block `src` as it looks: `number` its place among the note's algorithms, `level` its heading's (2 to 6). Each
 *  drawn line has in `data-line` the line of `src` it is, from 0. */
export function algorithmHtml(src: string, o: { number: number; level: number; link: AlgorithmLink }): string {
  const a = parse(src),
    names = namesOf(a);
  let line = 0;
  /** The line of `src` that `l` is, the parts read in the order they are written. */
  const place = (l: { before: string; end: string }) => {
    line += breaks(l.before);
    const here = line;
    line += breaks(l.end);
    return here;
  };
  const words = (s: string) => linked(s, o.link, (piece) => sentence(piece, names));
  // a field of a formula is a formula unless it reads as words; a step in words is a sentence
  const value = (s: Step, i: number) => {
    const f = s.fields[i];
    if (!f) return s.kind === "do" ? "" : "…";
    if (s.kind === "do" || isWords(f)) return words(f);
    return linked(f, o.link, (piece) => (piece ? math(piece) : ""));
  };
  const text = (s: Step) => {
    const v = (i: number) => value(s, i),
      b = (w: string) => `<b>${w}</b>`;
    switch (s.kind) {
      case "set":
        return `${v(0)} ← ${v(1)}`;
      case "do":
        return v(0);
      case "each":
        return `${b("for each")} ${v(0)} ${b("in")} ${v(1)}`;
      case "for":
        return `${b("for")} ${v(0)} ${b("from")} ${v(1)} ${b("to")} ${v(2)}`;
      case "else":
        return b("else");
      case "return":
        return s.fields[0] ? `${b("return")} ${v(0)}` : b("return");
      default:
        return `${b(WORDS[s.kind]!)} ${v(0)}`;
    }
  };
  const remark = (l: { remark: string }) =>
    l.remark ? `<span class="algo-remark"><span aria-hidden="true">▷ </span>${words(l.remark)}</span>` : "";
  // a head's remark stands in a line of words, a space behind the last of them (a step's stands at its row's end)
  const behind = (l: { remark: string }) => (l.remark ? ` ${remark(l)}` : "");

  const head = a.head.map((h) => ({ h, line: place(h) })),
    title = head.find((x) => x.h.part === "title"),
    io = head
      .filter((x) => x !== title)
      .map((x) => `<p data-line="${x.line}"><b>${LABELS[x.h.part]}:</b> ${words(x.h.fields[0])}${behind(x.h)}</p>`)
      .join("");
  let number = 0;
  const list = (steps: Step[], cls = ""): string =>
    `<ol${cls} role="list">${steps
      .map((s) => {
        const here = place(s),
          n = ++number;
        const row = `<div class="algo-line" data-line="${here}"><span class="algo-n">${n}</span><span class="algo-text">${text(s)}</span>${remark(s)}</div>`;
        return `<li>${row}${s.steps.length ? list(s.steps) : ""}</li>`;
      })
      .join("")}</ol>`;
  const steps = a.steps.length ? list(a.steps, ' class="algo-steps"') : "";

  const h = `h${o.level}`,
    named = title?.h.fields[0] ?? "",
    plain = named.replace(wikiLink("g", { empty: true }), wikiWords),
    said = plain ? `Algorithm ${o.number}: ${plain}` : `Algorithm ${o.number}`;
  const caption = `${named ? ` ${linked(named, o.link, esc)}` : ""}${title ? behind(title.h) : ""}`;
  return (
    `<div class="algo" role="group" aria-label="${esc(said)}">\n` +
    `<${h} class="algo-title" data-line="${title?.line ?? 0}"><b>Algorithm ${o.number}</b>${caption}</${h}>\n` +
    `${io ? `<div class="algo-io">${io}</div>\n` : ""}${steps}\n</div>\n`
  );
}
