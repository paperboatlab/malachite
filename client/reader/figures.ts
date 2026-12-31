// The JulixPlot figures of a page of an exported site: its HTML holds each one's picture (shared/reader/embeds.ts),
// which figure.js draws the figure over, its file a file of the export (reader/figures/, server/site.ts).
import { type RefObject, useEffect } from "react";
import { figureOf, figureSlot } from "../figureSlot.ts";

/** Draws the figures of the page `ref` holds, each time its HTML (`html`) changes. `script`: figure.js's address;
 *  `root`: the export's folder, none where figures stay pictures. */
export function useFigures(ref: RefObject<HTMLElement | null>, html: string, script: string, root?: string) {
  useEffect(() => {
    if (!root) return;
    const slots = [...(ref.current?.querySelectorAll<HTMLElement>("[data-figure]") ?? [])].map((slot) =>
      figureSlot(slot, async () => {
        const url = new URL(`reader/figures/${encodeURIComponent(slot.dataset.figure!)}.json`, root);
        const [draw, file] = await Promise.all([
          import(script) as Promise<typeof import("../figureScript.tsx")>,
          fetch(url).then((r) => {
            if (!r.ok) throw new Error(`${url.pathname}: ${r.status}`);
            return r.text();
          }),
        ]);
        return figureOf(draw, file, slot.querySelector("img")!.alt);
      }),
    );
    return () => slots.forEach((remove) => remove());
  }, [ref, html, script, root]);
}
