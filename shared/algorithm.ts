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
  ["while", /^(while\s+)(.+)()$/i],
  ["repeat", /^(repeat\s+until\s+)(.+)()$/i],
  ["elif", /^(else\s+if\s+)(.+)()$/i],
  ["else", /^(else)$/i],
  ["if", /^(if\s+)(.+)()$/i],
  ["return", /^(return\s+)(.+)()$/i],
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
