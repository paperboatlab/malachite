// The gap cursor (prosemirror-gapcursor): a caret in a place with no line to click, after a note's final table,
// equation, embed, diagram or snippet, or between two of them. A click there (or anywhere under the note's last block)
// and the arrows past a block's edge put it there; a key typed there makes the line holding it (BlockEditor's
// handleTextInput, '/' its menu), Enter an empty one (baseKeymap's createParagraphNear), and Backspace on that line,
// still empty, brings the gap cursor back. It is a place, not text: nothing is in the note (or the file) until a key
// makes the line, and a line left empty is the editor's empty paragraph, which is never written. Read-only: none.
import { GapCursor, gapCursor } from "prosemirror-gapcursor";
import { keymap } from "prosemirror-keymap";
import {
  NodeSelection,
  Plugin,
  PluginKey,
  Selection,
  TextSelection,
  type Command,
  type EditorState,
  type Transaction,
} from "prosemirror-state";
import type { Node, ResolvedPos } from "prosemirror-model";
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view";
import { schema } from "../../shared/noteDocument.ts";
import { unformatted } from "./rules.ts";

export { GapCursor };
/** Whether the gap cursor can be at `$pos` (the package's own test; marked internal in its types). */
export const gapValid = ($pos: ResolvedPos): boolean =>
  (GapCursor as unknown as { valid($p: ResolvedPos): boolean }).valid($pos);

/** The note's end: the gap cursor after a final block that has no line, else the end of its last line. */
export const endSelection = (state: EditorState): Selection => {
  const $end = state.doc.resolve(state.doc.content.size);
  return gapValid($end) ? new GapCursor($end) : Selection.atEnd(state.doc);
};
/** The note's start: the gap cursor before a first block that has no line, else the start of its first line. */
export const startSelection = (state: EditorState): Selection => {
  const $start = state.doc.resolve(0);
  return gapValid($start) ? new GapCursor($start) : Selection.atStart(state.doc);
};
/** Out of a block whose text shows only while the caret is in it (an equation, an algorithm), at `from`: the caret on the
 *  line after it (or before it), else the gap cursor there (no line before a table, a snippet, an embed, or at the note's
 *  end); else a new empty line, which writes nothing unless typed in. */
export function leaveBlock(state: EditorState, from: number, node: Node, dir: 1 | -1): Transaction {
  const tr = state.tr;
  let pos = dir > 0 ? from + node.nodeSize : from;
  const $pos = state.doc.resolve(pos),
    next = dir > 0 ? $pos.nodeAfter : $pos.nodeBefore;
  if (!next?.isTextblock && gapValid($pos)) return tr.setSelection(new GapCursor($pos)).scrollIntoView();
  // no undo step of its own: Ctrl Z then takes back what was typed
  if (!next?.isTextblock) {
    tr.insert(pos, schema.nodes.paragraph.create()).setMeta("addToHistory", false);
    pos += 1;
  } else pos = dir > 0 ? pos + 1 : pos - 1;
  return tr.setSelection(TextSelection.create(tr.doc, pos)).scrollIntoView();
}
/** Under the note's last block (the empty space below the note's text)? */
function underLast(view: EditorView, y: number) {
  const last = view.state.doc.lastChild,
    dom = last && (view.nodeDOM(view.state.doc.content.size - last.nodeSize) as HTMLElement | null);
  return !!dom?.getBoundingClientRect && y > dom.getBoundingClientRect().bottom;
}
/** Says of a change that it only made a place to type: the note's text is the same, and isn't saved again. */
export const PLACE = "place";
const headingLast = ({ doc, schema }: EditorState) => doc.lastChild?.type === schema.nodes.heading;
/** A click under the last block: the caret at the note's end. Under a heading, in an empty paragraph made there, so the
 *  words typed are no part of the heading: a place, not typing, so no save and no step of Ctrl Z. */
function toEnd(view: EditorView) {
  const { doc, tr, schema } = view.state;
  if (headingLast(view.state)) {
    tr.insert(doc.content.size, schema.nodes.paragraph.create());
    tr.setSelection(Selection.atEnd(tr.doc)).setMeta("addToHistory", false).setMeta(PLACE, true);
  } else tr.setSelection(endSelection(view.state));
  view.dispatch(tr.setMeta(hover, null));
  view.focus();
}
/** Where a click at (x, y) would put the gap cursor (as the package's own click decides), or null. */
function gapAt(view: EditorView, x: number, y: number): number | null {
  if (underLast(view, y)) {
    const s = endSelection(view.state);
    return s instanceof GapCursor ? s.head : null;
  }
  const p = view.posAtCoords({ left: x, top: y });
  if (!p || (p.inside > -1 && NodeSelection.isSelectable(view.state.doc.nodeAt(p.inside)!))) return null;
  return gapValid(view.state.doc.resolve(p.pos)) ? p.pos : null;
}

const pkg = gapCursor(),
  hover = new PluginKey<number | null>("gapHover");
/** The package's plugin, none in read-only; the click under the last block; a light tint where a click would put it. */
export const gapPlugins = [
  new Plugin({
    props: {
      ...pkg.props,
      createSelectionBetween: (view, $a, $h) =>
        view.editable ? pkg.props.createSelectionBetween!.call(pkg, view, $a, $h) : null,
    },
  }),
  new Plugin<number | null>({
    key: hover,
    state: {
      init: () => null,
      apply: (tr, v) => {
        const m = tr.getMeta(hover) as number | null | undefined;
        return m !== undefined ? m : v === null || !tr.docChanged ? v : null;
      },
    },
    props: {
      handleClick(view, _pos, e) {
        if (!view.editable || !underLast(view, e.clientY)) return false;
        toEnd(view);
        return true;
      },
      handleDOMEvents: {
        mousemove(view, e) {
          const at = view.editable && !e.buttons ? gapAt(view, e.clientX, e.clientY) : null;
          if (at !== (hover.getState(view.state) ?? null)) view.dispatch(view.state.tr.setMeta(hover, at));
          return false;
        },
        mouseleave(view) {
          if (hover.getState(view.state) !== null) view.dispatch(view.state.tr.setMeta(hover, null));
          return false;
        },
        // a tap (touch, pen): ProseMirror ignores its mousedown (the browser places the caret), so handleClick never runs
        click(view, e) {
          const type = (e as PointerEvent).pointerType;
          if (!view.editable || !type || type === "mouse") return false;
          if (headingLast(view.state) && underLast(view, e.clientY)) {
            toEnd(view);
            return true;
          }
          const at = gapAt(view, e.clientX, e.clientY);
          if (at === null) return false;
          view.dispatch(view.state.tr.setSelection(new GapCursor(view.state.doc.resolve(at))).setMeta(hover, null));
          view.focus();
          return true;
        },
      },
      decorations(state) {
        const at = hover.getState(state) ?? null;
        if (at === null || (state.selection instanceof GapCursor && state.selection.head === at)) return null;
        const el = document.createElement("div");
        el.className = `pm-gap-hover${at === state.doc.content.size ? " end" : ""}`;
        return DecorationSet.create(state.doc, [Decoration.widget(at, el, { key: `gap-hover-${at}`, side: -1 })]);
      },
    },
  }),
];

/** At the gap cursor, an arrow the package doesn't take (toward a block with a line): into that block. */
const fromGap =
  (dir: 1 | -1): Command =>
  (state, dispatch) => {
    if (!(state.selection instanceof GapCursor)) return false;
    const next = Selection.findFrom(state.selection.$head, dir);
    if (!next) return false;
    dispatch?.(state.tr.setSelection(next).scrollIntoView());
    return true;
  };
/** Backspace on an empty line where a gap cursor could be (one the gap cursor made): the line goes, the gap cursor
 *  back. Under a block that holds no formatted text, that block is selected instead (rules.ts). */
const backToGap: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  if (
    !empty ||
    $from.depth !== 1 ||
    $from.parent.type.name !== "paragraph" ||
    $from.parent.content.size ||
    state.doc.childCount < 2
  )
    return false;
  const above = state.doc.resolve($from.before()).nodeBefore;
  if (above && unformatted(above)) return false;
  const at = $from.before(),
    tr = state.tr.delete(at, $from.after()),
    $at = tr.doc.resolve(at);
  if (!gapValid($at)) return false;
  dispatch?.(tr.setSelection(new GapCursor($at)).scrollIntoView());
  return true;
};
/** Ctrl Home / Ctrl End: the note's start or end, the gap cursor where that block has no line (QA 0.4.0 N3). */
const toEdge =
  (at: (state: EditorState) => Selection): Command =>
  (state, dispatch) => {
    dispatch?.(state.tr.setSelection(at(state)).scrollIntoView());
    return true;
  };
/** A Mac's ⌘ → and ⌘ ← (its End and Home) on a line's last or first visual line: that line's end or start, kept in the
 *  textblock. Chrome's own line move, with a block that has no line (an embed) next to it, put the caret between the
 *  blocks, out of the line (malachite#461). On other lines the browser's move stays in the line and is left to it. */
const onMac = typeof navigator !== "undefined" && /Mac|iP(hone|[oa]d)/.test(navigator.platform);
const lineEdge =
  (dir: 1 | -1, extend: boolean): Command =>
  (state, dispatch, view) => {
    const { $head, $anchor } = state.selection;
    if (!onMac || !view || !(state.selection instanceof TextSelection) || !$head.parent.isTextblock) return false;
    if (!view.endOfTextblock(dir > 0 ? "down" : "up")) return false;
    const to = dir > 0 ? $head.end() : $head.start();
    dispatch?.(state.tr.setSelection(TextSelection.create(state.doc, extend ? $anchor.pos : to, to)).scrollIntoView());
    return true;
  };
export const gapKeys = keymap({
  "Meta-ArrowRight": lineEdge(1, false),
  "Meta-ArrowLeft": lineEdge(-1, false),
  "Shift-Meta-ArrowRight": lineEdge(1, true),
  "Shift-Meta-ArrowLeft": lineEdge(-1, true),
  ArrowUp: fromGap(-1),
  ArrowLeft: fromGap(-1),
  ArrowDown: fromGap(1),
  ArrowRight: fromGap(1),
  Backspace: backToGap,
  "Mod-Home": toEdge(startSelection),
  "Mod-End": toEdge(endSelection),
});
