// A results file's still form (`![[runs/x.pbr]]` in the reader, a site export, a note exported as HTML): its first saved
// view, or the one its link names, drawn as an SVG by the kit with no page and no service (twice: plotNarrow.ts), and
// what stands beside its name (embeds.ts). Reading a file takes time, and a note is drawn in one go: `renderResults`
// draws the note once to learn which files it shows, reads them, then draws it with them. Bundled for the server alone
// (render.server.ts).
import { figureSvg, PbrError, type PbrBytes, readResults, resultsFigure, rewritePbr } from "@paperboatlab/ui/pbr/node";
import { resultsFacts, type ResultsFacts, viewNamed } from "@paperboatlab/ui/results";
import { esc, type StillResults } from "./embeds.ts";
import { idOf, INKS, marked, namesHtml, NARROW, narrowSize, twice, WIDE } from "./plotNarrow.ts";
import { type ReaderHub, renderNote } from "./render.ts";

/** The hub's files as the still form reads them. Null: not there, or not to be read. */
export type ResultsFiles = {
  /** A results file, read at any offset: a large one is never held whole. `version`: another one for other bytes, and for
   *  another file. */
  open: (path: string) => (PbrBytes & { version: string; close: () => void }) | null;
  /** What the file a run was made of hashes to now (`sha256:…`); undefined for one too large to read for a word. */
  hash: (path: string) => string | null | undefined;
};

/** The most text a picture is drawn from: a longer run is for the app, or for the note's own plot. */
export const STILL_MAX = 32 << 20;
class TooLong extends Error {}

/** What was drawn last, by file, version and view: a page is asked for more often than a run is made. */
const kept = new Map<string, StillResults>();
const KEPT = 64;

/** `stale` or `missing` when the file a run was made of is not what it was. */
function sourceNow(files: ResultsFiles, { source, sha256 }: ResultsFacts): string | undefined {
  if (!source) return undefined;
  const now = files.hash(source);
  if (now === undefined || now === sha256) return undefined;
  return now ? "stale" : "missing";
}

async function still(
  files: ResultsFiles,
  path: string,
  part: string,
  most: number,
  card: number | undefined,
): Promise<StillResults> {
  const at = files.open(path);
  if (!at) return { why: "it can't be read" };
  try {
    const key = JSON.stringify([at.version, path, part, most, card]);
    const drawn = kept.get(key) ?? (await draw(at, path, part, most, card));
    kept.delete(key);
    kept.set(key, drawn);
    if (kept.size > KEPT) kept.delete(kept.keys().next().value!);
    return drawn.facts ? { ...drawn, source: sourceNow(files, drawn.facts) } : drawn;
  } finally {
    at.close();
  }
}

/** The file as it is, whatever became of its source. */
async function draw(
  at: PbrBytes,
  path: string,
  part: string,
  most: number,
  card: number | undefined,
): Promise<StillResults> {
  let known: StillResults = {};
  try {
    const r = await readResults(at);
    known = { facts: resultsFacts(r.manifest), stopped: r.stopped };
    if (r.opens !== "kind") return { ...known, why: "a newer Paperboat made it, or it isn't a results file" };
    const view = part ? viewNamed(r.views, part) : undefined;
    if (part && !view) return { ...known, views: r.views.map((v, i) => String(v.name ?? `view ${i + 1}`)) };
    // every table it draws is read through here, and what a table says of its own length is not relied on
    let left = most;
    const open = r.pbr.open.bind(r.pbr);
    r.pbr.open = async (name) =>
      (await open(name)).pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, to) {
            left -= chunk.length;
            if (left < 0) to.error(new TooLong("its data is too long for a still picture"));
            else to.enqueue(chunk);
          },
        }),
      );
    const name = part ? `${path}#${part}` : path,
      id = idOf(name),
      label = esc(name);
    // the kit's picture at a size, its title and names left to the page's text; `px` thins a long run for it
    const drawing = async (size: ReturnType<typeof narrowSize>, px?: number) => {
      left = most; // the tables are read again
      const fig = await resultsFigure(r, { view, title: false, layout: size.layout, px });
      return { fig, svg: figureSvg({ ...fig, legend: [] }, { ...size, inks: INKS }) };
    };
    // on a slide, as the window's plot is there (ResultsPlot, in the 340 of `.pb-results-figure` under its names):
    // open axes, the lines across alone, and no title
    const onSlide = async (width: number) => {
      left = most;
      const fig = await resultsFigure(r, { view, title: false, px: width });
      const look = { ...fig, legend: [], frame: false, grid: fig.grid === false ? false : ("y" as const) };
      return { fig, svg: figureSvg(look, { width, height: 306, inks: INKS }) };
    };
    const wide = card ? await onSlide(Math.round(card)) : await drawing(WIDE),
      narrow = card ? undefined : await drawing(narrowSize(wide.fig.axes.length), NARROW);
    const names = wide.fig.legend.map((l) => ({
      colour: INKS.series[l.slot % INKS.series.length],
      attrs: l.dash.length ? ` stroke-dasharray="${l.dash.join(" ")}"` : "",
      // on a slide the unit stands apart and muted, as the window's plot writes it
      label: !l.unit
        ? esc(l.label)
        : card
          ? `${esc(l.label)}<span>${esc(l.unit)}</span>`
          : esc(`${l.label} · ${l.unit}`),
    }));
    const title = r.manifest.title,
      drawn = marked(wide.svg, "rd-plot", id, `Plot of ${label}`),
      lines = names.length ? namesHtml(names) : "";
    return {
      ...known,
      // none over a slide's plot, as the window has none there
      title: !card && typeof title === "string" && title ? `<div class="rd-plot-title">${esc(title)}</div>` : undefined,
      svg: narrow
        ? twice(drawn, marked(narrow.svg, "rd-plot-small", `${id}-small`, `Plot of ${label}`)) + lines
        : lines + drawn,
    };
  } catch (e) {
    const none = e instanceof PbrError && (e.reason === "zip" || e.reason === "not-container");
    return {
      ...known,
      why: none ? "it isn't a results file, or it is damaged" : (e as Error).message.replace(/\.$/, ""),
    };
  }
}

/** What a live plot of a results file is drawn from: the file again with its tables and events alone, so no log,
 *  source or parameters go out with the page. Its size instead when the tables are more than a still picture is drawn
 *  from: nothing of them is read then. */
async function liveData(files: ResultsFiles, path: string): Promise<Uint8Array | number | undefined> {
  const at = files.open(path);
  if (!at) return undefined;
  try {
    const r = await readResults(at);
    const events = r.pbr.parts.find((p) => p.role === "events") ?? r.pbr.part("events.csv");
    const kept = new Set([...r.tables.map((t) => t.part), events?.path]);
    const size = r.pbr.parts.reduce((n, p) => (kept.has(p.path) ? n + p.size : n), 0);
    if (size > STILL_MAX) return size;
    const cut = await rewritePbr(r.pbr, {
      // no copy of a source goes along, so none is named
      manifest: (m) =>
        void (Array.isArray(m.source) && m.source.forEach((s) => delete (s as { copied?: string }).copied)),
      parts: Object.fromEntries(r.pbr.parts.filter((p) => !kept.has(p.path)).map((p) => [p.path, null])),
    });
    return new Uint8Array(await new Response(cut.zip()).arrayBuffer());
  } catch {
    return undefined; // the still picture stands, as drawn
  } finally {
    at.close();
  }
}

/** A note's body as HTML (`renderNote`), its results files drawn, each from `most` bytes of text at most. */
export async function renderResults(
  hub: ReaderHub,
  here: string,
  body: string,
  files: ResultsFiles,
  most = STILL_MAX,
): Promise<string> {
  const asked = new Map<string, [path: string, part: string]>();
  const key = (path: string, part: string) => `${path}#${part}`;
  const html = renderNote(
    {
      ...hub,
      live: undefined, // the page that is kept takes the data, so each plot is counted in its own place
      results: (path, part) => {
        asked.set(key(path, part), [path, part]);
        return undefined;
      },
    },
    here,
    body,
  );
  if (!asked.size && !hub.live) return html;
  const drawn = new Map<string, StillResults>();
  // one after the other: a page of many large files holds one at a time
  for (const [k, [path, part]] of asked) {
    const one = await still(files, path, part, most, hub.card);
    drawn.set(k, hub.live && one.svg ? { ...one, data: await liveData(files, path) } : one);
  }
  // told already of the links to nothing and of the help ids; that a file has no view of a name is known only now
  const { miss, help: _help, ...rest } = hub;
  return renderNote(
    {
      ...rest,
      miss: (m) => void (m.kind === "part" && miss?.(m)),
      results: (path, part) => drawn.get(key(path, part)),
    },
    here,
    body,
  );
}
