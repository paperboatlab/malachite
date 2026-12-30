// How much a page takes along for its live plots (server/noteHtml.ts), and what it says under a plot it leaves a still
// picture. Bundled for the server alone (render.server.ts), as what it says is.
import { formatBytes } from "@paperboatlab/ui";

/** The most data that goes into a page for one live plot, and for all of them. */
export const PLOT_MAX = 8_000_000,
  PAGE_MAX = 25_000_000;

/** The data of one page's live plots, taken as they are drawn (`ReaderHub.live`): each file once, however often the
 *  page shows it. */
export function livePlots() {
  const taken = new Map<string, Uint8Array>();
  let held = 0;
  const live = (path: string, data: Uint8Array | number) => {
    if (taken.has(path)) return undefined;
    const size = typeof data === "number" ? data : data.length;
    if (typeof data === "number" || size > PLOT_MAX)
      return `A still picture: a plot is live up to ${formatBytes(PLOT_MAX)} of data, and this one has ${formatBytes(size)}.`;
    if (held + size > PAGE_MAX)
      return `A still picture: this one has ${formatBytes(size)} of data, and the page's live plots, ${formatBytes(held)} so far, stop at ${formatBytes(PAGE_MAX)}.`;
    held += size;
    taken.set(path, data);
    return undefined;
  };
  return { live, taken };
}
