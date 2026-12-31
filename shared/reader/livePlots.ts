// How much a page takes along for its live plots and figures (server/noteHtml.ts, server/site.ts), and what it says
// under one it leaves a still picture. Bundled for the server alone (render.server.ts), as what it says is.
import { formatBytes } from "@paperboatlab/ui";

/** The most data that goes into a page for one live plot or figure, and for all of them. */
export const PLOT_MAX = 8_000_000,
  PAGE_MAX = 25_000_000;

/** The data of one page's live plots and figures, taken as they are drawn (`ReaderHub.live`, `ReaderHub.figure`): each
 *  once, however often the page shows it. `name`: what the page calls a figure's file, by default its number. */
export function livePlots(name: (file: string, n: number) => string = (_, n) => String(n)) {
  const taken = new Map<string, Uint8Array>(),
    figures = new Map<string, string>(); // a figure's file → its name in the page
  let held = 0;
  /** Takes `size` bytes of the page's allowance, or says why not. */
  const take = (size: number, what: "plot" | "figure") => {
    if (size > PLOT_MAX)
      return `A still picture: a ${what} is live up to ${formatBytes(PLOT_MAX)} of data, and this one has ${formatBytes(size)}.`;
    if (held + size > PAGE_MAX) {
      const all = what === "figure" || figures.size ? "plots and figures" : "plots";
      return `A still picture: this one has ${formatBytes(size)} of data, and the page's live ${all}, ${formatBytes(held)} so far, stop at ${formatBytes(PAGE_MAX)}.`;
    }
    held += size;
    return undefined;
  };
  const live = (path: string, data: Uint8Array | number) => {
    if (taken.has(path)) return undefined;
    const why = take(typeof data === "number" ? data : data.length, "plot");
    if (why === undefined && typeof data !== "number") taken.set(path, data);
    return why;
  };
  const figure = (file: string): { name?: string; why?: string } => {
    const had = figures.get(file);
    if (had !== undefined) return { name: had };
    const why = take(new TextEncoder().encode(file).length, "figure");
    if (why !== undefined) return { why };
    const as = name(file, figures.size);
    figures.set(file, as);
    return { name: as };
  };
  return { live, taken, figure, figures };
}
