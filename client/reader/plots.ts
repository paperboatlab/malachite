// The live plots of a page of an exported site: its HTML holds a still picture for each (shared/reader/embeds.ts), which
// plot.js draws over, the data of each a file of the export (reader/plots/, server/site.ts).
import { type RefObject, useLayoutEffect } from "react";
import { plotSlot } from "../plotSlot.ts";

/** Draws the plots of the page `ref` holds, each time its HTML (`html`) changes. `script`: plot.js's address; `root`:
 *  the export's folder, none where plots stay pictures. */
export function usePlots(ref: RefObject<HTMLElement | null>, html: string, script: string, root?: string) {
  // before the page is painted: the places of its plots take the live plot's height at once (exported.css)
  useLayoutEffect(() => {
    if (!root) return;
    ref.current?.classList.add("plots-live");
    const read = new Map<string, Promise<Uint8Array>>();
    const bytes = (path: string) => {
      let b = read.get(path);
      if (!b) {
        const url = new URL(`reader/plots/${path.split("/").map(encodeURIComponent).join("/")}`, root);
        b = fetch(url).then(async (r) => {
          if (!r.ok) throw new Error(`${url.pathname}: ${r.status}`);
          return new Uint8Array(await r.arrayBuffer());
        });
        read.set(path, b);
      }
      return b;
    };
    const slots = [...(ref.current?.querySelectorAll<HTMLElement>("[data-plot]") ?? [])].map((slot) =>
      plotSlot(slot, async () => {
        const path = slot.dataset.plot!;
        const [{ drawPlot }, data] = await Promise.all([
          import(script) as Promise<typeof import("../plotScript.tsx")>,
          bytes(path),
        ]);
        return drawPlot(slot, path, data);
      }),
    );
    return () => slots.forEach((s) => s.remove());
  }, [ref, html, script, root]);
}
