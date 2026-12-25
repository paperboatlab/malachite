// Markdown snapshots and offline block policy for the shared ProseMirror adapter.
import type { Node, NodeType, Slice } from "prosemirror-model";
import type { EditorState, Transaction } from "prosemirror-state";
import { AddMarkStep, AttrStep, RemoveMarkStep, ReplaceAroundStep, ReplaceStep } from "prosemirror-transform";
import { Decoration, DecorationSet } from "prosemirror-view";
import { liveKey, livePlugin as sharedPlugin, type Theirs, type RichTextOptions } from "@paperboatlab/collab/rich-text";
import { diff } from "../../shared/diff.ts";
import { parse, schema, serialize } from "../../shared/noteDocument.ts";
import { mergeStep, towards } from "./mergeDoc.ts";

export {
  liveKey,
  giveUp,
  receive,
  resync,
  whole,
  type LiveMeta,
  type LiveState,
  type Theirs,
  type Unconfirmed,
} from "@paperboatlab/collab/rich-text";

// The file supplies the original Markdown for untouched blocks. A live tree, when present, supplies
// the exact positions, including nodes with no Markdown representation. The orig Map isn't JSON.
function snapshot(theirs: Theirs) {
  const file = parse(theirs.text);
  if (!theirs.doc) return file;
  const doc = schema.nodeFromJSON(theirs.doc);
  return doc.type.create({ ...doc.attrs, orig: file.attrs.orig }, doc.content);
}

/** How many spaces a paragraph opens and ends with. A file holds neither. */
function spaces(n: Node): [number, number] {
  if (n.type !== schema.nodes.paragraph) return [0, 0];
  const text = n.textBetween(0, n.content.size, "", "\ufffc"),
    open = /^[ \t]*/.exec(text)![0].length;
  return [open, open === text.length ? 0 : /[ \t]*$/.exec(text)![0].length];
}

/** A block as a file would say it: without those spaces and its own line endings. */
function said(n: Node) {
  const [open, end] = spaces(n),
    words = open || end ? n.copy(n.content.cut(open, n.content.size - end)) : n;
  return JSON.stringify(words.toJSON(), (k, v) => (k === "gap" || k === "eol" ? undefined : v));
}

/** `old`, at `pos`, takes the spaces and line endings of `next`, the same block, without being replaced. */
function fit(tr: Transaction, pos: number, old: Node, next: Node) {
  if (old.type !== next.type) return;
  const [open, end] = spaces(old),
    [nextOpen, nextEnd] = spaces(next),
    size = old.content.size;
  // the end first: the opening's positions are the same after it
  if (end !== nextEnd) tr.replace(pos + 1 + size - end, pos + 1 + size, next.slice(next.content.size - nextEnd));
  if (open !== nextOpen) tr.replace(pos + 1, pos + 1 + open, next.slice(0, nextOpen));
  const now = tr.doc.nodeAt(pos)!;
  if (now.nodeSize !== next.nodeSize) return;
  const set = (at: number, node: Node, to: Node) => {
    if (!node.sameMarkup(to))
      for (const key of Object.keys(to.attrs))
        if (JSON.stringify(node.attrs[key]) !== JSON.stringify(to.attrs[key]))
          tr.setNodeAttribute(at, key, to.attrs[key]);
  };
  set(pos, now, next);
  next.descendants((to, at) => {
    if (to.isText) return;
    const node = now.nodeAt(at);
    if (node?.type !== to.type || node.nodeSize !== to.nodeSize) return false;
    set(pos + 1 + at, node, to);
  });
}

// A paragraph read back from a file loses the spaces it opens with and gets other line endings,
// and `towards` pairs blocks by those: it could take one for the next, moving what is typed in it,
// and its undo history. So the blocks that say the same are matched first, however many were put
// in or taken out around them.
function align(tr: Transaction, doc: Node) {
  const old: { node: Node; pos: number }[] = [];
  tr.doc.forEach((node, pos) => old.push({ node, pos }));
  const next = doc.content.content,
    hunks = diff(
      old.map((k) => said(k.node)),
      next.map(said),
    );
  let i = old.length,
    j = next.length;
  // the last first: the positions of the ones before stay
  const same = (to: number) => {
    while (i > to) {
      i--;
      j--;
      fit(tr, old[i].pos, old[i].node, next[j]);
    }
  };
  for (const h of hunks.reverse()) {
    same(h.to);
    i = h.from;
    j -= h.with.length;
  }
  same(0);
}

/** The blocks of the note in `tr` become those of `doc`, which differ mostly in what a file can't hold: each block takes
 *  that in place. */
export function bring(tr: Transaction, doc: Node) {
  align(tr, doc);
  towards(tr, tr.doc, doc, 0);
}

function snapshotChange(state: EditorState, theirs: Theirs) {
  const text = serialize(state.doc),
    tr = mergeStep(state, text, theirs.text, false) ?? state.tr,
    doc = snapshot(theirs);
  if (!tr.doc.eq(doc)) {
    // mergeStep has already applied the peer's Markdown changes
    bring(tr, doc);
    for (const key of Object.keys(doc.attrs))
      if (key !== "orig" && tr.doc.attrs[key] !== doc.attrs[key]) tr.setDocAttribute(key, doc.attrs[key]);
  }
  return tr.docChanged ? tr : null;
}

/** The blocks that are closed without a connection: a table, an equation, a cell (a snippet), a diagram or picture
 *  (an embed), a picture in a line, and a block Malachite keeps as written. */
const BLOCKS: NodeType[] = ["code_block", "math_block", "table", "embed", "image", "raw"].map((n) => schema.nodes[n]);

const block = (n: Node) =>
  BLOCKS.includes(n.type) ||
  (n.type === schema.nodes.lit && n.attrs.kind === "wiki" && String(n.attrs.src).startsWith("![["));

const inSlice = (slice: Slice) => {
  let hit = false;
  slice.content.descendants((n) => {
    if (block(n)) hit = true;
    return !hit;
  });
  return hit;
};
/** Whether the node at `pos` is a block or stands in one. */
const inBlock = (doc: Node, pos: number) => {
  const $pos = doc.resolve(pos);
  if ($pos.nodeAfter && block($pos.nodeAfter)) return true;
  for (let d = $pos.depth; d > 0; d--) if (block($pos.node(d))) return true;
  return false;
};

/** Whether `tr` changes a block: one is put in or taken out, or its own words, marks or settings are changed. */
export function touchesBlock(tr: Transaction): boolean {
  for (let i = 0; i < tr.steps.length; i++) {
    const step = tr.steps[i],
      doc = tr.docs[i];
    if (step instanceof AttrStep) {
      if (inBlock(doc, step.pos)) return true;
    } else if (step instanceof AddMarkStep || step instanceof RemoveMarkStep) {
      let hit = false;
      doc.nodesBetween(step.from, step.to, (n) => {
        if (block(n)) hit = true;
        return !hit;
      });
      if (hit) return true;
    } else if (step instanceof ReplaceStep || step instanceof ReplaceAroundStep) {
      if (inSlice(step.slice)) return true;
      // what the step takes out: the nodes in its range, but for the part a ReplaceAroundStep keeps (its gap)
      const gapFrom = step instanceof ReplaceAroundStep ? step.gapFrom : -1,
        gapTo = step instanceof ReplaceAroundStep ? step.gapTo : -1;
      let hit = false;
      doc.nodesBetween(step.from, step.to, (n, pos) => {
        if (block(n) && !(pos >= gapFrom && pos + n.nodeSize <= gapTo)) hit = true;
        return !hit;
      });
      if (hit) return true;
    }
  }
  return false;
}

/** While blocks are closed each one is marked, and its view is told (`isClosed`). */
function closedBlocks(state: EditorState) {
  const live = liveKey.getState(state);
  if (!live?.closed) return DecorationSet.empty;
  const out: Decoration[] = [];
  state.doc.descendants((n, pos) => {
    if (!block(n)) return true;
    out.push(Decoration.node(pos, pos + n.nodeSize, { class: "pm-closed", inert: "" }, { closed: true }));
    return false;
  });
  return DecorationSet.create(state.doc, out);
}
/** Whether a block's decorations say it is closed (the window has no connection). */
export const isClosed = (decorations: readonly Decoration[]) =>
  decorations.some((d) => (d.spec as { closed?: boolean }).closed);

export const noteCodec: RichTextOptions = {
  serialize,
  snapshot,
  changes: snapshotChange,
  offline: (tr) => !touchesBlock(tr),
  decorations: closedBlocks,
  restoreEmptyParagraph: true,
};
export const livePlugin = () => sharedPlugin(noteCodec);
