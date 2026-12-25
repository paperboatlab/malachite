// Another window's or program's changes (malachite#523) put into the note being typed in. What differs between the
// text as typed (`mine`) and the merged one, both as read, is put in (shared/noteMerge.ts), so the caret stays where
// it is and Ctrl Z still takes back what was typed here.
import { closeHistory } from "prosemirror-history";
import type { EditorState, Transaction } from "prosemirror-state";
import { parse } from "../../shared/noteDocument.ts";
import { take } from "../../shared/noteMerge.ts";
export { towards } from "../../shared/noteMerge.ts";

/** The step that brings `merged`'s changes from `mine` into `state`, marked `reload` so it isn't saved back as typing
 *  and, unless `step`, left out of the history (Ctrl Z takes back only what was typed here). */
export function mergeStep(state: EditorState, mine: string, merged: string, step: boolean): Transaction | null {
  const tr = state.tr;
  take(tr, parse(mine), parse(merged));
  if (!tr.docChanged) return null;
  // a step is one of its own, apart from the typing before it
  return (step ? closeHistory(tr) : tr.setMeta("addToHistory", false)).setMeta("reload", true);
}

/** Whether two texts are one note as read: what only its file's layout has, as a line's closing space, isn't in it. */
export const sameNote = (a: string, b: string) => parse(a).content.eq(parse(b).content);
