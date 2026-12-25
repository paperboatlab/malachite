// A link to a note says where it leads (`data-tip`, shared/reader/render.ts): in the kit's tooltip, as the bar's keys
// do, on a resting pointer or the keyboard's focus. <malachite-reader> draws in a shadow root, where that tooltip (it
// goes on the page's body) has no style: there it is the browser's own.
import { tipsRef } from "@paperboatlab/ui";

/** Over `box`, whatever it comes to hold; returns what takes it away. */
export function linkTips(box: HTMLElement): (() => void) | undefined {
  if (!(box.getRootNode() instanceof ShadowRoot)) return tipsRef(box);
  const name = (e: Event) => {
    const a = (e.target as Element).closest<HTMLElement>("[data-tip]");
    if (a) a.title = a.dataset.tip ?? "";
  };
  box.addEventListener("pointerover", name);
  return () => box.removeEventListener("pointerover", name);
}
