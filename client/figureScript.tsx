// figure.js, the script that draws a JulixPlot figure of a note: the kit's viewer with three.js and a React of its own,
// in a file beside the page's script, so that a note with no figure in sight never loads it (figureSlot.ts does).
import { readFigure } from "@paperboatlab/ui/figure";
import { FigureBoundary, FigureView } from "@paperboatlab/ui/figure/view";
import { createRoot } from "react-dom/client";

/** Draws the figure file `figure` in `box`; gives back what takes it out again. */
export function drawFigure(box: HTMLElement, figure: string, label: string) {
  const scene = readFigure(JSON.parse(figure));
  const root = createRoot(box);
  root.render(
    <FigureBoundary>
      <FigureView figureKey={label} scene={scene} label={label} wheel="ctrl" />
    </FigureBoundary>,
  );
  return () => root.unmount();
}
