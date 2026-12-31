// A CSV's plot: in a note and in the file's own tab (EmbedCards.tsx, FileView.tsx), and in a note exported as HTML
// (notePlot.tsx), which takes nothing else of the app.
import { Plot2D } from "@paperboatlab/ui/plot";
import { useMemo } from "react";
import { csvBox } from "../shared/plotBox.ts";
import { plotOf } from "../shared/reader/csv.ts";

/** A CSV's numeric columns against its first: what a run left behind, at a glance. In a note, which scrolls, `wheel` is
 * "ctrl": the plot zooms with Ctrl and the wheel. `bare`: no line round it. */
export function CsvPlot({ text, wheel, bare }: { text: string; wheel?: "ctrl"; bare?: boolean }) {
  const plot = useMemo(() => plotOf(text), [text]);
  const series = useMemo(() => plot?.series.map((s) => ({ ...s, x: plot.x })), [plot]);
  if (!plot || !series) return null;
  return (
    <div className={csvBox(plot.series.length)}>
      <Plot2D
        wheel={wheel}
        series={series}
        // a column name is plain text: sleep_h is not a subscript (malachite#111)
        axes={{
          interpreter: "none",
          xlabel: { text: plot.xlabel },
          legend: { show: series.length > 1 },
          box: !bare,
          // box alone draws the top and right edges; the still picture has all four
          leftspine: true,
          bottomspine: true,
        }}
      />
    </div>
  );
}
