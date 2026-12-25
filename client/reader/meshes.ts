// The 3D files of a page the reader shows: its HTML holds a place for each (shared/reader/embeds.ts), which meshSlot.ts
// draws.
import { type RefObject, useEffect } from "react";
import { meshLinks, type MeshUrl, meshSlot } from "../meshSlot.ts";

/** Draws the 3D files of the page `ref` holds, each time its HTML (`html`) changes. `script`: mesh.js's address; `url`:
 *  where a file is, the addresses in the HTML unless given. */
export function useMeshes(ref: RefObject<HTMLElement | null>, html: string, script: string, url?: MeshUrl) {
  useEffect(() => {
    const slots = [...(ref.current?.querySelectorAll<HTMLElement>("[data-mesh]") ?? [])].map((slot) =>
      meshSlot(slot, slot.dataset.mesh!, url ?? meshLinks(slot), script, Number(slot.dataset.size)),
    );
    return () => slots.forEach((s) => s.remove());
  }, [ref, html, script, url]);
}
