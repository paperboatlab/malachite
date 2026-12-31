// The note as slides, one below the other: each a page of 12 by 8 on the kit's Board, scaled as a whole, its blocks
// drawn as the note view draws them (`draw`: the note's own editor, read-only). Where a block stands is shared/slides.ts
// until a person drags it or its corner, and again after "Arrange by itself" (a right click) or an undo; how tall it is, this page
// measures where it stands: its width never depends on a height. A card and a cell are drawn larger than in a note, as
// large as they fit. A block whose inside answers the pointer (a plot, a 3D part, a cell) is dragged by its edge.
import { Icon } from "@paperboatlab/ui";
import { arrange as boardPlaces, Board, type BoardLayout } from "@paperboatlab/ui/board";
import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { blockText, parse } from "../shared/noteDocument.ts";
import {
  type Arranged,
  arrange,
  arrangedOf,
  freeSpot,
  headingsOnly,
  type Place,
  placesOf,
  problemsOf,
  SLIDE,
  SLIDE_WIDTHS,
  type SlideBlock,
  type SlideFile,
  type SlideKey,
  type SlideProblem,
  type SlideSettings,
  slideKeys,
  slidesOf,
} from "../shared/slides.ts";
import { isWebAddress } from "../shared/wikilink.ts";
import { mediaOf } from "./files.tsx";
import { PointerMenu } from "./PointerMenu.tsx";
import { tooWide } from "./slideCheck.ts";
import { pageStyle, pxTall, rowsOf, themeOf } from "../shared/slidePage.ts";
import { ARRANGE_STEP, type Move } from "./useSlideSettings.ts";
import { count } from "./viewFiles.ts";

/** How large a card's and a cell's own words and keys are drawn, against a note's: smaller only where they don't fit,
 *  and never smaller than in the note. */
const LARGE = 2;
/** What on a slide takes a press for itself, and a double click. */
const CONTROLS = "button, a, input, select, textarea, summary";

/** Whether a block's inside answers the pointer, as in the note: a cell, and a card but a picture or a link. */
function liveBlock({ kind, node }: SlideBlock) {
  if (kind !== "card") return kind === "cell";
  const target = node.attrs.target as string;
  return !(isWebAddress(target) || mediaOf(target) === "image");
}

/** What keeps a right click for itself: a link, a field and words selected to copy; and a finger held on a live block
 *  drags it. */
function keepsRightClick(e: MouseEvent) {
  const t = e.target as Element,
    chosen = getSelection();
  return (
    !!t.closest("a, input, textarea, select") ||
    (!!chosen && !chosen.isCollapsed && e.currentTarget.contains(chosen.anchorNode)) ||
    ((e.nativeEvent as PointerEvent).pointerType === "touch" && !!t.closest(".board-cell.live"))
  );
}

type Drawn = SlideBlock & { text: string };
export type Draw = (markdown: string, label: string) => ReactNode;

/** The note's slides, each block with its words; null without a separator. */
export function useSlides(text: string) {
  const doc = useMemo(() => parse(text), [text]);
  const slides = useMemo(
    () =>
      slidesOf(doc)?.map((blocks) =>
        blocks.map((b): Drawn => ({ ...b, text: blockText(b.node, doc.attrs.eol, doc.attrs.orig) })),
      ),
    [doc],
  );
  return { doc, slides };
}

export function Slides({
  text,
  settings,
  draw,
  onOpen,
  onShown,
  there,
  onChecked,
  go,
  onArrange,
  onArrangeByItself,
  fixed,
}: {
  /** The note, as it is now. */
  text: string;
  settings: SlideFile;
  /** A block of the note, drawn. */
  draw: Draw;
  /** A double click on the block that is `at` among the note's: its words in the note. */
  onOpen: (at: number) => void;
  /** The slide in the middle of the page, from 1, and how many there are. */
  onShown: (n: number, of: number) => void;
  /** Whether an embed's target is there. */
  there: (target: string, wiki: boolean) => boolean;
  /** What is wrong with the slides, as measured. */
  onChecked: (problems: SlideProblem[]) => void;
  /** A problem picked from the list: its block in sight and marked for a moment. */
  go: SlideProblem | null;
  /** Where one slide's blocks stand now, moved or resized by hand, and what was kept of it; none where they can't be. */
  onArrange?: (slide: Arranged, was: Arranged | undefined, how: Move) => void;
  /** Slide `n` is to lay itself out again: `kept` is what a person arranged of it. */
  onArrangeByItself: (n: number, slide: SlideKey, kept: Arranged) => void;
  /** Why nothing here can be arranged: a sealed note, an example. */
  fixed: string | undefined;
}) {
  const { doc, slides } = useSlides(text);
  const keys = useMemo(() => slideKeys(doc), [doc]);
  const arranged = arrangedOf(keys, settings.arranged ?? []);
  const of = slides?.length ?? 0;
  // the right click's menu, on the slide `i`
  const [menu, setMenu] = useState<{ i: number; x: number; y: number } | null>(null);
  const kept = menu ? arranged[menu.i] : undefined,
    why = fixed ?? (kept ? undefined : "this slide lays itself out");
  // the blocks that don't fit, as each slide measures them
  const [shorts, setShorts] = useState<ReadonlyMap<number, number[]>>(new Map());
  const short = (n: number, ats: number[]) =>
    setShorts((was) => (String(was.get(n) ?? []) === String(ats) ? was : new Map(was).set(n, ats)));
  const problems = useMemo(
    () => problemsOf(doc, new Set([...shorts].flatMap(([n, ats]) => (n <= of ? ats : []))), there),
    [doc, shorts, of, there],
  );
  useEffect(() => onChecked(problems), [problems]);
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
  // the page's size changes (a side panel, the window) or the slides' shape: another slide may stand in the middle
  useLayoutEffect(() => {
    const el = page.current;
    if (!el) return;
    const watch = new ResizeObserver(look);
    watch.observe(el);
    look();
    return () => watch.disconnect();
  }, [of, settings.ratio]);
  useEffect(() => onShown(Math.min(middle, of - 1) + 1, of), [middle, of]);
  useEffect(() => {
    const slide = go && page.current?.querySelector(`.slide[data-slide="${go.slide}"]`);
    if (!slide) return;
    slide.scrollIntoView({ block: "nearest" });
    // a block that was left out has no place to mark: the slide's line that says so
    const block = slide.querySelector<HTMLElement>(`[data-at="${go.at}"]`) ?? slide.querySelector(".slide-short");
    if (!(block instanceof HTMLElement)) return;
    block.dataset.found = "";
    const done = () => delete block.dataset.found;
    const late = window.setTimeout(done, 1500);
    return () => {
      clearTimeout(late);
      done();
    };
  }, [go]);
  if (!slides)
    return (
      <div className="slides empty">
        <p>No separator yet: type --- on an empty line where the next slide begins.</p>
      </div>
    );
  return (
    <>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the page takes the focus, so that keys scroll it */}
      <section className="slides" aria-label="Slides" tabIndex={0} ref={page} onScroll={look}>
        {slides.map((blocks, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a slide is its place in the note
          <Slide
            key={i}
            n={i + 1}
            current={i === middle}
            blocks={blocks}
            settings={settings}
            draw={draw}
            onOpen={onOpen}
            onShort={short}
            arranged={arranged[i]}
            onArrange={onArrange && ((places, how) => onArrange({ ...keys[i], places }, arranged[i], how))}
            onMenu={(x, y) => setMenu({ i, x, y })}
          />
        ))}
      </section>
      {menu && (
        <PointerMenu
          at={menu}
          label="Slide"
          entries={[
            {
              id: "slide.arrange-itself",
              label: ARRANGE_STEP,
              disabled: !!why,
              why,
              run: () => onArrangeByItself(menu.i + 1, keys[menu.i], kept!),
            },
          ]}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  );
}

/** A short label for an unplaced block's chip at the slide foot. */
function goneLabel(b: Drawn): string {
  if (b.kind === "card") {
    const target = (b.node.attrs.target as string) ?? "";
    return target.slice(target.lastIndexOf("/") + 1) || "Card";
  }
  const line = b.text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean)
    ?.replace(/^#{1,6}\s+/, "");
  if (!line) return b.kind === "cell" ? "Code cell" : "Block";
  return line.length > 22 ? `${line.slice(0, 21)}…` : line;
}

/** The desired grid size when placing an unplaced block back onto the slide. */
function wantSize(b: Drawn): [number, number] {
  if (b.kind === "card" || b.kind === "cell") return [6, 3];
  if (b.kind === "heading") return [SLIDE.columns, 1];
  const lines = b.text.split(/\r?\n/).filter((l) => l.trim()).length;
  return [SLIDE.columns, Math.min(4, Math.max(1, lines))];
}

/** One slide of the note: its page, its blocks, its footer and what says that something found no room. */
export function Slide({
  n,
  current,
  blocks,
  settings,
  draw,
  onOpen,
  onShort,
  arranged,
  onArrange,
  onMenu,
}: {
  n: number;
  current: boolean;
  blocks: Drawn[];
  settings: SlideSettings;
  draw: Draw;
  onOpen: (at: number) => void;
  /** The places of the blocks of the slide that don't fit. */
  onShort: (n: number, ats: number[]) => void;
  /** Where a person put its blocks. */
  arranged?: Arranged;
  /** A block was moved or resized: where they all stand now. Absent: they stay. */
  onArrange?: (places: number[][], how: Move) => void;
  /** A right click on the slide, at this point. Absent: the browser's own. */
  onMenu?: (x: number, y: number) => void;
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
  // the cards and cells that don't fit even at the note's own size
  const [over, setOver] = useState<ReadonlySet<string>>(new Set());
  const overflows = (id: string, is: boolean) =>
    setOver((was) => {
      if (was.has(id) === is) return was;
      const next = new Set(was);
      if (is) next.add(id);
      else next.delete(id);
      return next;
    });
  const places = placesOf(
    arrange(blocks, (b) => rowsOf(heights.get(ids.get(b)!) ?? 0)),
    arranged,
  );
  const shown = blocks.flatMap((b, i) => (places[i] ? [{ id: ids.get(b)!, block: b, place: places[i] }] : []));
  const cards = Object.fromEntries(
    shown.map((x, k) => [x.id, { resizable: true, live: liveBlock(x.block), name: `Block ${k + 1} of slide ${n}` }]),
  );
  /** Where each block stands in a layout the Board hands back, `[]` for one it has no place for. */
  const placesIn = (layout: BoardLayout | undefined) => {
    const at = new Map(
      boardPlaces(cards, layout, SLIDE.columns, SLIDE.rows).instruments.map((p) => [p.block, [p.col, p.row, p.w, p.h]]),
    );
    return blocks.map((b) => at.get(ids.get(b)!) ?? []);
  };
  const slideEl = useRef<HTMLDivElement>(null);
  // words are never gone without a sign: a block the slide has no room for, and one it cuts off (a card fits its place)
  const gone = blocks.flatMap((b, i) => (places[i] ? [] : [{ block: b, index: i }])),
    cut = shown.filter((x) =>
      x.block.kind === "card" || x.block.kind === "cell"
        ? over.has(x.id)
        : rowsOf(heights.get(x.id) ?? 0) > x.place.height,
    );
  const short = [...gone.map((g) => g.block), ...cut.map((x) => x.block)].map((b) => b.at).sort((a, b) => a - b);
  const placeBack = (index: number, spot: Place) => {
    const id = ids.get(blocks[index])!;
    const next = places.map((p, i) =>
      i === index ? [spot.col, spot.row, spot.width, spot.height] : p ? [p.col, p.row, p.width, p.height] : [],
    );
    onArrange?.(next, { what: "move" });
    requestAnimationFrame(() =>
      slideEl.current?.querySelector<HTMLElement>(`.board-cell[data-card="${CSS.escape(id)}"]`)?.focus(),
    );
  };
  // whether the pointer went down on a corner, and the arrow keys' row on the block that has the focus: one object from
  // its first press until it loses the focus
  const sizing = useRef(false),
    rows = useRef(new WeakMap<EventTarget, object>()),
    keyRow = useRef<object>(undefined);
  useEffect(() => onShort(n, short), [n, String(short)]);
  const width = SLIDE_WIDTHS[settings.ratio];
  // none on a slide of headings alone; the margin under the grid is kept free for it with and without
  const footed = !!(settings.footer || settings.number) && !headingsOnly(blocks);
  const { background } = settings;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a right click's menu (the keyboard's menu key too), and a double click
    <div
      ref={slideEl}
      className={`slide theme-${themeOf(background)}${background === "mint" ? " mint" : ""}${current ? " current" : ""}${footed ? " footed" : ""}`}
      data-slide={n}
      style={pageStyle(width, settings.text)}
      onContextMenu={
        onMenu &&
        ((e) => {
          if (keepsRightClick(e)) return;
          e.preventDefault();
          onMenu(e.clientX, e.clientY);
        })
      }
      onPointerDownCapture={(e) => {
        keyRow.current = undefined;
        sizing.current = !!(e.target as Element).closest(".board-cell-grip");
      }}
      onKeyDownCapture={(e) => {
        const card = e.target as Element;
        if (!e.key.startsWith("Arrow") || !card.matches(".board-cell")) return;
        if (!rows.current.has(card)) rows.current.set(card, {});
        keyRow.current = rows.current.get(card);
        sizing.current = false;
      }}
      onBlurCapture={(e) => rows.current.delete(e.target)}
      // a live block's inside is its own: a double click on its edge goes to its words
      onDoubleClick={(e) => {
        const t = e.target as Element;
        if (!t.classList.contains("board-cell-band")) return;
        const id = t.closest<HTMLElement>("[data-card]")?.dataset.card,
          x = shown.find((s) => s.id === id);
        if (x) onOpen(x.block.at);
      }}
    >
      <Board
        cards={cards}
        layout={{
          columns: SLIDE.columns,
          instruments: shown.map(({ id, place }) => ({
            block: id,
            at: [place.col, place.row],
            span: [place.width, place.height],
          })),
        }}
        onLayout={(next) => {
          const to = placesIn(next),
            from = places.map((p) => (p ? [p.col, p.row, p.width, p.height] : []));
          // a block let go where it was is nothing done
          if (JSON.stringify(to) !== JSON.stringify(from))
            onArrange?.(to, { what: sizing.current ? "resize" : "move", run: keyRow.current });
          keyRow.current = undefined;
        }}
        arrange={!!onArrange}
        bare
        tab=""
        onTab={() => {}}
        empty={null}
        page={{ columns: SLIDE.columns, rows: SLIDE.rows, width, height: SLIDE.height }}
        face={(p) => {
          const x = shown.find((s) => s.id === p.block)!;
          return (
            <Block
              kind={x.block.kind}
              at={x.block.at}
              blockKey={x.block.key}
              short={cut.includes(x)}
              place={x.place}
              live={liveBlock(x.block)}
              held={!!onArrange}
              // a card has its place; a cell takes its height, down to the slide's foot at the most, until it is given one
              room={pxTall(x.block.kind === "cell" && !arranged ? SLIDE.rows - x.place.row : x.place.height)}
              page={`${width} ${settings.text}`}
              onHeight={(h) => measured(x.id, h)}
              onOver={(is) => overflows(x.id, is)}
              onOpen={() => onOpen(x.block.at)}
            >
              {draw(x.block.text, `Slide ${n}`)}
            </Block>
          );
        }}
      />
      {footed && (
        <div className="slide-foot">
          <p>
            <span>{settings.footer}</span>
            {settings.number && <span>{n}</span>}
          </p>
        </div>
      )}
      {(gone.length > 0 || cut.length > 0) && (
        <div className="slide-short" role="status">
          <Icon name="warning" />
          <span className="slide-short-text">
            No room:{" "}
            {[
              gone.length && `${count(gone.length, "block")} not shown`,
              cut.length && `${count(cut.length, "block")} cut off`,
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
          {onArrange &&
            gone.slice(0, 3).map(({ block, index }) => {
              const [wantW, wantH] = wantSize(block),
                spot = freeSpot(places, wantW, wantH),
                label = goneLabel(block);
              return (
                <button
                  key={ids.get(block)}
                  type="button"
                  className="slide-place"
                  disabled={!spot}
                  title={spot ? `Place "${label}" on the slide` : "No free space on the slide"}
                  onClick={() => spot && placeBack(index, spot)}
                >
                  <Icon name="add" />
                  <span>{label}</span>
                </button>
              );
            })}
        </div>
      )}
    </div>
  );
}

function Block({
  kind,
  at,
  blockKey,
  short,
  place,
  live,
  held,
  room,
  page,
  onHeight,
  onOver,
  onOpen,
  children,
}: {
  kind: SlideBlock["kind"];
  /** Its place among the note's blocks. */
  at: number;
  /** Distinct key when one note block splits into multiple slide blocks. */
  blockKey?: string;
  /** It doesn't fit its place: marked. */
  short: boolean;
  /** Where it stands on the slide's grid. */
  place: Place;
  /** Its inside answers the pointer (liveBlock). */
  live: boolean;
  /** It can be arranged: one that isn't live is dragged from anywhere on it but its keys and links. */
  held: boolean;
  /** The px of the page it may take. */
  room: number;
  /** The page's width and the size of its text: a change of either, and what a card holds is fitted anew. */
  page: string;
  onHeight: (height: number) => void;
  onOver: (over: boolean) => void;
  onOpen: () => void;
  children: ReactNode;
}) {
  const large = kind === "card" || kind === "cell" ? LARGE : 1;
  const [zoom, setZoom] = useState(large);
  const body = useRef<HTMLDivElement>(null),
    measure = useRef(() => {});
  measure.current = () => {
    const el = body.current!;
    // nothing there yet (its editor comes after it): no height to say. offsetHeight is in the block's own px
    if (!el.offsetHeight) return;
    const height = el.offsetHeight * zoom;
    onHeight(height);
    if (large === 1) return;
    // too tall, or a line of code too long
    const lines = [...el.querySelectorAll<HTMLElement>(".cm-scroller")],
      by = Math.max(height / room, ...lines.map((l) => (l.clientWidth ? l.scrollWidth / l.clientWidth : 0)));
    if (by > 1.01 && zoom > 1) setZoom(Math.max(1, Math.floor((zoom / by) * 50) / 50));
    else onOver(height > room + 1 || tooWide(el));
  };
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => measure.current());
    watch.observe(body.current!);
    return () => watch.disconnect();
  }, []);
  // its room changed (the words above it did) or the page or its text: from the large size again
  useLayoutEffect(() => setZoom(large), [room, page, large]);
  useLayoutEffect(() => measure.current(), [room, zoom]);
  // the editor would take a press on its words for its own, and the block could not be dragged by them
  const grab =
    held && !live
      ? (e: SyntheticEvent) => {
          if (!(e.target as Element).closest(CONTROLS)) e.stopPropagation();
        }
      : undefined;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a double click is a short way to the words; Back is the other
    <div
      // `pb-tile`: a plot on a card, or in a cell's result, has its bar over the drawing, under the pointer, as on a
      // small Board card
      className={`slide-block ${kind}${live ? " live" : ""}${large > 1 ? " pb-tile" : ""}${place.centred ? " centred" : ""}${short ? " short" : ""}`}
      data-at={at}
      data-key={blockKey}
      // where it stands and how large it is drawn: what an export is laid out by (SlidesExport.tsx)
      data-laid={`${place.col} ${place.row} ${place.width} ${place.height} ${zoom}`}
      onPointerDownCapture={grab}
      onMouseDownCapture={grab}
      // a double click in a live block is its own: a word of code, a plot's whole range
      onDoubleClick={
        live
          ? undefined
          : (e) => {
              if (!(e.target as Element).closest(CONTROLS)) onOpen();
            }
      }
    >
      <div ref={body} className="slide-body" style={{ "--zoom": zoom, "--room": `${room}px` } as CSSProperties}>
        {children}
      </div>
    </div>
  );
}
