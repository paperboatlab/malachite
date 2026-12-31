// The one-mode editor's line shortcuts, Notion's: at a line's start, # ## ### then a space make a
// heading, - * + a bulleted list, 1. or 1) a numbered one, [] [ ] [x] and - [ ] a to-do, > a quote, and the characters go. Backspace
// right after one brings the characters back as text (written escaped, \#, so the file reads as the note looks).
// On an empty line, --- or ___ make a separator; [!tip] at a line's start makes that callout, and [! there opens the
// list of kinds (calloutList.tsx).
import { InputRule, inputRules, undoInputRule, wrappingInputRule } from "prosemirror-inputrules";
import { keymap } from "prosemirror-keymap";
import { closeHistory, isHistoryTransaction } from "prosemirror-history";
import {
  baseKeymap,
  chainCommands,
  joinBackward,
  joinForward,
  lift,
  liftEmptyBlock,
  selectNodeBackward,
  selectNodeForward,
  deleteSelection,
  setBlockType,
} from "prosemirror-commands";
import { type Mark, NodeRange, type Node, type ResolvedPos } from "prosemirror-model";
import { liftListItem, sinkListItem, splitListItem } from "prosemirror-schema-list";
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
import { findWrapping } from "prosemirror-transform";
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view";
import { wrapIn } from "prosemirror-commands";
import { isBreak, schema } from "../../shared/noteDocument.ts";
import { blockKinds, registerBlock, type BlockKind } from "./blocks.ts";
import { calloutOf, MARKER } from "./calloutBlock.ts";
import { liveKey } from "./livePlugin.ts";
import { ownHistory, undo, redo } from "./ownUndo.ts";

const s = schema.nodes;
/** The to-do's box: a lit node, `[ ]` or `[x]`, drawn as a checkbox (the file keeps the Markdown). */
const box = (checked: boolean) => s.lit.create({ src: checked ? "[x]" : "[ ]", kind: "bracket" });

/** A to-do's box: the lit node `[ ]` or `[x]` that opens its line. */
const isBox = (n: Node | null | undefined) => !!n && n.type === s.lit && /^\[[ xX]\]$/.test(n.attrs.src as string);

/** An item whose first line has a box is classed `pm-todo`: no bullet (app.css). A class, and no `:has()` asking for
 *  the box: with one, Chromium styles far more than the item again for each box added. */
const todoItems = (doc: Node) => {
  const out: Decoration[] = [];
  doc.descendants((n, pos) => {
    if (n.type === s.list_item) {
      let boxed = false;
      n.firstChild?.forEach((c) => (boxed ||= isBox(c) && !c.marks.length)); // one in bold is words, as in Reader
      if (boxed) out.push(Decoration.node(pos, pos + n.nodeSize, { class: "pm-todo" }));
    }
    return !n.isTextblock;
  });
  return DecorationSet.create(doc, out);
};
const todoClass: Plugin<DecorationSet> = new Plugin<DecorationSet>({
  state: {
    init: (_, st) => todoItems(st.doc),
    apply: (tr, set, _, st) => (tr.docChanged ? todoItems(st.doc) : set),
  },
  props: { decorations: (st) => todoClass.getState(st) },
});

const LINE_ENDS = /[\n\r\u2028\u2029]/g;
/** A block the file holds on one line. */
const oneLined = (n: Node) => n.type === s.heading || n.type === s.table_cell || n.type === s.table_header;

/** The block at `pos` made one line, as the file holds it: a line end in it is a space, or nothing at its edges. */
const oneLine = (tr: Transaction, pos: number) => {
  const block = tr.doc.nodeAt(pos)!,
    start = pos + 1,
    end = start + block.content.size,
    ends: { at: number; marks: readonly Mark[] }[] = [];
  block.forEach((n, at) => {
    if (isBreak(n)) ends.push({ at: start + at, marks: n.marks });
    else if (n.isText)
      for (const m of n.text!.matchAll(LINE_ENDS)) ends.push({ at: start + at + m.index, marks: n.marks });
  });
  // from the last one, so that the places before stay
  for (const { at, marks } of ends.reverse())
    if (at === start || at === end - 1) tr.delete(at, at + 1);
    else tr.replaceWith(at, at + 1, schema.text(" ", marks));
};

/** A line end that comes into a heading or a table's cell (two lines joined into it, `# ` before a paragraph of two
 *  lines, Turn into, a paste) is made a space, so the note reads back as it shows: `# one⏎two` is a heading and a line.
 *  A block nobody changed stays as it is, and so does what an undo brings back or another window or program sends. */
const singleLines = new Plugin({
  appendTransaction(trs, old, state) {
    if (!trs.some((t) => t.docChanged)) return null;
    if (trs.some((t) => isHistoryTransaction(t) || t.getMeta(liveKey) || t.getMeta("reload"))) return null;
    const blocks = (doc: Node) => {
      const out = new Map<Node, number>();
      doc.descendants((n, pos) => {
        if (oneLined(n)) out.set(n, pos);
        return !n.isTextblock;
      });
      return out;
    };
    const was = blocks(old.doc),
      tr = state.tr;
    for (const [n, pos] of [...blocks(state.doc)].reverse()) if (!was.has(n)) oneLine(tr, pos);
    return tr.docChanged ? tr : null;
  },
});

/** `# `, `## `, `### ` at a line's start: a heading. Its lines are made one in the rule's own change, not after it, so
 *  Backspace right after still gives the characters and the two lines back. */
const heading = new InputRule(/^(#{1,3})\s$/, (state, m, start, end) => {
  const $start = state.doc.resolve(start);
  if (!$start.node(-1).canReplaceWith($start.index(-1), $start.indexAfter(-1), s.heading)) return null;
  const tr = state.tr.delete(start, end).setBlockType(start, start, s.heading, { level: m[1].length });
  oneLine(tr, tr.doc.resolve(start).before());
  return tr;
});

/** A to-do where the line is: a bulleted list whose item opens with the box, the caret after it. */
const todoLine = (state: EditorState, start: number, end: number, checked: boolean) => {
  const $start = state.doc.resolve(start);
  const item = s.list_item.create(null, s.paragraph.create(null, [box(checked), schema.text(" ")]));
  const from = $start.before(),
    to = $start.after();
  const rest = $start.parent.content.cut(end - $start.start());
  const para = item.firstChild!.copy(item.firstChild!.content.append(rest));
  const tr = state.tr.replaceWith(
    from,
    to,
    s.bullet_list.create({ tight: true, bullet: "-" }, s.list_item.create(null, para)),
  );
  return tr.setSelection(TextSelection.create(tr.doc, from + 5)); // after the box and its space
};

/** `[] `, `[ ] `, `[x] `, `[X] ` at a line's start: a to-do; inside a list, the box opens in that item. */
const todo = new InputRule(/^\[([ xX]?)\]\s$/, (state, m, start, end) => {
  const checked = /[xX]/.test(m[1]);
  const $start = state.doc.resolve(start);
  if ($start.depth > 1 && $start.node(-1).type === s.list_item)
    return state.tr.replaceWith(start, end, box(checked)).insertText(" ");
  return todoLine(state, start, end, checked);
});

/** `- [ ] `, `- [x] `, `- [X] ` at a line's start: the Markdown task syntax, a to-do all the same. */
const todoMd = new InputRule(/^-\s+\[([ xX])\]\s$/, (state, m, start, end) => {
  const $start = state.doc.resolve(start);
  if ($start.depth > 1) return null; // in a list, the "- " rule nests the line
  return todoLine(state, start, end, /[xX]/.test(m[1]));
});

/** Ctrl A: the block's text first (Notion's), then, pressed again, the whole note. */
const blockFirst: Command = (state, dispatch) => {
  const { $from, $to } = state.selection;
  if (!$from.sameParent($to) || !$from.parent.isTextblock) return false;
  const a = $from.start(),
    b = $from.end();
  if ($from.pos === a && $to.pos === b) return false; // the block already: the note (baseKeymap's selectAll)
  if (dispatch) dispatch(state.tr.setSelection(TextSelection.create(state.doc, a, b)));
  return true;
};

/** Backspace at the start of a heading or a quote's line, and of the first item of a list with nothing above it in the
 *  list: its kind goes, its words stay (Notion's). Any other item goes back to the line above (backToLine). A to-do
 *  taken into a list around it is still an item, so it keeps its box, and the caret goes after the box: what is typed
 *  next goes before the words, never before the box (QA M5). */
const toText: Command = (state, dispatch) => {
  const { $cursor } = state.selection as { $cursor?: ResolvedPos };
  if (!$cursor || $cursor.parentOffset > 0) return false;
  if ($cursor.parent.type === s.heading) return setBlockType(s.paragraph)(state, dispatch);
  for (let d = $cursor.depth - 1; d > 0; d--) {
    const t = $cursor.node(d).type;
    if (t === s.blockquote) return lift(state, dispatch);
    if (t !== s.list_item) continue;
    if ($cursor.index(d) > 0) return false; // a line under the item's own: not the item's start
    const tr = state.tr;
    recount(tr, $cursor.before(d - 1), 1); // the items left count on from where the list started
    const out = leaving(liftListItem(s.list_item));
    if (!dispatch) return out(state);
    const tidy: Command = (lifted, done) =>
      out(
        lifted,
        done &&
          ((after) => {
            afterBox(after);
            joinLists(after, after.selection.$from.start(-1)); // what it held and the items left may be one list now
            done(after);
          }),
      );
    return thenDo(state, tr, tidy, dispatch);
  }
  return false;
};

/** The caret, at the start of a line that opens with a box, put after the box and its space. */
const afterBox = (tr: Transaction): Transaction => {
  const { $from, empty } = tr.selection;
  if (!empty || $from.parentOffset > 0 || !isBox($from.parent.firstChild)) return tr;
  return tr.setSelection(TextSelection.create(tr.doc, $from.pos + wordsAt($from.parent)));
};

/** Where a to-do's words start on its line: past the box and the space after it (`- [ ] words`). */
const wordsAt = (line: import("prosemirror-model").Node) => {
  const next = line.maybeChild(1);
  return 1 + (next?.isText && next.text!.startsWith(" ") ? 1 : 0);
};

/** Backspace with the caret just after a to-do's box (or its space): as Backspace at the start of its line, an empty
 *  to-do's box going first (one Backspace, as from 0.5.1; QA M7). Deleting the space alone would write `- [ ]x`,
 *  which no other reader takes for a to-do. */
const todoBack: Command = (state, dispatch) => {
  const { $cursor } = state.selection as { $cursor?: ResolvedPos };
  if (!$cursor || !inTodo($cursor) || $cursor.parentOffset === 0) return false;
  const line = $cursor.parent;
  if ($cursor.parentOffset > wordsAt(line)) return false;
  const bare = line.childCount === 1 || (line.childCount === 2 && line.child(1).isText && !line.child(1).text!.trim());
  const tr = bare ? state.tr.delete($cursor.start(), $cursor.end()) : state.tr;
  tr.setSelection(TextSelection.create(tr.doc, $cursor.start()));
  const atStart = chainCommands(backToLine, dropEmptyItem, toText);
  return dispatch ? thenDo(state, tr, atStart, dispatch) : atStart(state.apply(tr));
};

/** Delete with the caret before a to-do's box: the box goes with its space (a plain item), never leaving ` words`. */
const boxForward: Command = (state, dispatch) => {
  const { $cursor } = state.selection as { $cursor?: import("prosemirror-model").ResolvedPos };
  if (!$cursor || $cursor.parentOffset > 0 || !inTodo($cursor)) return false;
  if (dispatch) dispatch(state.tr.delete($cursor.pos, $cursor.pos + wordsAt($cursor.parent)).scrollIntoView());
  return true;
};

/** Tab: an item nested in a new list makes it as tight as the one it was in (a new list is loose by default, which
 *  wrote a blank line between a to-do and the items under it). A list it joins is left as it is. */
const sinkTight: Command = (state, dispatch) =>
  sinkListItem(s.list_item)(
    state,
    dispatch &&
      ((tr) => {
        const { $from } = tr.selection;
        for (let d = $from.depth; d > 0; d--) {
          const list = $from.node(d);
          if (list.type !== s.bullet_list && list.type !== s.ordered_list) continue;
          const around = d > 2 ? $from.node(d - 2) : null;
          if (around?.type === list.type && around.attrs.tight && !list.attrs.tight && list.childCount === 1)
            tr.setNodeMarkup($from.before(d), null, { ...list.attrs, tight: true });
          break;
        }
        dispatch(tr);
      }),
  );

/** The end of the text in a block: its last line's end (a list: its last item's line). */
const textEnd = (at: number, node: import("prosemirror-model").Node): number => {
  if (node.isTextblock) return at + 1 + node.content.size;
  const last = node.lastChild;
  if (!last) return at;
  return textEnd(at + 1 + (node.content.size - last.nodeSize), last);
};

/** A to-do that has left its list keeps no box: each line the transaction touched (or the caret is in) that is outside
 *  any list item loses the box that opens it and the space after it (the box is the list item's, and alone it is a
 *  checkbox with nothing to check). Backspace, Delete (QA M6), Shift Tab and the '/' kinds. */
const unbox = (tr: Transaction): Transaction => {
  const near: [number, number][] = [[tr.selection.from, tr.selection.to]];
  tr.mapping.maps.forEach((m, i) => {
    const rest = tr.mapping.slice(i + 1);
    m.forEach((_a, _b, from, to) => near.push([rest.map(from, -1), rest.map(to, 1)]));
  });
  const lines = new Set<number>();
  for (const [a, b] of near)
    tr.doc.nodesBetween(Math.max(0, a - 1), Math.min(tr.doc.content.size, b + 1), (n, pos) => {
      if (n.isTextblock) {
        if (isBox(n.firstChild)) lines.add(pos);
        return false;
      }
      return n.type !== s.list_item; // a line in a list item is still a to-do
    });
  for (const pos of [...lines].sort((x, y) => y - x)) {
    const line = tr.doc.nodeAt(pos)!;
    tr.delete(pos + 1, pos + 1 + wordsAt(line));
  }
  return tr;
};
/** `command`, and a to-do it takes out of its list loses its box (one transaction: one undo step). */
const leaving =
  (command: Command): Command =>
  (state, dispatch) =>
    command(state, dispatch && ((tr) => dispatch(unbox(tr))));

// ── A line taken up to the line above it: Backspace at its start, Delete at the end of the one above ──

const isList = (n: Node) => n.type === s.bullet_list || n.type === s.ordered_list;
const isWords = (n: Node) => n.type === s.paragraph || n.type === s.heading;
/** A block that holds no formatted text: code, a formula, a rule, a picture or another embed, HTML kept as written. No
 *  line joins it, and Backspace or Delete beside one selects it before anything goes. */
export const unformatted = (n: Node) => n.isAtom || n.type.spec.marks === "";
/** A block that is a line of its own for Backspace at its start (a heading is made text first: toText). */
const isLine = (n: Node) => n.type === s.paragraph || n.type === s.code_block || n.type === s.math_block;

/** Whether `$pos` is in a list item's own line (its first block). */
const itemLine = ($pos: ResolvedPos) => $pos.depth > 1 && $pos.node(-1).type === s.list_item && $pos.index(-1) === 0;
const inItem = ($pos: ResolvedPos) => {
  for (let d = $pos.depth - 1; d > 0; d--) if ($pos.node(d).type === s.list_item) return true;
  return false;
};
/** Whether a line of the same list is above the item's line at `$pos`: an item before, or a line it is nested under. */
const lineInListAbove = ($pos: ResolvedPos) => {
  for (let d = $pos.depth - 2; d > 0 && (isList($pos.node(d)) || $pos.node(d).type === s.list_item); d--)
    if ($pos.index(d) > 0) return true;
  return false;
};

/** What stands just above the block at `pos`: the last line of what is before it, or a block with no line (a rule, a
 *  table); `listed`: it is a list item's. */
const above = (doc: Node, pos: number) => {
  let $pos = doc.resolve(pos);
  while (!$pos.nodeBefore && $pos.depth) $pos = doc.resolve($pos.before());
  let node = $pos.nodeBefore;
  if (!node) return null;
  let at = $pos.pos - node.nodeSize,
    listed = false;
  while (!node.isTextblock && !node.isAtom && node.type !== s.table) {
    listed ||= node.type === s.list_item;
    const last: Node = node.lastChild!;
    at += node.nodeSize - 1 - last.nodeSize;
    node = last;
  }
  return { node, at, listed };
};
/** What stands just below `pos`: the next line, or a block with no line. */
const below = (doc: Node, pos: number) => {
  let $pos = doc.resolve(pos);
  while (!$pos.nodeAfter && $pos.depth) $pos = doc.resolve($pos.after());
  let node = $pos.nodeAfter;
  if (!node) return null;
  let at = $pos.pos;
  for (; !node.isTextblock && !node.isAtom && node.type !== s.table; at++) node = node.firstChild!;
  return { node, at };
};

/** The items of the ordered list at `pos`, from the `from`th on, count on from those before them: the numbers they were
 *  written with go, and the list starts where it did. One that repeats its number (1. 1. 1.) stays so. */
const recount = (tr: Transaction, pos: number, from: number) => {
  const list = tr.doc.nodeAt(pos)!;
  if (list.type !== s.ordered_list) return;
  const written = list.content.content.map((i) => i.attrs.number as string | null).filter((n) => n !== null);
  if (written.length > 1 && written.every((n) => n === written[0])) return;
  tr.setNodeAttribute(pos, "order", Number(list.firstChild!.attrs.number ?? list.attrs.order));
  list.forEach((_item, at, i) => {
    if (i >= from) tr.setNodeAttribute(pos + 1 + at, "number", null);
  });
};

/** Lists of one marker left side by side in the block whose content starts at `start` are one list, as the file reads
 *  them: the second's items count on in the first. */
const joinLists = (tr: Transaction, start: number) => {
  const parent = tr.doc.resolve(start).parent,
    seams: number[] = [];
  parent.forEach((b, at, i) => {
    const a = i ? parent.child(i - 1) : null;
    if (a && isList(a) && a.type === b.type && a.attrs.bullet === b.attrs.bullet && a.attrs.delim === b.attrs.delim)
      seams.push(start + at);
  });
  for (const seam of seams.reverse()) {
    const $seam = tr.doc.resolve(seam),
      a = $seam.nodeBefore!,
      b = $seam.nodeAfter!;
    if (b.type === s.ordered_list) b.forEach((_item, at) => tr.setNodeAttribute(seam + 1 + at, "number", null));
    const attrs = { ...a.attrs, tight: a.attrs.tight && b.attrs.tight, gap: b.attrs.gap };
    tr.join(seam).setNodeMarkup(seam - a.nodeSize, null, attrs);
  }
};

/** The change that takes the line whose text starts at `start` up to the line above it: its words join that line's end
 *  (its box goes with its marker), what its item held stays under that line, and the numbers after count on. What is
 *  above that takes no words (code, a formula, a rule, a table) is selected instead, and a card or a formula of its own
 *  only leaves its item: nothing is deleted. */
const joined = (state: EditorState, start: number): Transaction => {
  const $line = state.doc.resolve(start),
    line = $line.parent,
    up = above(state.doc, $line.before())!,
    box = itemLine($line) && isBox(line.firstChild) ? wordsAt(line) : 0,
    takes = isWords(up.node),
    joins = isWords(line) || !line.content.size;
  if (joins && line.content.size > box && !takes) return state.tr.setSelection(NodeSelection.create(state.doc, up.at));
  const tr = state.tr;
  let from = start;
  // out of its item: joined to the item before it, or, the first one, its blocks put where its list stood
  for (let $from = $line; itemLine($from); $from = tr.doc.resolve(from)) {
    const d = $from.depth,
      index = $from.index(d - 2);
    recount(tr, $from.before(d - 2), index + 1);
    if (index) tr.join($from.before(d - 1));
    else tr.lift(new NodeRange($from, tr.doc.resolve($from.end(d - 1)), d - 1), d - 3);
    from -= 2; // the two tags before the line that went
  }
  const $from = tr.doc.resolve(from),
    around = $from.start(-1); // the block the line is in: the lists the move leaves side by side are there
  if (!joins) tr.setSelection(TextSelection.create(tr.doc, from));
  else if (takes) {
    let end = up.at + 1 + up.node.content.size;
    tr.delete(end, from + box);
    // words into a to-do that was only its box go after a space, as the file writes them
    if (line.content.size > box && up.node.childCount === 1 && isBox(up.node.firstChild)) tr.insertText(" ", end++);
    tr.setSelection(TextSelection.create(tr.doc, end));
  } else tr.delete($from.before(), $from.after()).setSelection(NodeSelection.create(tr.doc, up.at)); // an empty line
  joinLists(tr, around);
  return tr;
};

/** Backspace at the start of a line under a block that holds no formatted text: that block is selected and nothing
 *  changes, so a second Backspace deletes it, as after a click; an empty line goes first. It used to put the words into
 *  the block, dropping their links, formulas and bold, or to delete a rule or a picture unselected. */
const selectAbove: Command = (state, dispatch) => {
  const { $cursor } = state.selection as { $cursor?: ResolvedPos };
  // a list item's line is backToLine's, and the first line of a quote is its quote's
  if (!$cursor || $cursor.parentOffset > 0 || !isLine($cursor.parent) || !$cursor.index(-1)) return false;
  const up = above(state.doc, $cursor.before())!;
  if (!unformatted(up.node)) return false;
  const tr = $cursor.parent.content.size ? state.tr : state.tr.delete($cursor.before(), $cursor.after());
  dispatch?.(tr.setSelection(NodeSelection.create(tr.doc, up.at)).scrollIntoView());
  return true;
};

/** Delete at the end of a line above such a block, the same from the other side: the block is selected, an empty line
 *  going first. From code or a formula, the words under it never join it: only an empty line there goes. */
const selectBelow: Command = (state, dispatch) => {
  const { $cursor } = state.selection as { $cursor?: ResolvedPos };
  if (!$cursor || $cursor.parentOffset < $cursor.parent.content.size) return false;
  const line = $cursor.parent;
  if (!isLine(line) && line.type !== s.heading) return false;
  const next = below(state.doc, $cursor.after());
  if (!next) return false;
  const tr = state.tr;
  if (unformatted(next.node)) {
    // (an empty item goes with its line, when it held no more)
    if (line.type === s.paragraph && !line.content.size) tr.deleteRange($cursor.before(), $cursor.after());
    tr.setSelection(NodeSelection.create(tr.doc, tr.mapping.map(next.at)));
  } else if (unformatted(line) && line.content.size && isWords(next.node)) {
    if (!next.node.content.size) tr.deleteRange(next.at, next.at + next.node.nodeSize);
  } else return false;
  if (tr.docChanged || tr.selectionSet) dispatch?.(tr.scrollIntoView());
  return true;
};

/** Backspace at the start of a list item's line, or of a line under a list or a quote: back to the line above, in one
 *  press. (Out of its list alone, the next Backspace's join put it straight back in, and a line under a quote was put
 *  into it for the next Backspace to take out: the two took turns for ever.) The first item of a list with nothing
 *  above it in the list is toText's and dropEmptyItem's, as is a line in a quote. */
const backToLine: Command = (state, dispatch) => {
  const { $cursor } = state.selection as { $cursor?: ResolvedPos };
  if (!$cursor || $cursor.parentOffset > 0 || !isLine($cursor.parent)) return false;
  if (itemLine($cursor)) {
    if (!lineInListAbove($cursor)) return false;
  } else {
    const i = $cursor.index(-1),
      over = i ? $cursor.node(-1).child(i - 1) : null;
    if (!over || isWords(over)) return false; // under a line of words: joinBackward's
    const held = over.type === s.blockquote || above(state.doc, $cursor.before())!.listed;
    if (!held && !inItem($cursor)) return false;
    // a card or a formula under a list or a quote stays as it is, never an item or a line of it
    if (!isWords($cursor.parent) && $cursor.parent.content.size) return held;
  }
  dispatch?.(joined(state, $cursor.pos).scrollIntoView());
  return true;
};

/** Delete at the end of a line in a list: the next line joins it, as Backspace at that line's start takes it up, the
 *  caret staying. A table under the list is selected, never made an item of it. */
const nextLineUp: Command = (state, dispatch) => {
  const { $cursor } = state.selection as { $cursor?: ResolvedPos };
  if (!$cursor || $cursor.parentOffset < $cursor.parent.content.size || !inItem($cursor)) return false;
  if (!isLine($cursor.parent) && $cursor.parent.type !== s.heading) return false; // a table's cell
  const next = below(state.doc, $cursor.after());
  if (!next) return false;
  const shared = $cursor.sharedDepth(next.at),
    beside = shared === $cursor.depth - 1; // the next block is this line's neighbour, in the same item
  if (!next.node.isTextblock) {
    if (beside) return false; // as after any line
    dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, next.at)).scrollIntoView());
    return true;
  }
  const $next = state.doc.resolve(next.at + 1);
  // a quote under the list: its first line leaves it, as Backspace there takes it out, never made an item with it
  if (!beside && $next.depth === shared + 2 && $next.node(-1).type === s.blockquote) {
    if (calloutOf($next.node(-1))) {
      // a callout is a card: selected, as a table is
      dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, $next.before(-1))).scrollIntoView());
      return true;
    }
    return lift(
      state.apply(state.tr.setSelection(TextSelection.create(state.doc, $next.pos))),
      dispatch && ((tr) => dispatch(tr.setSelection(TextSelection.create(tr.doc, $cursor.pos)).scrollIntoView())),
    );
  }
  for (let d = shared + 1; d < $next.depth; d++)
    if (!isList($next.node(d)) && $next.node(d).type !== s.list_item) return false; // into a quote or a table
  if (!itemLine($next)) {
    const i = $next.index(-1);
    if (!i || isWords($next.node(-1).child(i - 1))) return false; // a line under a line: joinForward's
  }
  const tr = joined(state, $next.pos);
  if (tr.docChanged) dispatch?.(tr.setSelection(TextSelection.create(tr.doc, $cursor.pos)).scrollIntoView());
  return true;
};

/** `command`'s change as an undo step of its own: one Ctrl Z takes one press back, not the typing around it too. */
const ownStep =
  (command: Command): Command =>
  (state, dispatch, view) =>
    command(
      state,
      dispatch &&
        ((tr) => {
          dispatch(closeHistory(tr));
          view?.dispatch(closeHistory(view.state.tr));
        }),
      view,
    );

/** Backspace at the start of the empty first item of a list with nothing above it in the list: the item goes, the caret
 *  to the end of the line before the list (a note that would be left with nothing keeps a plain line). */
const dropEmptyItem: Command = (state, dispatch) => {
  const { $cursor } = state.selection as { $cursor?: ResolvedPos };
  if (!$cursor || $cursor.parentOffset > 0) return false;
  const d = $cursor.depth;
  if (d < 2 || $cursor.node(d - 1).type !== s.list_item) return false;
  const item = $cursor.node(d - 1);
  // only an item whose line is empty (one with a list in it is left to the other commands)
  if (item.childCount !== 1 || item.firstChild!.type !== s.paragraph || item.firstChild!.content.size > 0) return false;
  const list = $cursor.node(d - 2);
  const parent = $cursor.node(d - 3);
  if (!dispatch) return true;
  // the note would be left with nothing: the item is lifted out of the list instead (a plain line)
  if (list.childCount === 1 && parent.childCount === 1) return liftListItem(s.list_item)(state, dispatch);
  // the item goes (the list with it, if it was the only item), the caret to the line before
  const tr = state.tr,
    listStart = $cursor.before(d - 2),
    listIndex = $cursor.index(d - 3); // the list's place in its parent
  recount(tr, listStart, 1);
  if (list.childCount === 1) tr.delete(listStart, $cursor.after(d - 2));
  else tr.delete($cursor.before(d - 1), $cursor.after(d - 1));
  const up = listIndex > 0 ? above(tr.doc, listStart)! : null;
  if (up && unformatted(up.node)) tr.setSelection(NodeSelection.create(tr.doc, up.at));
  else {
    const before = up && parent.child(listIndex - 1);
    const at = before ? textEnd(listStart - before.nodeSize, before) : listStart;
    tr.setSelection(Selection.near(tr.doc.resolve(at), before ? -1 : 1));
  }
  dispatch(tr);
  return true;
};

/** Whether the caret is in the first line of a to-do item (a list item whose line opens with a box). */
const inTodo = ($pos: import("prosemirror-model").ResolvedPos) => {
  const d = $pos.depth;
  if (d < 2 || $pos.parent.type !== s.paragraph) return false;
  const item = $pos.node(d - 1);
  return item.type === s.list_item && item.firstChild === $pos.parent && isBox($pos.parent.firstChild);
};

const splitItem = splitListItem(s.list_item, { number: null }); // a new item counts on: it has no number of its own

/** `first` and then `next` on the state it leaves, as one transaction (one undo step). */
const thenDo = (state: EditorState, first: Transaction, next: Command, dispatch: (tr: Transaction) => void) => {
  let done = false;
  next(state.apply(first), (after) => {
    done = true;
    for (const step of after.steps) first.step(step);
    first.setSelection(Selection.fromJSON(first.doc, after.selection.toJSON()));
    dispatch(first.scrollIntoView());
  });
  return done;
};

/** Enter: a new list item that counts on; in a to-do, the new item is a to-do too, unticked. An item left with only its
 *  box ends the list as an empty bullet does (the box goes: the line is plain text). */
const enter: Command = (state, dispatch) => {
  const { $from } = state.selection;
  if (!inTodo($from)) return splitItem(state, dispatch);
  const line = $from.parent;
  const bare =
    state.selection.empty && line.childCount <= 2 && (line.childCount === 1 || !line.child(1).textContent.trim());
  if (bare) {
    // only the box on the line: its words go, then the empty item leaves its list (or its nest) as any empty item does
    if (!dispatch) return true;
    const tr = state.tr.delete($from.start(), $from.end());
    tr.setSelection(TextSelection.create(tr.doc, $from.start()));
    // a nested one is lifted as Shift-Tab lifts it, the items after it now under it (QA R2); a top-level one ends its list
    const nested = $from.depth > 3 && $from.node(-3).type === s.list_item;
    const out = nested ? liftListItem(s.list_item) : chainCommands(splitItem, liftEmptyBlock);
    return thenDo(state, tr, reboxed(out), dispatch);
  }
  return splitItem(
    state,
    dispatch &&
      ((tr) => {
        // the caret is at the start of the new item's line: it gets a box (the old line's text after the caret moved
        // there); the item above it, when the caret was before the box and nothing stayed there, gets one too
        const from = tr.steps.length,
          $h = tr.selection.$from,
          d = $h.depth,
          fresh = $h.parent,
          at = $h.start(),
          had = isBox(fresh.firstChild),
          lead = !had && fresh.firstChild?.isText && /^\s/.test(fresh.firstChild.text!); // " one": the space is there
        if (!had) tr.insert(at, lead ? [box(false)] : [box(false), schema.text(" ")]);
        const list = $h.node(d - 2),
          i = $h.index(d - 2),
          above = i > 0 ? list.child(i - 1) : null;
        if (above?.firstChild?.type === s.paragraph && above.firstChild.content.size === 0)
          tr.insert($h.before(d - 1) - above.nodeSize + 2, [box(false), schema.text(" ")]);
        // the caret stays before a box that was there; after the new box and its space otherwise
        const m = tr.mapping.slice(from);
        tr.setSelection(TextSelection.create(tr.doc, had ? m.map(at, -1) : m.map(at, 1) + (lead ? 1 : 0)));
        dispatch(tr);
      }),
  );
};

/** `command`, and the line it leaves the caret on, empty and still an item's own line (a nested to-do lifted into the
 *  list around it), gets a box: a to-do it was, a to-do it stays (QA L1). A line that is not its item's first is a
 *  paragraph under it, where a box would be written as text: it gets none (QA R2). */
const reboxed =
  (command: Command): Command =>
  (state, dispatch) =>
    command(
      state,
      dispatch &&
        ((tr) => {
          const { $from } = tr.selection;
          const own = $from.depth > 1 && $from.node(-1).type === s.list_item && $from.index(-1) === 0;
          if ($from.parent.content.size === 0 && own) tr.insert($from.pos, [box(false), schema.text(" ")]);
          dispatch(tr);
        }),
    );

/** Shift Enter in a paragraph (a list's, a quote's too): the words go on in the next line of the same paragraph. The
 *  backslash makes it a line for every reader, and no editor strips it as it does two spaces. */
const lineBreak: Command = (state, dispatch) => {
  const { $from, $to } = state.selection;
  if ($from.parent.type !== s.paragraph || !$from.sameParent($to)) return false;
  dispatch?.(state.tr.replaceSelectionWith(s.lit.create({ src: "\\\n", kind: "break" })).scrollIntoView());
  return true;
};

/** A callout's mark, `[!tip]`, as the file reads it. */
const mark = (kind: string) => s.lit.create({ src: `[!${kind}]`, kind: "bracket" });
const isMark = (n: Node | null | undefined) =>
  !!n && n.type === s.lit && n.attrs.kind === "bracket" && MARKER.test(n.attrs.src as string);

/** Right after a callout's mark ("mark"), or after its `+` or `-` ("fold"): where its title starts. */
function titleStart($pos: ResolvedPos) {
  const line = $pos.parent;
  if (line.type !== s.paragraph || $pos.depth < 2 || $pos.node(-1).type !== s.blockquote || $pos.index(-1)) return null;
  if (!isMark(line.firstChild)) return null;
  if ($pos.parentOffset === 1) return "mark";
  return $pos.parentOffset === 2 && /^[+-]$/.test(line.textBetween(1, 2)) ? "fold" : null;
}
/** A title is written a space after its mark, `> [!tip] Title`: whether `text` typed at `pos` needs that space first
 *  (a `+` or `-` right after the mark makes it fold: none before those). */
export function needsGap(state: EditorState, pos: number, text: string) {
  const at = titleStart(state.doc.resolve(pos));
  return !!at && !/^\s/.test(text) && !(at === "mark" && /^[+-]/.test(text));
}

/** Typing at a to-do's line before its box, or right after the box with no space: the words go after the box and its
 *  space, so the file never says `- X[ ] words` or `- [ ]x` (QA M5, M7). The same after a callout's mark. */
const typing = new Plugin({
  props: {
    handleTextInput(view, from, to, text) {
      const $from = view.state.doc.resolve(from);
      if (!view.composing && needsGap(view.state, from, text)) {
        const marks = view.state.storedMarks ?? $from.marks(),
          tr = view.state.tr.replaceWith(from, to, [schema.text(" "), schema.text(text, marks)]);
        view.dispatch(tr.setSelection(TextSelection.create(tr.doc, from + 1 + text.length)).scrollIntoView());
        return true;
      }
      // a callout just made of a line with words has its space already: one typed now is that one
      if (text === " " && from === to && justMade.getState(view.state) && $from.parentOffset === 2)
        if (titleStart(view.state.doc.resolve(from - 1)) === "mark" && $from.nodeBefore?.text?.endsWith(" "))
          return true;
      if (from !== to || !inTodo($from) || $from.parentOffset > 1) return false;
      const line = $from.parent,
        spaced = wordsAt(line) === 2,
        at = $from.start() + 1 + (spaced ? 1 : 0);
      const tr = view.state.tr.insertText(spaced ? text : ` ${text}`, at);
      view.dispatch(
        tr.setSelection(TextSelection.create(tr.doc, at + text.length + (spaced ? 0 : 1))).scrollIntoView(),
      );
      return true;
    },
  },
});

/** The separator's marks: `---` and `___` typed on an empty line (`***` starts bold italic; existing `***` in files still parses and round-trips as a separator). */
const SEPARATOR = new Set(["-", "_"]);
/** Whether a separator or a callout was just made by typing and nothing has happened since (no edit, no move of the
 *  caret): Backspace then takes it back, as it does a line shortcut's. The separators' plugin holds it. */
const justMade = new PluginKey<boolean>("just-made");

/** The empty line `at` (a top-level paragraph of `size`) made a separator with a new empty line under it, the caret
 *  there: the separator is a block of its own, written `---` between blank lines (noteDocument.ts serialize). */
const separatorIn = (state: EditorState, at: number, line: import("prosemirror-model").Node): Transaction => {
  const eol = line.attrs.eol as string | null;
  const tr = state.tr.replaceWith(at, at + line.nodeSize, [
    s.horizontal_rule.create({ eol }),
    s.paragraph.create({ eol }),
  ]);
  return tr.setSelection(TextSelection.create(tr.doc, at + 2));
};

/** `---` or `___` typed on an empty line of the note (not in a list or a quote, where it is the item's words):
 *  the third character is typed, then the line becomes a separator as a step of its own, so one undo gives the
 *  three characters back (and Backspace right after does, as it does for a heading's `# `). */
const separators = new Plugin({
  key: justMade,
  state: {
    init: () => false,
    apply: (tr, v) => (tr.getMeta(justMade) as boolean | undefined) ?? (tr.docChanged || tr.selectionSet ? false : v),
  },
  props: {
    handleTextInput(view, from, to, text) {
      if (from !== to || !SEPARATOR.has(text)) return false;
      const $from = view.state.doc.resolve(from),
        line = $from.parent;
      if ($from.depth !== 1 || line.type !== s.paragraph || line.childCount !== 1 || !line.firstChild!.isText)
        return false;
      if (line.textContent !== text + text || $from.parentOffset !== 2 || line.firstChild!.marks.length) return false;
      view.dispatch(view.state.tr.insertText(text, from, to));
      const typed = view.state.doc.nodeAt($from.before())!;
      view.dispatch(
        closeHistory(separatorIn(view.state, $from.before(), typed))
          .setMeta(justMade, true)
          .scrollIntoView(),
      );
      return true;
    },
  },
});
/** Backspace right after a separator or a callout was made by typing: the characters typed, as text again. */
const undoMade: Command = (state, dispatch) => (justMade.getState(state) ? undo(state, dispatch) : false);

/** The Separator of the '/' menu: an empty line (the '/' taken out) becomes it, else it goes under the line's block. */
const insertSeparator = (view: EditorView) => {
  const line = view.state.selection.$from.parent;
  if (!line.content.size) {
    // out of any list or quote first, as the other kinds: an empty item is the line that becomes it
    toKind((state, dispatch) => {
      const { $from } = state.selection;
      if ($from.depth !== 1 || $from.parent.type !== s.paragraph) return false;
      dispatch?.(separatorIn(state, $from.before(), $from.parent));
      return true;
    })(view);
    return;
  }
  const { $from } = view.state.selection,
    after = $from.after(1),
    top = $from.node(1);
  const tr = view.state.tr.insert(after, s.paragraph.create({ eol: top.attrs.eol }));
  // the line under it first, then the separator before that: the caret goes to the line
  tr.insert(after, s.horizontal_rule.create({ eol: top.attrs.eol }));
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, after + 2)).scrollIntoView());
  view.focus();
};

// ── Callouts: `[!` at a line's start, `[!tip]` typed to its end, and Insert callout ──

/** Whether the paragraph at `$pos` can become a callout's first line: not in code, and no callout's already. A heading,
 *  a table's cell, code and a formula are no paragraphs. */
const takesMark = (state: EditorState, $pos: ResolvedPos) =>
  $pos.parent.type === s.paragraph &&
  !isMark($pos.nodeAfter) &&
  !(state.storedMarks ?? $pos.marks()).some((m) => m.type.spec.code) &&
  !$pos.parent.firstChild?.marks.some((m) => m.type.spec.code);

/** Whether a `!` typed at `pos` makes `[!` at a line's start: the list of kinds opens. */
export function opensKinds(state: EditorState, pos: number) {
  const $pos = state.doc.resolve(pos);
  return $pos.parentOffset === 1 && $pos.parent.textBetween(0, 1) === "[" && takesMark(state, $pos);
}

/** The `n` letters that open the paragraph whose text starts at `at`, a `[!…` typed, made the mark of a callout of
 *  `kind`. The line's other words are its title; a line that is no quote's first gets a quote of its own. An undo step of
 *  its own, so that Backspace right after, or one Ctrl Z, gives the letters back. */
function makeCallout(view: EditorView, at: number, n: number, kind: string) {
  const tr = view.state.tr.replaceWith(at, at + n, mark(kind));
  let caret = at + 1;
  const rest = tr.doc.resolve(caret).nodeAfter;
  // words that were on the line go a space after the mark (a line under it stays one)
  if (rest && !(rest.isText && /^\s/.test(rest.text!)) && rest.attrs.kind !== "break")
    tr.insert(caret++, schema.text(" "));
  const $at = tr.doc.resolve(at);
  if ($at.node(-1).type !== s.blockquote || $at.index(-1) > 0) {
    const range = $at.blockRange()!,
      around = findWrapping(range, s.blockquote);
    if (!around) return;
    tr.wrap(range, around);
    caret++;
  }
  tr.setSelection(TextSelection.create(tr.doc, caret));
  view.dispatch(closeHistory(tr).setMeta(justMade, true).scrollIntoView());
  view.dispatch(closeHistory(view.state.tr)); // the title typed next is another step
}

/** `[!tip]` typed to its end at a line's start: its callout at once, the title typed after it. */
const calloutTyped = new Plugin({
  props: {
    handleTextInput(view, from, to, text) {
      if (view.composing || !text.endsWith("]")) return false;
      const $from = view.state.doc.resolve(from),
        typed = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc") + text,
        m = MARKER.exec(typed);
      if (!m || !takesMark(view.state, $from)) return false;
      view.dispatch(view.state.tr.insertText(text, from, to));
      makeCallout(view, $from.start(), typed.length, m[1]);
      return true;
    },
  },
});

/** What the list of kinds is open for: the `[` of a `[!` typed, or the marks Insert callout put and its transaction. */
export type KindsFor = { typed: number } | { made: number[]; by: Transaction };
export const kindsKey = new PluginKey<KindsFor | null>("callout-kinds");
const kindsFor = new Plugin<KindsFor | null>({
  key: kindsKey,
  state: {
    init: () => null,
    apply(tr, v) {
      const m = tr.getMeta(kindsKey) as KindsFor | undefined;
      if (m) return m;
      if (!v || !tr.docChanged) return v;
      // the note changed meanwhile (another person typing): the places move along
      return "typed" in v ? { typed: tr.mapping.map(v.typed) } : { ...v, made: v.made.map((p) => tr.mapping.map(p)) };
    },
  },
});

/** Whether the `[!` still opens its line at `at`. */
const typedAt = (state: EditorState, at: number) =>
  at + 2 <= state.doc.content.size && !state.doc.resolve(at).parentOffset && state.doc.textBetween(at, at + 2) === "[!";

/** A kind taken from the list; `words`: what was typed in its field. */
export function takeKind(view: EditorView, kind: string, words: string) {
  const open = kindsKey.getState(view.state);
  if (!open) return;
  if ("typed" in open) {
    if (!typedAt(view.state, open.typed)) return;
    if (words) view.dispatch(view.state.tr.insertText(words, open.typed + 2));
    makeCallout(view, open.typed, 2 + words.length, kind);
    return;
  }
  const tr = view.state.tr;
  for (const pos of open.made) if (isMark(tr.doc.nodeAt(pos))) tr.setNodeMarkup(pos, undefined, mark(kind).attrs);
  // one undo step with the insert: one Ctrl Z takes the callout away, as any insert
  view.dispatch(tr.setMeta("appendedTransaction", open.by));
}

/** The list closed with no kind taken: what was typed in its field stays in the note, after the `[!`. */
export function leaveTyped(view: EditorView, words: string) {
  const open = kindsKey.getState(view.state);
  if (!words || !open || !("typed" in open) || !typedAt(view.state, open.typed)) return;
  const tr = view.state.tr.insertText(words, open.typed + 2);
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, open.typed + 2 + words.length)).scrollIntoView());
}

/** The top-level blocks a selection of text is in; one that ends at the very start of a block doesn't take that one. */
function linesIn({ $from, $to, to }: Selection) {
  const from = $from.depth ? $from.before(1) : $from.pos;
  let end = $to.depth ? $to.after(1) : $to.pos;
  const start = $to.depth ? $to.before(1) : end;
  if (start > from && Selection.findFrom($to.doc.resolve(start), 1, true)?.from === to) end = start;
  return { from, to: end };
}

/** The plain quotes among the blocks from `from` to `to` made callouts, the mark on a line of its own and their lines
 *  under it; where the marks are. */
function markQuotes(view: EditorView, from: number, to: number) {
  const tr = view.state.tr,
    made: number[] = [];
  view.state.doc.nodesBetween(from, to, (n, pos) => {
    if (n.type !== s.blockquote || calloutOf(n)) return false;
    const at = tr.mapping.map(pos),
      first = n.firstChild!;
    if (first.type !== s.paragraph) tr.insert(at + 1, s.paragraph.create(null, mark("note")));
    else
      tr.insert(at + 2, first.content.size ? [mark("note"), s.lit.create({ src: "\n", kind: "break" })] : mark("note"));
    made.push(at + 2);
    return false;
  });
  if (made.length) view.dispatch(tr);
  return made;
}

/** An empty line at the caret made a callout (a quote's first line makes its quote one); where its mark is. */
function lineToCallout(view: EditorView) {
  const { $from, empty } = view.state.selection,
    line = $from.parent;
  if (!empty || line.content.size || (line.type !== s.paragraph && line.type !== s.heading)) return [];
  const quoted = $from.depth > 1 && $from.node(-1).type === s.blockquote && !$from.index(-1);
  if (quoted && line.type === s.paragraph) {
    view.dispatch(view.state.tr.insert($from.pos, mark("note")));
    return [$from.pos];
  }
  if (!$from.node(-1).canReplaceWith($from.index(-1), $from.indexAfter(-1), s.blockquote)) return [];
  const quote = s.blockquote.create(null, s.paragraph.create(null, mark("note")));
  view.dispatch(view.state.tr.replaceWith($from.before(), $from.after(), quote));
  return [$from.before() + 2];
}

/** A new callout under what is at `pos` (its line, out of a table; `pos` between blocks: there); where its mark is. */
function calloutUnder(view: EditorView, pos: number) {
  const $pos = view.state.doc.resolve(pos);
  let d = $pos.depth;
  while (d && !$pos.node(d).canReplaceWith($pos.indexAfter(d), $pos.indexAfter(d), s.blockquote)) d--;
  const at = d === $pos.depth ? pos : $pos.after(d + 1);
  view.dispatch(view.state.tr.insert(at, s.blockquote.create(null, s.paragraph.create(null, mark("note")))));
  return at + 2;
}

/** Insert callout (Ctrl K, the Note menu): at the caret, as a '/' block goes in (an empty line becomes it, else it
 *  goes under the line). With lines chosen (`chosen`: the blocks selected; or text) they go into it, as Turn into ›
 *  Quote takes them. A note until a kind is picked. The caret in its title; where its marks are. */
export function insertCallout(view: EditorView, chosen: { from: number; to: number } | null): number[] {
  const sel = view.state.selection,
    lines = chosen ?? (!sel.empty && !(sel instanceof NodeSelection) ? linesIn(sel) : null);
  let made: number[],
    under = sel.to;
  if (lines) {
    under = turnBlocks(view, lines.from, lines.to, blockKinds().find((k) => k.id === "quote")!);
    made = markQuotes(view, lines.from, under);
  } else made = lineToCallout(view);
  if (!made.length) made = [calloutUnder(view, under)]; // nothing there takes words (code, a table): under it
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, made[0] + 1)));
  return made;
}

/** Tab: the key is eaten, so the focus never leaves the note (a list's item still nests). */
const stay: Command = () => true;

export const lineRules = inputRules({
  rules: [
    heading,
    todo,
    todoMd,
    wrappingInputRule(/^\s*([-+*])\s$/, s.bullet_list, (m) => ({ bullet: m[1], tight: true })),
    wrappingInputRule(
      /^(\d+)([.)])\s$/,
      s.ordered_list,
      (m) => ({ order: +m[1], delim: m[2], tight: true }),
      (m, node) => node.childCount + (node.attrs.order as number) === +m[1],
    ),
    wrappingInputRule(/^\s*>\s$/, s.blockquote),
  ],
});

/** The editor's plugins: the shortcuts, history, and the keys (Enter continues a list, Tab nests an item). */
/** `run` under every key that does Backspace's or Delete's work in baseKeymap: with Shift, Ctrl or ⌘ held (and a
 *  Mac's ⌥ Backspace, Ctrl H, Ctrl D) a line's end is the same place, and baseKeymap's own command knows none of these
 *  rules. In a line's middle they all pass, and the browser deletes its word. */
const everyKey = (as: Command, run: Command) =>
  Object.fromEntries(Object.entries(baseKeymap).flatMap(([key, does]) => (does === as ? [[key, run]] : [])));

export function plugins(live = false): Plugin[] {
  const back = chainCommands(
      undoMade,
      undoInputRule,
      deleteSelection,
      ownStep(chainCommands(selectAbove, backToLine, dropEmptyItem, todoBack, toText)),
      leaving(joinBackward),
      selectNodeBackward,
    ),
    // a to-do pulled out of its list by Delete at the end of the line before it keeps no box (QA M6)
    forward = chainCommands(
      deleteSelection,
      boxForward,
      ownStep(chainCommands(selectBelow, nextLineUp)),
      leaving(joinForward),
      selectNodeForward,
    );
  return [
    lineRules,
    calloutTyped,
    typing,
    separators,
    kindsFor,
    todoClass,
    singleLines,
    ...(live ? [] : ownHistory(200)), // kept per note across switches
    keymap({
      "Mod-z": undo,
      // with nothing to redo it is still this key's: with Caps Lock on it is a small z, and Mod-z would be tried next
      "Mod-Shift-z": chainCommands(redo, stay),
      "Mod-y": redo,
      "Mod-a": blockFirst,
      ...everyKey(baseKeymap.Backspace, back),
      ...everyKey(baseKeymap.Delete, forward),
      Enter: enter,
      "Shift-Enter": lineBreak,
      Tab: chainCommands(sinkTight, stay),
      "Shift-Tab": chainCommands(leaving(liftListItem(s.list_item)), stay),
    }),
    keymap(baseKeymap),
  ];
}

// the line kinds in the '/' menu: the line where the caret is becomes the kind (its words kept)
const toKind = (make: Command) => (view: EditorView) => {
  let st = view.state;
  // out of any list or quote first, so a heading isn't left inside a list
  while (liftListItem(s.list_item)(st, (tr) => view.dispatch(tr)) || lift(st, (tr) => view.dispatch(tr)))
    st = view.state;
  // a to-do taken out of its list keeps no box (the to-do kind puts a new one in)
  const bare = unbox(view.state.tr);
  if (bare.docChanged) view.dispatch(bare);
  make(view.state, (tr) => view.dispatch(tr), view);
  view.focus();
};
const firstIsBox = (n: import("prosemirror-model").Node) => {
  const c = n.firstChild?.firstChild?.firstChild;
  return !!c && c.type === s.lit && /^\[[ xX]\]$/.test(c.attrs.src as string);
};
registerBlock(
  {
    id: "text",
    label: "Text",
    group: "Basic",
    glyph: "¶",
    alias: ["paragraph", "plain", "body", "words"],
    is: (n) => n.type === s.paragraph,
    insert: toKind(setBlockType(s.paragraph)),
  },
  {
    id: "h1",
    label: "Heading 1",
    group: "Basic",
    icon: "heading-1",
    is: (n) => n.type === s.heading && n.attrs.level === 1,
    shortcut: "#",
    alias: ["title", "h1", "big heading", "header"],
    insert: toKind(setBlockType(s.heading, { level: 1 })),
  },
  {
    id: "h2",
    label: "Heading 2",
    group: "Basic",
    icon: "heading-2",
    is: (n) => n.type === s.heading && n.attrs.level === 2,
    shortcut: "##",
    alias: ["subtitle", "h2", "section", "header"],
    insert: toKind(setBlockType(s.heading, { level: 2 })),
  },
  {
    id: "h3",
    label: "Heading 3",
    group: "Basic",
    icon: "heading-3",
    is: (n) => n.type === s.heading && (n.attrs.level as number) >= 3,
    shortcut: "###",
    alias: ["h3", "subsection", "small heading", "header"],
    insert: toKind(setBlockType(s.heading, { level: 3 })),
  },
  {
    id: "ul",
    label: "Bulleted list",
    group: "Basic",
    icon: "list-unordered",
    is: (n) => n.type === s.bullet_list && !firstIsBox(n),
    shortcut: "-",
    alias: ["bullets", "unordered list", "dots", "points"],
    insert: toKind(wrapIn(s.bullet_list, { tight: true, bullet: "-" })),
  },
  {
    id: "ol",
    label: "Numbered list",
    group: "Basic",
    glyph: "1.",
    is: (n) => n.type === s.ordered_list,
    shortcut: "1.",
    alias: ["ordered list", "steps", "enumerate", "1 2 3"],
    insert: toKind(wrapIn(s.ordered_list, { tight: true, order: 1, delim: "." })),
  },
  {
    id: "todo",
    label: "To-do",
    group: "Basic",
    icon: "tasklist",
    is: (n) => n.type === s.bullet_list && firstIsBox(n),
    shortcut: "[]",
    alias: ["checkbox", "task", "checklist", "check", "tick"],
    insert: (view) => {
      toKind(wrapIn(s.bullet_list, { tight: true, bullet: "-" }))(view);
      const st = view.state;
      view.dispatch(
        st.tr.insert(st.selection.$from.start(), [s.lit.create({ src: "[ ]", kind: "bracket" }), schema.text(" ")]),
      );
    },
  },
  {
    id: "quote",
    label: "Quote",
    group: "Basic",
    icon: "quote",
    is: (n) => n.type === s.blockquote,
    shortcut: ">",
    alias: ["blockquote", "citation", "cite", "said"],
    insert: toKind(wrapIn(s.blockquote)),
  },
  {
    id: "separator",
    label: "Separator",
    group: "Insert",
    glyph: "—",
    is: (n) => n.type === s.horizontal_rule,
    shortcut: "---",
    alias: ["divider", "line", "hr", "horizontal rule", "break"],
    insert: insertSeparator,
  },
);

// ── Turn into ──

type Block = { node: Node; pos: number };

/** The list at `pos` made a list of the kind `id`, whole: its items get a box or lose it, what they hold stays. */
function relist(view: EditorView, { node, pos }: Block, id: string) {
  const type = id === "ol" ? s.ordered_list : s.bullet_list,
    tr = view.state.tr;
  if (node.type !== type) tr.setNodeMarkup(pos, type, { tight: node.attrs.tight });
  const lines: Block[] = [];
  node.forEach((item, at) => {
    if (item.firstChild?.type === s.paragraph) lines.push({ node: item.firstChild, pos: pos + at + 3 });
  });
  for (const l of lines.reverse()) {
    const boxed = isBox(l.node.firstChild);
    if (id === "todo" && !boxed) tr.insert(l.pos, [box(false), schema.text(" ")]);
    else if (id !== "todo" && boxed) tr.delete(l.pos, l.pos + wordsAt(l.node));
  }
  view.dispatch(tr.setSelection(Selection.near(tr.doc.resolve(pos + 1))));
}

/** One quote around `blocks`, which stand one under the other, as they are. */
function enquote(view: EditorView, blocks: Block[]) {
  const { doc, tr } = view.state,
    last = blocks[blocks.length - 1],
    range = new NodeRange(doc.resolve(blocks[0].pos + 1), doc.resolve(last.pos + last.node.nodeSize - 1), 0),
    around = findWrapping(range, s.blockquote);
  if (!around) return;
  tr.wrap(range, around);
  view.dispatch(tr.setSelection(Selection.near(tr.doc.resolve(blocks[0].pos + 1))));
}

/** Turn into, on the top-level blocks from `from` to `to`: every line in them becomes `k`, as the caret's line does from
 *  the '/' menu. A list that becomes another kind of list stays whole, and so do blocks that go into a quote; the lists
 *  this makes one under the other are one. Code, an embed or a table among them stays as it is. Returns where they end
 *  now. */
export function turnBlocks(view: EditorView, from: number, to: number, k: BlockKind): number {
  const after = view.state.doc.content.size - to,
    lists = ["ul", "ol", "todo"].includes(k.id),
    basic = blockKinds().filter((b) => b.group === "Basic"),
    blocks: Block[] = [];
  const top = (each: (b: Block) => void) =>
    view.state.doc.nodesBetween(from, view.state.doc.content.size - after, (node, pos) => {
      each({ node, pos });
      return false;
    });
  top((b) => {
    if (basic.some((x) => x.is?.(b.node))) blocks.push(b);
  });
  // from the last one up, so that the places of those above stay
  if (k.id === "quote") {
    const runs: Block[][] = [];
    for (const b of blocks) {
      if (b.node.type === s.blockquote) continue;
      const run = runs[runs.length - 1],
        last = run?.[run.length - 1];
      if (last && last.pos + last.node.nodeSize === b.pos) run.push(b);
      else runs.push([b]);
    }
    for (const run of runs.reverse()) enquote(view, run);
  } else
    for (const b of blocks.reverse()) {
      if (lists && isList(b.node)) {
        relist(view, b, k.id);
        continue;
      }
      const lines = b.node.isTextblock ? [b.pos] : [];
      b.node.descendants((n, at) => {
        if (n.type === s.paragraph || n.type === s.heading) lines.push(b.pos + 1 + at);
        return !n.isTextblock;
      });
      for (const pos of lines.reverse()) {
        const tr = view.state.tr;
        if (lists && tr.doc.nodeAt(pos)!.type === s.heading) tr.setNodeMarkup(pos, s.paragraph); // an item, not a heading in one
        view.dispatch(tr.setSelection(TextSelection.create(tr.doc, pos + 1)));
        k.insert(view);
      }
    }
  if (lists) {
    const joins: number[] = [];
    let above: Block["node"] | undefined;
    top((b) => {
      if (above && isList(b.node) && above.type === b.node.type) joins.push(b.pos);
      above = b.node;
    });
    const tr = view.state.tr;
    for (const pos of joins.reverse()) tr.join(pos);
    if (joins.length) view.dispatch(tr);
  }
  return view.state.doc.content.size - after;
}
