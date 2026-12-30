// The note as slides, one below the other: each a page of 12 by 8 on the kit's Board, scaled as a whole, its blocks
// drawn as the note view draws them (`draw`: the note's own editor, read-only). Where a block stands is shared/slides.ts;
// how tall it is, this page measures where it stands: its width never depends on a height, so it is measured once.
import { Icon } from "@paperboatlab/ui";
import { Board } from "@paperboatlab/ui/board";
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { blockText, parse } from "../shared/noteDocument.ts";
import { arrange, SLIDE, type SlideBlock, slidesOf } from "../shared/slides.ts";
import { count } from "./viewFiles.ts";

/** A slide is paper in both themes: its own theme, whatever the window's. */
export const THEME = "light";
/** The margins round a slide's grid and the gap between its cells, in the page's own px. */
const PAGE = { side: 80, top: 48, gap: 18 };
const ROW = (SLIDE.height - 2 * PAGE.top - (SLIDE.rows - 1) * PAGE.gap) / SLIDE.rows;
/** The rows a block `height` px tall takes (a px of rounding is not a row more). */
const rowsOf = (height: number) => Math.max(1, Math.ceil((height + PAGE.gap - 1) / (ROW + PAGE.gap)));
const STYLE = {
  "--slide-width": `${SLIDE.width}px`,
  "--slide-ratio": `${SLIDE.width} / ${SLIDE.height}`,
  "--slide-side": `${PAGE.side}px`,
  "--slide-top": `${PAGE.top}px`,
  "--slide-gap": `${PAGE.gap}px`,
} as CSSProperties;

type Drawn = SlideBlock & { text: string };
type Draw = (markdown: string, label: string) => ReactNode;

export function Slides({
  text,
  draw,
  onOpen,
  onShown,
}: {
  /** The note, as it is now. */
  text: string;
  /** A block of the note, drawn. */
  draw: Draw;
  /** A double click on the block that is `at` among the note's: its words in the note. */
  onOpen: (at: number) => void;
  /** The slide in the middle of the page, from 1, and how many there are. */
  onShown: (n: number, of: number) => void;
}) {
  const slides = useMemo(() => {
    const doc = parse(text);
    return slidesOf(doc)?.map((blocks) =>
      blocks.map((b): Drawn => ({ ...b, text: blockText(b.node, doc.attrs.eol, doc.attrs.orig) })),
    );
  }, [text]);
  const of = slides?.length ?? 0;
  const page = useRef<HTMLDivElement>(null);
  const [middle, setMiddle] = useState(0);
  const look = () => {
    const el = page.current;
    if (!el) return;
    const at = el.scrollTop + el.clientHeight / 2,
      all = [...el.querySelectorAll<HTMLElement>(":scope > .slide")],
      i = all.findIndex((s) => s.offsetTop + s.offsetHeight > at);
    setMiddle(i < 0 ? Math.max(0, all.length - 1) : i);
  };
  // the page's size changes (a side panel, the window): another slide may stand in the middle
  useLayoutEffect(() => {
    const el = page.current;
    if (!el) return;
    const watch = new ResizeObserver(look);
    watch.observe(el);
    look();
    return () => watch.disconnect();
  }, [of]);
  useEffect(() => onShown(Math.min(middle, of - 1) + 1, of), [middle, of]);
  if (!slides)
    return (
      <div className="slides empty">
        <p>No separator yet: type --- on an empty line where the next slide begins.</p>
      </div>
    );
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the page takes the focus, so that keys scroll it
    <section className="slides" aria-label="Slides" tabIndex={0} ref={page} onScroll={look}>
      {slides.map((blocks, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a slide is its place in the note
        <Slide key={i} n={i + 1} current={i === middle} blocks={blocks} draw={draw} onOpen={onOpen} />
      ))}
    </section>
  );
}

function Slide({
  n,
  current,
  blocks,
  draw,
  onOpen,
}: {
  n: number;
  current: boolean;
  blocks: Drawn[];
  draw: Draw;
  onOpen: (at: number) => void;
}) {
  // a block's id is its words and which of the slide's it is with them: typing elsewhere leaves its editor be
  const ids = useMemo(() => {
    const seen = new Map<string, number>();
    return new Map(
      blocks.map((b) => {
        const nth = seen.get(b.text) ?? 0;
        seen.set(b.text, nth + 1);
        return [b as SlideBlock, `${nth} ${b.text}`];
      }),
    );
  }, [blocks]);
  const [heights, setHeights] = useState<ReadonlyMap<string, number>>(new Map());
  const measured = (id: string, height: number) =>
    setHeights((was) => (was.get(id) === height ? was : new Map(was).set(id, height)));
  const places = arrange(blocks, (b) => rowsOf(heights.get(ids.get(b)!) ?? 0));
  const shown = blocks.flatMap((b, i) => (places[i] ? [{ id: ids.get(b)!, block: b, place: places[i] }] : []));
  // words are never gone without a sign: a block the slide has no room for, and one it cuts off (a card fits its place)
  const gone = blocks.length - shown.length,
    cut = shown.filter((x) => x.block.kind !== "card" && rowsOf(heights.get(x.id) ?? 0) > x.place.height).length;
  return (
    <div className={`slide theme-${THEME}${current ? " current" : ""}`} data-slide={n} style={STYLE}>
      <Board
        cards={Object.fromEntries(shown.map((x) => [x.id, { resizable: true }]))}
        layout={{
          columns: SLIDE.columns,
          instruments: shown.map(({ id, place }) => ({
            block: id,
            at: [place.col, place.row],
            span: [place.width, place.height],
          })),
        }}
        onLayout={() => {}}
        arrange={false}
        tab=""
        onTab={() => {}}
        empty={null}
        page={{ columns: SLIDE.columns, rows: SLIDE.rows, width: SLIDE.width, height: SLIDE.height }}
        face={(p) => {
          const x = shown.find((s) => s.id === p.block)!;
          return (
            <Block
              kind={x.block.kind}
              centred={x.place.centred}
              onHeight={(h) => measured(x.id, h)}
              onOpen={() => onOpen(x.block.at)}
            >
              {draw(x.block.text, `Slide ${n}`)}
            </Block>
          );
        }}
      />
      {(gone > 0 || cut > 0) && (
        <p className="slide-short" role="status">
          <Icon name="warning" />
          No room:{" "}
          {[gone && `${count(gone, "block")} not shown`, cut && `${count(cut, "block")} cut off`]
            .filter(Boolean)
            .join(", ")}
        </p>
      )}
      <span className="slide-number">{n}</span>
    </div>
  );
}

function Block({
  kind,
  centred,
  onHeight,
  onOpen,
  children,
}: {
  kind: SlideBlock["kind"];
  centred?: true;
  onHeight: (height: number) => void;
  onOpen: () => void;
  children: ReactNode;
}) {
  const body = useRef<HTMLDivElement>(null),
    say = useRef(onHeight);
  say.current = onHeight;
  useLayoutEffect(() => {
    const el = body.current!;
    // nothing there yet (its editor comes after it): no height to say
    const watch = new ResizeObserver(() => el.offsetHeight && say.current(el.offsetHeight));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a double click is a short way to the words; Back is the other
    <div
      className={`slide-block ${kind}${centred ? " centred" : ""}`}
      onDoubleClick={(e) => {
        if (!(e.target as Element).closest("button, a, input, select, textarea, summary")) onOpen();
      }}
    >
      <div ref={body} className="slide-body">
        {children}
      </div>
    </div>
  );
}
