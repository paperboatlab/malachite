// What doesn't fit on a note's slides, and what else is wrong with them, while the note shows instead of them: each
// block of the note view's own drawing, copied into a slide no one sees, at the width it has there, and measured by the
// slides' rules (Slides.tsx measures where they stand).
import type { Node } from "prosemirror-model";
import { type RefObject, useEffect, useRef } from "react";
import {
  type Arranged,
  arrange,
  arrangedOf,
  placesOf,
  problemsOf,
  SLIDE,
  type SlideBlock,
  type SlideProblem,
  slideKeys,
  slidesOf,
  type TextSize,
} from "../shared/slides.ts";
import type { BlockApi } from "./editor/BlockEditor.tsx";
import { pageStyle, pxTall, pxWide, rowsOf } from "../shared/slidePage.ts";

/** Whether a line of code in a card or a cell is wider than it has room for. */
export const tooWide = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>(".cm-scroller")].some(
    (l) => l.clientWidth && l.scrollWidth / l.clientWidth > 1.01,
  );

/** A block to measure: `columns` wide, and for a card or a cell the px of the page it may take. */
type Asked = { block: SlideBlock; columns: number; room: number };
/** Its height at the note's own size, and whether a line of its code is too wide. */
type Measured = { height: number; wide: boolean };

/** Measures blocks as a slide draws them, in one layout, on a page `page` px wide: those not in `kept` already, known
 *  by all they draw and the size of the text. */
function measure(
  page: number,
  text: TextSize,
  asked: Asked[],
  root: HTMLElement,
  drawn: (at: number) => HTMLElement | null,
  sheet: HTMLElement,
  kept: Map<string, Measured>,
): Measured[] {
  const keys = asked.map(({ block, columns, room }) => {
    const el = drawn(block.at);
    // a picture still loading is as short as none
    const images = [...(el?.querySelectorAll("img") ?? [])].map((i) => i.naturalHeight).join();
    const slice = block.items ? `${block.items[0]}-${block.items[1]}` : "";
    return `${block.kind} ${slice} ${page} ${text} ${columns} ${room} ${images} ${el?.outerHTML}`;
  });
  const fresh = asked.flatMap((a, i) => (kept.has(keys[i]) ? [] : [{ ...a, key: keys[i] }]));
  const bodies = fresh.map(({ block, columns, room }) => {
    const holder = document.createElement("div"),
      body = document.createElement("div"),
      editor = document.createElement("div"),
      words = root.cloneNode(false) as HTMLElement,
      copy = drawn(block.at)?.cloneNode(true) as HTMLElement | undefined;
    if (copy && block.items && copy.tagName === "UL") {
      const [from, to] = block.items;
      copy.replaceChildren(...[...copy.children].slice(from, to));
    }
    // as Slides.tsx names them: what a slide hides or lays over a card takes no room here either
    holder.className = `slide-block ${block.kind}${block.kind === "card" || block.kind === "cell" ? " pb-tile" : ""}`;
    holder.style.width = `${pxWide(columns, page)}px`;
    body.className = "slide-body";
    body.style.setProperty("--zoom", "1");
    body.style.setProperty("--room", `${room}px`);
    editor.className = "pm-editor";
    words.contentEditable = "false";
    if (copy) words.append(copy);
    editor.append(words);
    body.append(editor);
    holder.append(body);
    for (const named of holder.querySelectorAll("[id]")) named.removeAttribute("id");
    sheet.append(holder);
    return body;
  });
  fresh.forEach((a, i) => kept.set(a.key, { height: bodies[i].offsetHeight, wide: tooWide(bodies[i]) }));
  sheet.replaceChildren();
  return keys.map((k) => kept.get(k)!);
}

/** The places of the blocks that don't fit on their slide, on a page `page` px wide with body text of this size. */
function shortOf(
  page: number,
  text: TextSize,
  arranged: readonly Arranged[],
  doc: Node,
  root: HTMLElement,
  drawn: (at: number) => HTMLElement | null,
  kept: Map<string, Measured>,
): Set<number> {
  const short = new Set<number>(),
    slides = slidesOf(doc);
  if (!slides) return short;
  const sheet = document.createElement("div");
  sheet.className = "slide theme-light slide-measure";
  sheet.inert = true;
  sheet.setAttribute("aria-hidden", "true");
  for (const [name, value] of Object.entries(pageStyle(page, text))) sheet.style.setProperty(name, String(value));
  (root.closest(".panel") ?? document.body).append(sheet);
  const hand = arrangedOf(slideKeys(doc), arranged);
  try {
    // a block's width comes of the slide's kinds of blocks alone, or of where a person put it: first the widths, then the
    // heights, then the places
    const words = slides.flatMap((blocks, n) => {
      const widths = new Map<SlideBlock, number>();
      arrange(blocks, (block, columns) => (widths.set(block, columns), 1));
      placesOf(
        blocks.map(() => null),
        hand[n],
      ).forEach((place, i) => place && widths.set(blocks[i], place.width));
      return [...widths].map(([block, columns]) => ({ block, columns, room: 0 }));
    });
    const tall = new Map(
      measure(page, text, words, root, drawn, sheet, kept).map((m, i) => [words[i].block, rowsOf(m.height)] as const),
    );
    const cards: Asked[] = [];
    for (const [n, blocks] of slides.entries()) {
      const places = placesOf(
        arrange(blocks, (b) => tall.get(b)!),
        hand[n],
      );
      blocks.forEach((block, i) => {
        const place = places[i];
        if (!place) short.add(block.at);
        else if (block.kind === "card" || block.kind === "cell") {
          const rows = block.kind === "cell" && !hand[n] ? SLIDE.rows - place.row : place.height;
          cards.push({ block, columns: place.width, room: pxTall(rows) });
        } else if (tall.get(block)! > place.height) short.add(block.at);
      });
    }
    measure(page, text, cards, root, drawn, sheet, kept).forEach((m, i) => {
      if (m.height > cards[i].room + 1 || m.wide) short.add(cards[i].block.at);
    });
  } finally {
    sheet.remove();
  }
  return short;
}

/** Counts the problems of the note that shows, again once it has stood still after a change: never on a key, and only
 *  what changed is measured. A note without a separator isn't looked at. */
export function useNoteCheck(
  api: RefObject<BlockApi | null>,
  /** The note can show as slides. */
  slides: boolean,
  /** Changes with each editor made: its note is counted then. */
  editor: number,
  there: (target: string, wiki: boolean) => boolean,
  report: (problems: SlideProblem[]) => void,
  /** The width of a slide's page: its shape's. */
  page: number,
  /** The slides a person arranged. */
  arranged: readonly Arranged[],
  /** The size of their body text. */
  text: TextSize,
) {
  // each block as measured, by all it draws: kept while the count starts over, as it does when a file of the hub
  // changes, which every save is
  const measured = useRef(new Map<string, Measured>());
  useEffect(() => {
    const drawn = slides && api.current?.drawing();
    if (!drawn) return;
    let wait = 0;
    const kept = measured.current;
    const count = () => {
      const now = api.current?.drawing();
      if (kept.size > 1000) kept.clear();
      if (now) report(problemsOf(now.doc, shortOf(page, text, arranged, now.doc, now.root, now.block, kept), there));
    };
    const soon = () => {
      clearTimeout(wait);
      wait = window.setTimeout(count, 400);
    };
    // what is typed, and what is live in it coming in
    const changed = new MutationObserver(soon),
      sized = new ResizeObserver(soon);
    changed.observe(drawn.root, { subtree: true, childList: true, characterData: true });
    sized.observe(drawn.root);
    // words in a font that has just come are another height
    const fonts = () => {
      kept.clear();
      soon();
    };
    document.fonts.addEventListener("loadingdone", fonts);
    soon();
    return () => {
      clearTimeout(wait);
      changed.disconnect();
      sized.disconnect();
      document.fonts.removeEventListener("loadingdone", fonts);
    };
  }, [editor, slides, there, page, text, String(arranged.map((a) => [a.words, a.places]))]);
}
