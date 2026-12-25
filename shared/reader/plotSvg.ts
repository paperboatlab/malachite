// A CSV's plot for a page made without a browser (Malachite reader): its numeric columns against its first as one SVG,
// as the page's CsvPlot draws them with the kit's Plot2D, and over it the lines' names, as the page's text: the browser
// knows how wide they are, and sets them in as many rows as they need (app.css, `.rd-plot-legend`). The plot is drawn
// twice (plotNarrow.ts). Pure, no DOM. Drawn in currentColor, each line in the colour it has there.
// shortcut: lines only, no legend past the names; a results file is drawn by the kit's `resultsSvg` (resultsStill.ts).

import { NARROW, namesHtml, thinPath, twice } from "./plotNarrow.ts";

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
const n = (v: number) => String(Math.round(v * 100) / 100);

/** About five round steps across [lo, hi]. */
export function ticks(lo: number, hi: number, want = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / want,
    mag = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}
const label = (v: number) => String(Number(v.toPrecision(6)));
/** Line `i`'s colour: the kit's seriesColor, by its token, so it follows the page's theme. */
const colour = (i: number) => `var(--series-${(i % 6) + 1}, currentColor)`;

type Plot = NonNullable<ReturnType<typeof plotOf>>;

/** The plot of `text`'s numeric columns, its lines' names (of two or more) and its two `<svg>`, or "" when it has none. */
export function csvPlotHtml(text: string, o: { label?: string } = {}): string {
  const p = plotOf(text);
  if (!p) return "";
  const said = esc(o.label ?? `${p.series.map((s) => s.label).join(", ")} against ${p.xlabel}`);
  const names =
    p.series.length > 1 ? namesHtml(p.series.map((s, i) => ({ colour: colour(i), label: esc(s.label) }))) : "";
  return names + twice(drawing(p, "rd-plot", 640, said), drawing(p, "rd-plot-small", NARROW, said));
}

/** One `<svg>` of the plot, `W` wide; the narrow one's lines thinned for it. */
function drawing(p: Plot, cls: string, W: number, said: string): string {
  const H = 280,
    L = 52,
    T = 12,
    B = 34;
  const ys = p.series.flatMap((s) => s.y);
  let [x0, x1] = [Math.min(...p.x), Math.max(...p.x)],
    [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  if (x0 === x1) [x0, x1] = [x0 - 1, x1 + 1];
  if (y0 === y1) [y0, y1] = [y0 - 1, y1 + 1];
  // the last number of the horizontal axis is centred under its tick, at or near the right edge: room for half of it
  const xTicks = ticks(x0, x1),
    R = Math.max(12, Math.ceil(label(xTicks[xTicks.length - 1]).length * 3.5));
  const xAt = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R),
    yAt = (v: number) => H - B - ((v - y0) / (y1 - y0)) * (H - T - B);
  const out: string[] = [];
  out.push(
    `<rect class="rd-plot-frame" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="none" stroke="currentColor" stroke-opacity="0.3"/>`,
  );
  for (const v of xTicks)
    out.push(
      `<g class="rd-plot-tick"><path d="M${n(xAt(v))} ${H - B}v4" stroke="currentColor" stroke-opacity="0.5"/><text x="${n(xAt(v))}" y="${H - B + 15}" text-anchor="middle" font-size="10" fill="currentColor">${label(v)}</text></g>`,
    );
  for (const v of ticks(y0, y1))
    out.push(
      `<g class="rd-plot-tick"><path d="M${L - 4} ${n(yAt(v))}h4" stroke="currentColor" stroke-opacity="0.5"/><text x="${L - 7}" y="${n(yAt(v))}" text-anchor="end" dominant-baseline="middle" font-size="10" fill="currentColor">${label(v)}</text></g>`,
    );
  out.push(
    `<text class="rd-plot-xlabel" x="${n(L + (W - L - R) / 2)}" y="${H - 4}" text-anchor="middle" font-size="11" fill="currentColor">${esc(p.xlabel)}</text>`,
  );
  p.series.forEach((s, i) => {
    const d = s.y.map((y, j) => `${j ? "L" : "M"}${n(xAt(p.x[j]))} ${n(yAt(y))}`).join("");
    out.push(
      `<path class="rd-plot-line" d="${W === NARROW ? thinPath(d) : d}" fill="none" stroke="${colour(i)}" stroke-width="1.5"/>`,
    );
  });
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${said}">${out.join("")}</svg>`;
}
