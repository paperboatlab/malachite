// A CSV's plot for a page made without a browser (Malachite reader): its numeric columns against its first, as the
// page's CsvPlot draws them, drawn by the kit's `figureSvg` like a results file's, and over it the lines' names, as the
// page's text: the browser knows how wide they are, and sets them in as many rows as they need (app.css,
// `.rd-plot-legend`). The plot is drawn twice (plotNarrow.ts). Pure, no DOM.
// shortcut: lines only, no legend past the names.

import { figureSvg, padded, type SvgFigure } from "@paperboatlab/ui/results";
import { idOf, INKS, marked, NARROW, namesHtml, thinDrawing, twice } from "./plotNarrow.ts";

/** A CSV's numeric columns against its first, or null when it has none to plot (as the page's `plotOf`). */
export function plotOf(text: string): { x: number[]; xlabel: string; series: { label: string; y: number[] }[] } | null {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 3) return null;
  const head = lines[0].split(",").map((h) => h.trim());
  const rows = lines.slice(1).map((l) => l.split(",").map(Number));
  const x = rows.map((r) => r[0]);
  if (!x.every(Number.isFinite)) return null;
  const series = head
    .slice(1)
    .map((label, i) => ({ label, y: rows.map((r) => r[i + 1]) }))
    .filter((s) => s.y.every(Number.isFinite));
  return series.length ? { x, xlabel: head[0], series } : null;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** Line `i`'s colour: the kit's seriesColor, by its token, so it follows the page's theme. */
const colour = (i: number) => INKS.series[i % INKS.series.length]!;

type Plot = NonNullable<ReturnType<typeof plotOf>>;

/** The least and greatest of `values`, one by one: a long file has more than a call takes as arguments. */
const extent = (values: number[]): [number, number] =>
  values.reduce(([lo, hi], v) => [Math.min(lo, v), Math.max(hi, v)], [Infinity, -Infinity]);

/** The kit's figure of a CSV's plot: its lines against the first column, on one axis. */
function figureOf({ x, xlabel, series }: Plot): SvgFigure {
  const [x0, x1] = extent(x);
  return {
    x: { label: xlabel, range: x0 === x1 ? [x0 - 1, x1 + 1] : [x0, x1] },
    axes: [{ unit: "", side: "left", lane: 0, range: padded(extent(series.flatMap((s) => s.y))) }],
    series: series.map((s, slot) => ({ x, y: s.y, axis: 0, slot, dash: [] })),
    legend: [],
  };
}

/** The plot of `text`'s numeric columns, its lines' names (of two or more) and its two `<svg>`, or "" when it has none. */
export function csvPlotHtml(text: string, o: { label?: string } = {}): string {
  const p = plotOf(text);
  if (!p) return "";
  const said = o.label ?? `${p.series.map((s) => s.label).join(", ")} against ${p.xlabel}`;
  const names =
    p.series.length > 1 ? namesHtml(p.series.map((s, i) => ({ colour: colour(i), label: esc(s.label) }))) : "";
  const figure = figureOf(p),
    id = idOf(said);
  const drawing = (width: number) => figureSvg(figure, { width, height: 280, inks: INKS });
  return (
    names +
    twice(
      marked(drawing(640), "rd-plot", id, esc(said)),
      thinDrawing(marked(drawing(NARROW), "rd-plot-small", `${id}-small`, esc(said))),
    )
  );
}
