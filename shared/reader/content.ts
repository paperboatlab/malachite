// What an embed of another kind of file shows, pure: a note's section by its heading or by an algorithm's title, a
// CSV's first rows, and what a Modelica file declares (Articula draws its diagram; Malachite says what it is).

import { isAlgorithm, parse } from "../algorithm.ts";
import { fenceAt } from "../cells.ts";
import { wikiLink, wikiWords } from "../wikilink.ts";

const HEADING = /^(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/;

// a code block or a code span (kept), or an HTML comment (taken out)
const CODE_OR_COMMENT = /^[ \t]*(`{3,}|~{3,})[\s\S]*?^[ \t]*\1|(`+)[\s\S]*?\2|<!--[\s\S]*?-->/gm;

/** A note's Markdown without its HTML comments, which the reader doesn't show, each of its lines where it was. */
export const uncommented = (body: string) =>
  body.replace(CODE_OR_COMMENT, (m) => (m.startsWith("<!--") ? m.replace(/[^\n]/g, "") : m));

/** The headings of a note's body, in order (none inside code or a comment). */
export function headings(body: string): { level: number; text: string; line: number }[] {
  const out: { level: number; text: string; line: number }[] = [],
    lines = uncommented(body).split("\n"),
    flat = lines.map((l) => l.trimStart()); // a list item's code is indented
  for (let i = 0; i < lines.length; i++) {
    const fence = fenceAt(flat, i);
    if (fence) {
      i = fence.close;
      continue;
    }
    const h = HEADING.exec(lines[i]);
    if (h) out.push({ level: h[1].length, text: h[2], line: i });
  }
  return out;
}

/** An algorithm block's title as words ("" when it has none): the name `[[note#…]]` finds it by. */
export const algorithmTitle = (src: string) =>
  (parse(src).head.find((h) => h.part === "title")?.fields[0] ?? "")
    .replace(wikiLink("g", { empty: true }), wikiWords)
    .trim();

/** A note's algorithm blocks that have a title, in order (none inside other code or a comment), each as it is written,
 *  without the `>` of a callout and the indent of a list item. */
export function algorithms(body: string): { title: string; block: string }[] {
  if (!/algorithm/i.test(body)) return []; // asked of every note of a hub
  const out: { title: string; block: string }[] = [],
    lines = uncommented(body).split("\n");
  for (let i = 0; i < lines.length; i++) {
    const quotes = /^(?:[ \t]*>)*/.exec(lines[i])![0].split(">").length - 1;
    /** A line inside as many quotes as the block's first, or null where the quote ends. */
    const inside = (line: string) => {
      for (let k = 0; k < quotes; k++) {
        const mark = /^[ \t]*>[ ]?/.exec(line);
        if (!mark) return null;
        line = line.slice(mark[0].length);
      }
      return line;
    };
    const open = /^([ \t]*)(`{3,}(?!.*`)|~{3,})(.*)$/.exec(inside(lines[i])!);
    if (!open) continue;
    const [, indent, fence, info] = open,
      end = new RegExp(`^[ \\t]*${fence[0]}{${fence.length},}\\s*$`),
      written: string[] = [];
    for (i++; i < lines.length; i++) {
      const line = inside(lines[i]);
      if (line === null) i--; // the quote ends, and the block with it
      if (line === null || end.test(line)) break;
      written.push(line.slice(Math.min(indent.length, /^ */.exec(line)![0].length)));
    }
    if (!isAlgorithm(info)) continue;
    const title = algorithmTitle(written.join("\n"));
    if (title) out.push({ title, block: [`${fence}algorithm`, ...written, fence].join("\n") });
  }
  return out;
}

/** What `[[note#…]]` can name in a note: its headings, and the titles of its algorithms that no heading has. */
export function sectionNames(body: string): string[] {
  const names = headings(body).map((h) => h.text),
    taken = new Set(names.map((n) => n.trim().toLowerCase()));
  for (const { title } of algorithms(body))
    if (!taken.has(title.toLowerCase())) {
      taken.add(title.toLowerCase());
      names.push(title);
    }
  return names;
}

/** The part of `body` under the heading `name` (any case), down to the next heading as high or higher, or, where no
 *  heading has that name, the algorithm of that title; null when the note has neither. */
export function section(body: string, name: string): string | null {
  const hs = headings(body),
    want = name.trim().toLowerCase(),
    i = hs.findIndex((h) => h.text.trim().toLowerCase() === want);
  if (i < 0) return algorithms(body).find((a) => a.title.toLowerCase() === want)?.block ?? null;
  const end = hs.slice(i + 1).find((h) => h.level <= hs[i].level);
  return body.split("\n").slice(hs[i].line, end?.line).join("\n").trim();
}

/** A CSV's header and first rows (comma separated, quotes kept simple), and how many rows it has. */
export function csvRows(text: string, max = 8): { head: string[]; rows: string[][]; count: number } {
  const lines = text
    .replace(/\r/g, "")
    .split("\n")
    .filter((l) => l.trim());
  const cells = (l: string) => l.split(",").map((c) => c.trim().replace(/^"(.*)"$/, "$1"));
  return {
    head: lines.length ? cells(lines[0]) : [],
    rows: lines.slice(1, max + 1).map(cells),
    count: Math.max(0, lines.length - 1),
  };
}

const KINDS = "model|block|connector|record|package|function|type|class|operator";

/** What a .mo file declares: its first class (kind, name, description, the package it is `within`) and the classes
 *  inside it. shortcut: read with patterns, not a Modelica parser: enough to name a file; Articula reads it truly. */
export function modelica(text: string): {
  kind: string;
  name: string;
  within?: string;
  description?: string;
  classes: { kind: string; name: string }[];
} | null {
  // strings out of the way first (a description may say "a model of the rig"), kept to give the first one back
  const strings: string[] = [];
  const code = text.replace(/"(?:[^"\\]|\\.)*"|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) =>
    m[0] === '"' ? `"${strings.push(m.slice(1, -1)) - 1}"` : " ",
  );
  const decl = new RegExp(
    `(?:^|[\\s;])(?:(?:encapsulated|partial|expandable|replaceable|redeclare|final|inner|outer|pure|impure)\\s+)*(${KINDS})\\s+([A-Za-z_]\\w*)(?:\\s+"(\\d+)")?`,
    "g",
  );
  const all = [...code.matchAll(decl)];
  if (!all.length) return null;
  const [first, ...rest] = all,
    within = /\bwithin\s+([\w.]+)\s*;/.exec(code)?.[1];
  return {
    kind: first[1],
    name: first[2],
    ...(within ? { within } : {}),
    ...(first[3] ? { description: strings[Number(first[3])] } : {}),
    classes: rest
      .map((m) => ({ kind: m[1], name: m[2] }))
      .filter((c, i, l) => l.findIndex((x) => x.name === c.name) === i),
  };
}
