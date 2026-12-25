import type { RichTextPresenceOptions } from "@paperboatlab/collab/rich-text/presence";
import { personColor, textPointers } from "@paperboatlab/ui";
import { algorithmBoxes } from "./algorithmBlock.ts";
import { othersIn } from "./algorithmCard.tsx";

export const notePresence: RichTextPresenceOptions = {
  color: personColor,
  textPointers: (layer, content) =>
    textPointers(layer, content, { viewport: content.closest(".edit.blocks") ?? layer }),
  pointTarget(target) {
    const card = target.closest(".pm-embed, .pm-inline-embed, .pm-code-head, .pm-code-out, .pm-algo-paper, .pm-ac");
    return card?.closest(".pm-code") ?? card;
  },
  writes: (field) => field.matches(".pm-ac-f"),
  drawn: algorithmBoxes,
  others: (view, selections) => othersIn.set(view, selections),
};
