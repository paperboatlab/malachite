// What draws a live plot in a page that is no app (notePlot.ts in an exported note, plot.js in an exported site): the
// kit's plot as the app draws it, over the still picture, in the place kept for it (exported.css). The still picture
// stays for paper.
import { memoryBytes, readResults } from "@paperboatlab/ui/pbr/node";
import { ResultsPlot } from "@paperboatlab/ui/plot";
import { viewNamed } from "@paperboatlab/ui/results";
import { createRoot } from "react-dom/client";
import { RESULTS_BOX } from "../shared/plotBox.ts";
import { CsvPlot } from "./CsvPlot.tsx";

/** `bare`: on a slide, where a plot has no line round it (EmbedCards.tsx). */
async function plot(path: string, data: Uint8Array, view: string | undefined, bare: boolean) {
  if (!/\.pbr$/i.test(path)) return <CsvPlot text={new TextDecoder().decode(data)} wheel="ctrl" bare={bare} />;
  const file = await readResults(memoryBytes(data));
  return (
    <div className={RESULTS_BOX}>
      <ResultsPlot results={[file]} view={view ? viewNamed(file.views, view) : undefined} wheel="ctrl" />
    </div>
  );
}

/** Draws the plot of `path`, from its `data`, in `slot`; gives back what takes it out again. */
export async function drawPlot(slot: HTMLElement, path: string, data: Uint8Array) {
  const drawn = await plot(path, data, slot.dataset.view, !!slot.closest(".slide"));
  const box = document.createElement("div");
  box.className = "plot-live";
  slot.querySelector(".plot-place")!.append(box);
  slot.classList.add("is-live"); // before the plot measures its place
  const root = createRoot(box);
  root.render(drawn);
  return () => {
    root.unmount();
    box.remove();
    slot.classList.remove("is-live");
  };
}
