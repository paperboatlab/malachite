// Export… on a note's slides: one page that holds all it shows, each slide at its shape's size. A block stands where the
// window laid it, and is drawn as Export note as HTML draws it (noteHtml.ts): a 3D part and a plot are live, a cell is its
// code and its saved output. On paper each slide is a sheet of its own.
import type { Node } from "prosemirror-model";
import { say } from "../shared/messages.ts";
import { blockText, parse } from "../shared/noteDocument.ts";
import { pageStyle, pxTall, pxWide, themeOf } from "../shared/slidePage.ts";
import { blockKey, headingsOnly, SLIDE, SLIDE_WIDTHS, type SlideBlock, slidesOf } from "../shared/slides.ts";
import { withHeadingIds } from "../shared/reader/book.ts";
import { HubError } from "./hub.ts";
import { esc, type PageOf, selfContained } from "./noteHtml.ts";
import { slideSettings } from "./slides.ts";

/** Where the window laid one block: column, row, width and height on the slide's grid, and how large a card or a cell is
 *  drawn there. */
export type Laid = [col: number, row: number, width: number, height: number, zoom: number];

/** Whether `l` is a place on a slide, with a size a card is drawn at. */
function isLaid(l: unknown): l is Laid {
  if (!Array.isArray(l) || l.length !== 5 || !l.slice(0, 4).every(Number.isInteger)) return false;
  const [col, row, width, height, zoom] = l as number[];
  return (
    col >= 0 &&
    row >= 0 &&
    width > 0 &&
    height > 0 &&
    col + width <= SLIDE.columns &&
    row + height <= SLIDE.rows &&
    zoom >= 1 &&
    zoom <= 2
  );
}

/** The note's link definitions: a block is drawn alone, and `[words][label]` in it may be defined anywhere. */
function definitions(doc: Node) {
  const all: string[] = [];
  doc.descendants((n) => {
    if (n.type.name === "raw" && /^ {0,3}\[/.test(n.attrs.src as string)) all.push(n.attrs.src as string);
  });
  return all.length ? `${all.join("\n")}\n\n` : "";
}

const refuse = (why: string) => new HubError(say("malachite.msg.bad-request", { why }));

/** Fits the slides to the window's width, on a screen; on paper they are their own size. */
const FIT = (width: number) =>
  `<script>const fit=()=>document.documentElement.style.setProperty("--fit",Math.min(1,(innerWidth-32)/${width}));addEventListener("resize",fit);fit()</script>\n`;

/** The slides of the note `rel` as one page. `laid`: for each slide, where each of its blocks stands, by the block's
 *  place among the note's. */
export async function slidesHtml(o: PageOf, rel: string, laid: unknown): Promise<{ title: string; html: string }> {
  const doc = parse(o.hub.read(rel)),
    slides = slidesOf(doc);
  if (!slides) throw refuse("a note with slides");
  const at = (i: number, b: SlideBlock) => (laid as Record<string, unknown>[] | undefined)?.[i]?.[blockKey(b)];
  // the window laid out another text than the file holds now: said, not guessed
  if (
    !Array.isArray(laid) ||
    laid.length !== slides.length ||
    !slides.every((s, i) => s.every((b) => isLaid(at(i, b))))
  )
    throw refuse("where each block of the slides stands, as the note is now");
  const defined = definitions(doc),
    settings = slideSettings(o.hub, rel),
    width = SLIDE_WIDTHS[settings.ratio],
    theme = themeOf(settings.background),
    style = Object.entries(pageStyle(width, settings.text))
      .map(([k, v]) => `${k}:${v}`)
      .join(";");
  return selfContained(o, rel, async (draw) => {
    let title = "";
    const pages: string[] = [];
    for (const [i, blocks] of slides.entries()) {
      const centred = headingsOnly(blocks),
        cells: string[] = [];
      for (const b of blocks) {
        const [col, row, w, h, zoom] = at(i, b) as Laid,
          drawn = await draw(defined + blockText(b.node, doc.attrs.eol, doc.attrs.orig), pxWide(w, width) / zoom);
        title = drawn.title;
        cells.push(
          `<div class="slide-block ${b.kind}${zoom > 1 ? " pb-tile" : ""}${centred ? " centred" : ""}" style="grid-area:${row + 1}/${col + 1}/span ${h}/span ${w}">` +
            `<div class="slide-body" style="--zoom:${zoom};--room:${pxTall(h)}px"><div class="doc reader-doc">\n${drawn.html}\n</div></div></div>`,
        );
      }
      const footed = !!(settings.footer || settings.number) && !centred;
      pages.push(
        `<section class="slide theme-${theme}${settings.background === "mint" ? " mint" : ""}${footed ? " footed" : ""}" data-slide="${i + 1}" style="${esc(style)}" aria-label="Slide ${i + 1} of ${slides.length}">\n` +
          `<div class="slide-grid">\n${cells.join("\n")}\n</div>\n` +
          (footed
            ? `<div class="slide-foot"><p><span>${esc(settings.footer)}</span>${settings.number ? `<span>${i + 1}</span>` : ""}</p></div>\n`
            : "") +
          "</section>",
      );
    }
    return {
      title: title || (await draw("")).title,
      body: `<main class="slides-out">\n${withHeadingIds(pages.join("\n")).html}\n</main>`,
      // a sheet is a slide: the printer takes this size over its own
      head: `<style data-sheet>@page{size:${width}px ${SLIDE.height}px;margin:0}</style>\n${FIT(width)}`,
    };
  });
}
