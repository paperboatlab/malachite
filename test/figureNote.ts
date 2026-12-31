// A note with JulixPlot figures, saved as runs leave them (test/data/figures/), for the tests of figure.test.ts and
// figureExport.test.ts.
import "./ownFolders.ts";
import fs from "node:fs";
import path from "node:path";
import { cellHash } from "../server/note.ts";

export const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]; // WebGL with no graphics card
export const figure = (name: string) => fs.readFileSync(new URL(`data/figures/${name}.json`, import.meta.url), "utf8");
/** A stand-in for the run's picture: the figure's size, 400 by 300. */
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#eee"/></svg>`;

/** A note of one cell for each of `figures`, each with its saved run, some text between them. */
export function noteOf(hub: string, figures: string[]) {
  const out = path.join(hub, ".paperboat/out/n_fig");
  fs.mkdirSync(out, { recursive: true });
  const cells = figures.map((name, i) => {
    const code = `fig${i}()`,
      hash = cellHash("julia", code);
    const data = { "text/plain": name, "image/svg+xml": SVG, "application/vnd.paperboat.figure+json": figure(name) };
    fs.writeFileSync(
      path.join(out, `${hash}.json`),
      JSON.stringify({ note: "n_fig", hash, lang: "julia", state: "done", outputs: [{ type: "display", data }] }),
    );
    return `\`\`\`julia\n${code}\n\`\`\`\n\n${"Some words.\n\n".repeat(12)}`;
  });
  fs.writeFileSync(path.join(hub, "fig.md"), `---\nid: n_fig\ntitle: Figures\n---\n# Figures\n\n${cells.join("")}`);
}
