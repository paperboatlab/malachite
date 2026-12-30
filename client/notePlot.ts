// note-plot.js, the script of a note exported as one HTML file that plots a CSV or a results file (server/noteHtml.ts):
// plotScript.tsx's drawing, each plot's data inside the page.
import { drawPlot } from "./plotScript.tsx";
import { plotSlot } from "./plotSlot.ts";

const data = new Map(
  [...document.querySelectorAll<HTMLElement>("script[data-plot-data]")].map((s) => [s.dataset.plotData, s.textContent]),
);
for (const slot of document.querySelectorAll<HTMLElement>("[data-plot]")) {
  const path = slot.dataset.plot!;
  plotSlot(slot, () =>
    drawPlot(
      slot,
      path,
      Uint8Array.from(atob(data.get(path)!), (c) => c.charCodeAt(0)),
    ),
  );
}
