// The block kinds the '/' menu offers: each part of the editor registers its own (rules.ts the line
// kinds, the equation, the table, …), so adding or removing one is that part alone, never an edit to a list here.
import type { IconName } from "@paperboatlab/ui";
import type { EditorView } from "prosemirror-view";

export type BlockKind = {
  id: string;
  label: string;
  /** The menu's group: Basic, Math & code, Insert, Embed, Inline. */
  group: string;
  /** A short mono glyph (H1, ∑) or a kit icon. */
  glyph?: string;
  icon?: IconName;
  /** The Markdown shortcut that makes the same (shown in the key column). */
  shortcut?: string;
  /** Other words it is found by ("latex" for Equation): up to 8, each up to 24 letters. */
  alias?: readonly string[];
  /** Whether a block in the note is of this kind (its handle shows this kind's glyph; a Basic one is a Turn into). */
  is?: (node: import("prosemirror-model").Node) => boolean;
  /** Makes the block where the caret is (the '/' already removed). */
  insert: (view: EditorView) => void;
};

/** A block view's `ignoreMutation`, for a view drawn around its text's own element (`contentDOM`): what changes
 *  outside that element (its field, its card, its output) is the view's business. Unless the element itself has gone:
 *  Chrome takes an emptied <code> out of its <pre>, ProseMirror then draws the block again, and what is typed next
 *  would else be shown beside it and never be in the note. */
export const outsideText = (
  view: { dom: HTMLElement; contentDOM: HTMLElement },
  m: { target: globalThis.Node; type: string },
) => m.type !== "selection" && !view.contentDOM.contains(m.target) && view.dom.contains(view.contentDOM);

const kinds: BlockKind[] = [];
export const registerBlock = (...k: BlockKind[]) => {
  for (const x of k) if (!kinds.some((y) => y.id === x.id)) kinds.push(x);
};
export const blockKinds = (): readonly BlockKind[] => kinds;
