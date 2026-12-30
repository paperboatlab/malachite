// A note as slides: what stands on each one, and where each block goes while nobody has arranged it. The blocks are
// the editor's reading of the note (noteDocument.ts), so a slide says what the note says. Pure: the page measures and
// draws.
import MarkdownIt from "markdown-it";
import type { Node } from "prosemirror-model";
import { split } from "./frontmatter.ts";
import { cellBlocks, schema } from "./noteDocument.ts";
import { uncommented } from "./reader/content.ts";

/** The page of a slide: its grid, and its own px (16 by 9). */
export const SLIDE = { columns: 12, rows: 8, width: 1280, height: 720 } as const;

/** A block of a slide. `at` is its place among the note's blocks. */
export type SlideBlock = { kind: "heading" | "text" | "card" | "cell"; node: Node; at: number };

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

/** The note's slides, cut where the note draws a separator (`---`); null when it has none. Nothing before the first
 *  one, or after the last, is no slide; nothing between two is an empty one. */
export function slidesOf(doc: Node): SlideBlock[][] | null {
  const cells = new Set(cellBlocks(doc));
  const slides: SlideBlock[][] = [[]];
  doc.forEach((node, pos, at) => {
    if (node.type === schema.nodes.horizontal_rule) slides.push([]);
    else if (draws(node)) {
      const kind = cells.has(pos)
        ? "cell"
        : node.type === schema.nodes.heading
          ? "heading"
          : node.type === schema.nodes.embed
            ? "card"
            : "text";
      slides[slides.length - 1].push({ kind, node, at });
    }
  });
  if (slides.length === 1) return null;
  if (!slides[slides.length - 1].length) slides.pop();
  if (slides.length > 1 && !slides[0].length) slides.shift();
  return slides;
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
