// A CSV's plot: in a note and in the file's own tab (EmbedCards.tsx, FileView.tsx), and in a note exported as HTML
// (notePlot.tsx), which takes nothing else of the app.
import { Plot2D, type PlotSeries } from "@paperboatlab/ui/plot";
import { useMemo } from "react";
import { csvBox } from "../shared/plotBox.ts";

/** A CSV's numeric columns against its first, or null when it has none to plot. */
export function plotOf(text: string): { series: PlotSeries[]; xlabel: string } | null {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 3) return null;
  const head = lines[0].split(",").map((h) => h.trim());
  const rows = lines.slice(1).map((l) => l.split(",").map(Number));
  const x = rows.map((r) => r[0]);
  if (!x.every(Number.isFinite)) return null;
  const series: PlotSeries[] = head
    .slice(1)
    .map((label, i) => ({ label, x, y: rows.map((r) => r[i + 1]) }))
    .filter((s) => s.y.every(Number.isFinite));
  return series.length ? { series, xlabel: head[0] } : null;
}

/** A CSV's numeric columns against its first: what a run left behind, at a glance. In a note, which scrolls, `wheel` is
 * "ctrl": the plot zooms with Ctrl and the wheel. `bare`: no line round it. */
export function CsvPlot({ text, wheel, bare }: { text: string; wheel?: "ctrl"; bare?: boolean }) {
  const plot = useMemo(() => plotOf(text), [text]);
  if (!plot) return null;
  return (
    <div className={csvBox(plot.series.length)}>
      <Plot2D
        wheel={wheel}
        series={plot.series}
        // a column name is plain text: sleep_h is not a subscript (malachite#111)
        axes={{
          interpreter: "none",
          xlabel: { text: plot.xlabel },
          legend: { show: plot.series.length > 1 },
          box: !bare,
          // box alone draws the top and right edges; the still picture has all four
          leftspine: true,
          bottomspine: true,
        }}
      />
    </div>
  );
}
