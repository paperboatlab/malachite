// A note as slides: what stands on each one, and where each block goes while nobody has arranged it. The blocks are
// the editor's reading of the note (noteDocument.ts), so a slide says what the note says. Pure: the page measures and
// draws.
import MarkdownIt from "markdown-it";
import type { Node } from "prosemirror-model";
import { split } from "./frontmatter.ts";
import { blockText, cellBlocks, schema } from "./noteDocument.ts";
import { uncommented } from "./reader/content.ts";

/** The page of a slide: its grid, and its height in its own px. Its width is its shape's. */
export const SLIDE = { columns: 12, rows: 8, height: 720 } as const;
/** The shapes a slide can have, each with its width in the page's px: the height, the grid and the size of the text are
 *  the same in all of them. */
export const SLIDE_WIDTHS = { "4:3": 960, "16:10": 1152, "16:9": 1280 } as const;
export type Ratio = keyof typeof SLIDE_WIDTHS;
export type Background = "paper" | "mint" | "dark";
/** The sizes the body text of a slide can be picked at, in the page's px; large is twice and a half a note's. */
export const TEXT_SIZES = { small: 24, medium: 28, large: 32.5 } as const;
/** A size of one's own is a whole number of the page's px between these. */
export const TEXT_OWN = { min: 14, max: 64 } as const;
/** The size of the body text: one of TEXT_SIZES, or a number of one's own. */
export type TextSize = keyof typeof TEXT_SIZES | number;
export const textPx = (text: TextSize) => (typeof text === "number" ? text : TEXT_SIZES[text]);
export const takesText = (v: unknown): v is TextSize =>
  typeof v === "string"
    ? Object.hasOwn(TEXT_SIZES, v)
    : Number.isInteger(v) && (v as number) >= TEXT_OWN.min && (v as number) <= TEXT_OWN.max;
/** What holds for all of a note's slides; `footer` and `number` stand under the grid, `text` is the size of every word
 *  that is no heading and no code. */
export type SlideSettings = { ratio: Ratio; background: Background; footer: string; number: boolean; text: TextSize };
export const SLIDE_SETTINGS: SlideSettings = {
  ratio: "16:9",
  background: "paper",
  footer: "",
  number: false,
  text: "medium",
};
/** A slide a person arranged, as the note's slides file keeps it: what it is found by (its number, its kinds of blocks,
 *  its words in short) and where each block stands, `[column, row, width, height]`, `[]` for one with no place. */
export type Arranged = { number: number; kinds: string; words: string; places: number[][] };
export type SlideKey = Omit<Arranged, "places">;
/** A note's slides file: the settings, and the slides arranged by hand. */
export type SlideFile = SlideSettings & { arranged?: Arranged[] };

/** A block of a slide. `at` is its place among the note's blocks. When one bullet list splits into separate bullet and
 *  checklist blocks on a slide, `key` distinguishes each part (defaults to `String(at)`) and `items` gives its slice
 *  `[from, to)` of the list's items. */
export type SlideBlock = {
  kind: "heading" | "text" | "card" | "cell";
  node: Node;
  at: number;
  key?: string;
  items?: [number, number];
};

/** The block's unique key on its slide (for layout export). */
export const blockKey = (b: SlideBlock) => b.key ?? String(b.at);

/** Whether a slide is a title, or empty: it has no footer. */
export const headingsOnly = (blocks: SlideBlock[]) => blocks.every((b) => b.kind === "heading");

/** Where a block stands on a slide, in grid cells. `centred`: a title slide's headings. */
export type Place = { col: number; row: number; width: number; height: number; centred?: true };

const md = MarkdownIt("default", { html: true });
/** A line that could be a separator. */
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*\r?$/m;

/** Whether a note's text has a separator, told quickly enough to ask as it is typed. */
export function separated(text: string): boolean {
  const { body } = split(text);
  return RULE.test(body) && md.parse(body, {}).some((t) => t.type === "hr" && t.level === 0);
}

/** Whether a block draws anything: an HTML comment and a link's definition don't. */
function draws(node: Node) {
  if (node.type === schema.nodes.raw) return md.parse(uncommented(node.attrs.src as string), {}).length > 0;
  return node.type !== schema.nodes.paragraph || node.content.size > 0;
}

/** Whether a bullet list item starts with an unmarked task box (`[ ]` or `[x]`). Same rule as the editor's `todoItems`. */
function isTaskItem(item: Node): boolean {
  const first = item.firstChild?.firstChild;
  return (
    !!first &&
    first.type === schema.nodes.lit &&
    first.attrs.kind === "bracket" &&
    !first.marks.length &&
    /^\[[ xX]\]$/.test(first.attrs.src as string)
  );
}

/** Splits a bullet list where items switch between regular bullets and task checkboxes, so CommonMark's merging of
 *  consecutive `- ` lists separated by a blank line does not fuse them into one slide block. */
function splitBulletList(node: Node): { node: Node; items?: [number, number] }[] {
  if (node.type !== schema.nodes.bullet_list || node.childCount < 2) return [{ node }];
  const runs: { task: boolean; from: number; items: Node[] }[] = [];
  for (let i = 0; i < node.childCount; i++) {
    const item = node.child(i),
      task = isTaskItem(item),
      last = runs[runs.length - 1];
    if (last && last.task === task) last.items.push(item);
    else runs.push({ task, from: i, items: [item] });
  }
  if (runs.length === 1) return [{ node }];
  return runs.map((run) => {
    const tight = node.attrs.tight !== false || run.items.every((it) => it.childCount <= 1);
    return {
      node: schema.nodes.bullet_list.create({ ...node.attrs, tight }, run.items),
      items: [run.from, run.from + run.items.length],
    };
  });
}

/** The note's slides, each with the separator it starts at (its place among the note's blocks); null without one.
 *  Nothing before the first separator, or after the last, is no slide; nothing between two is an empty one. */
function cut(doc: Node): { at: number; blocks: SlideBlock[] }[] | null {
  const cells = new Set(cellBlocks(doc));
  const slides: { at: number; blocks: SlideBlock[] }[] = [{ at: 0, blocks: [] }];
  doc.forEach((node, pos, at) => {
    if (node.type === schema.nodes.horizontal_rule) slides.push({ at, blocks: [] });
    else if (draws(node)) {
      const kind = cells.has(pos)
        ? "cell"
        : node.type === schema.nodes.heading
          ? "heading"
          : node.type === schema.nodes.embed
            ? "card"
            : "text";
      if (kind === "text") {
        const parts = splitBulletList(node);
        parts.forEach((part, k) =>
          slides[slides.length - 1].blocks.push({
            kind,
            node: part.node,
            at,
            ...(k > 0 ? { key: `${at}.${k}` } : {}),
            ...(part.items ? { items: part.items } : {}),
          }),
        );
      } else slides[slides.length - 1].blocks.push({ kind, node, at });
    }
  });
  if (slides.length === 1) return null;
  if (!slides[slides.length - 1].blocks.length) slides.pop();
  if (slides.length > 1 && !slides[0].blocks.length) slides.shift();
  return slides;
}

/** The note's slides, cut where the note draws a separator (`---`); null when it has none. */
export function slidesOf(doc: Node): SlideBlock[][] | null {
  return cut(doc)?.map((s) => s.blocks) ?? null;
}

/** What is wrong with a slide: `text`, `cell` and `card` don't fit, `missing` names a file the hub hasn't, `empty` has
 *  nothing on it. `slide` is from 1, `at` the block's place among the note's (an empty slide's: its separator). */
export type SlideProblem = { slide: number; at: number } & (
  | { what: "text" | "cell" | "empty" }
  | { what: "card" | "missing"; name: string }
);

/** The files a block embeds: a card, a picture in a line, `![[…]]` inside a sentence. */
function embeds(node: Node): { target: string; wiki: boolean }[] {
  const found: { target: string; wiki: boolean }[] = [];
  const look = (n: Node) => {
    if (n.type === schema.nodes.embed && !n.attrs.draft)
      found.push({ target: n.attrs.target as string, wiki: n.attrs.wiki as boolean });
    else if (n.type === schema.nodes.image) found.push({ target: n.attrs.src as string, wiki: false });
    else if (n.type === schema.nodes.lit && (n.attrs.src as string).startsWith("![["))
      found.push({ target: (n.attrs.src as string).slice(3, -2).split(/[#|]/)[0].trim(), wiki: true });
  };
  look(node);
  node.descendants(look);
  return found;
}
const named = (target: string) => target.slice(target.lastIndexOf("/") + 1);

/** The list on the Slides button, in the slides' order, each line of it once a slide. `short` holds the places of the blocks that don't fit (the page
 *  measures them); `there` says whether an embed's target is there. */
export function problemsOf(
  doc: Node,
  short: ReadonlySet<number>,
  there: (target: string, wiki: boolean) => boolean,
): SlideProblem[] {
  const found = (cut(doc) ?? []).flatMap(({ at, blocks }, i): SlideProblem[] => {
    const slide = i + 1;
    if (!blocks.length) return [{ slide, at, what: "empty" }];
    return blocks.flatMap((b): SlideProblem[] => {
      const files = embeds(b.node),
        gone = files.filter((f) => !there(f.target, f.wiki));
      const out: SlideProblem[] = gone.map((f) => ({ slide, at: b.at, what: "missing", name: named(f.target) }));
      if (short.has(b.at))
        out.push(
          b.kind === "card"
            ? { slide, at: b.at, what: "card", name: named(files[0].target) }
            : { slide, at: b.at, what: b.kind === "cell" ? "cell" : "text" },
        );
      return out;
    });
  });
  const seen = new Set<string>();
  return found.filter((p) => {
    const line = `${p.slide} ${p.what} ${"name" in p ? p.name : ""}`;
    return !seen.has(line) && !!seen.add(line);
  });
}

/** A slide that arranges itself: a place for each of its blocks, null for one it has no room left for. `rows` says how
 *  many rows a block is tall at so many columns. */
export function arrange(
  blocks: readonly SlideBlock[],
  rows: (block: SlideBlock, columns: number) => number,
): (Place | null)[] {
  const { columns: C, rows: R } = SLIDE;
  const places = new Map<SlideBlock, Place>();
  const tall = (block: SlideBlock, width: number) => Math.max(1, rows(block, width));
  /** The blocks one under the other from `row`, down to `end` at the most; the row after the last. */
  const stack = (list: SlideBlock[], width: number, row: number, end: number, centred?: true) => {
    for (const block of list) {
      const n = tall(block, width);
      if (row < end)
        places.set(block, { col: 0, row, width, height: Math.min(n, end - row), ...(centred && { centred }) });
      row += n;
    }
    return Math.min(row, end);
  };
  const headings = blocks.filter((b) => b.kind === "heading"),
    text = blocks.filter((b) => b.kind === "text"),
    cards = blocks.filter((b) => b.kind === "card" || b.kind === "cell");
  // a slide of headings alone is a title slide: they stand in its middle
  const title = !text.length && !cards.length;
  const top = stack(headings, C, title ? 3 : 0, R, title || undefined);
  if (cards.length === 1 && text.length) {
    // one card and some text: side by side under the headings
    const half = C / 2,
      [card] = cards;
    stack(text, half, top, R);
    if (top < R) {
      const height = Math.min(R - top, card.kind === "cell" ? tall(card, half) : 5);
      places.set(card, { col: half, row: top, width: half, height });
    }
  } else if (cards.length) {
    // the text, then the cards side by side under it, which it leaves two rows at the least
    const row = stack(text, C, top, Math.max(top, R - 2)),
      width = Math.max(1, Math.floor(C / cards.length));
    cards.forEach((card, i) => {
      if (row < R && (i + 1) * width <= C) places.set(card, { col: i * width, row, width, height: R - row });
    });
  } else stack(text, C, top, R);
  return blocks.map((b) => places.get(b) ?? null);
}

/** A few characters that are the same for the same words (FNV-1a). */
function inShort(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** What each slide of the note is found by. */
export function slideKeys(doc: Node): SlideKey[] {
  return (slidesOf(doc) ?? []).map((blocks, i) => ({
    number: i + 1,
    kinds: blocks.map((b) => b.kind).join(" "),
    words: inShort(blocks.map((b) => blockText(b.node, doc.attrs.eol, doc.attrs.orig)).join("\n\n")),
  }));
}

/** What was arranged of each slide. A slide is found by its words, wherever it stands now; else by its number, if its
 *  blocks are of the same kinds in the same order still (a corrected word). */
export function arrangedOf(slides: readonly SlideKey[], kept: readonly Arranged[]): (Arranged | undefined)[] {
  const left = new Set(kept),
    found: (Arranged | undefined)[] = slides.map(() => undefined);
  for (const same of [
    (a: Arranged, s: SlideKey) => a.words === s.words && a.number === s.number,
    (a: Arranged, s: SlideKey) => a.words === s.words,
    (a: Arranged, s: SlideKey) => a.number === s.number,
  ])
    slides.forEach((s, i) => {
      const a = !found[i] && [...left].find((a) => a.kinds === s.kinds && same(a, s));
      if (!a) return;
      found[i] = a;
      left.delete(a);
    });
  return found;
}

/** Where a slide's blocks stand: as a person arranged it, else as it arranges itself (`own`). */
export function placesOf(own: (Place | null)[], arranged: Arranged | undefined): (Place | null)[] {
  if (!arranged) return own;
  return own.map((place, i) => {
    const [col, row, width, height] = arranged.places[i] ?? [];
    return height ? { col, row, width, height, ...(place?.centred && { centred: true as const }) } : null;
  });
}

/** An open rectangle on the slide's 12×8 grid for placing an unplaced block: prefers `wantH` rows at the widest fit
 *  down to `min(wantW, 4)`, then shorter rows at that readable width, and finally any free rectangle down to 1×1. */
export function freeSpot(places: readonly (Place | null)[], wantW: number, wantH: number): Place | null {
  const { columns: C, rows: R } = SLIDE;
  const taken = new Set<string>();
  for (const p of places) {
    if (!p) continue;
    for (let x = p.col; x < p.col + p.width; x++) for (let y = p.row; y < p.row + p.height; y++) taken.add(`${x},${y}`);
  }
  const free = (col: number, row: number, w: number, h: number) => {
    for (let x = col; x < col + w; x++) for (let y = row; y < row + h; y++) if (taken.has(`${x},${y}`)) return false;
    return true;
  };
  const find = (w: number, h: number): Place | null => {
    for (let row = 0; row + h <= R; row++)
      for (let col = 0; col + w <= C; col++) if (free(col, row, w, h)) return { col, row, width: w, height: h };
    return null;
  };
  const targetW = Math.min(C, Math.max(1, wantW)),
    targetH = Math.min(R, Math.max(1, wantH)),
    minW = Math.min(targetW, 4);
  for (let w = targetW; w >= minW; w--) {
    const p = find(w, targetH);
    if (p) return p;
  }
  for (let h = targetH - 1; h >= 1; h--) {
    for (let w = targetW; w >= minW; w--) {
      const p = find(w, h);
      if (p) return p;
    }
  }
  for (let h = targetH; h >= 1; h--) {
    for (let w = minW - 1; w >= 1; w--) {
      const p = find(w, h);
      if (p) return p;
    }
  }
  return null;
}
