// An algorithm block in place (malachite#718), with three faces. Drawn as on paper (shared/reader/algorithm.ts) while the
// caret is elsewhere. A click on it, or Edit, opens its card (algorithmCard.tsx), at the line clicked; Done, Esc or a
// click elsewhere closes it. With the caret moved into it by the arrows, the code block it is, its language and its
// lines. A link in a step follows. The number is the block's place among the note's algorithms, and a `[[#Title]]` in
// the note reads it. Which face one sees is one's own, and is not in the note. On disk: the fence and its lines, as
// written.
import { isHistoryTransaction } from "prosemirror-history";
import type { Node } from "prosemirror-model";
import { type EditorState, Plugin, PluginKey, TextSelection, type Transaction } from "prosemirror-state";
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view";
import { gathered, isAlgorithm, UNWRITTEN } from "../../shared/algorithm.ts";
import { schema } from "../../shared/noteDocument.ts";
import { type AlgorithmLink, algorithmHtml } from "../../shared/reader/algorithm.ts";
import { algorithmTitle } from "../../shared/reader/content.ts";
import { esc } from "../../shared/reader/embeds.ts";
import { isWebAddress, wikiLink, wikiParts } from "../../shared/wikilink.ts";
import { AlgorithmCard } from "./algorithmCard.tsx";
import { registerBlock } from "./blocks.ts";
import { GapCursor, gapValid, leaveBlock } from "./gap.ts";
import { liveKey } from "./livePlugin.ts";
import { historyOf, over } from "./ownUndo.ts";
import { type CellSlots, SnippetView } from "./snippet.ts";

/** Whether a node is an algorithm block. */
export const isAlgorithmBlock = (n: Node | null) =>
  n?.type === schema.nodes.code_block && isAlgorithm(n.attrs.params as string);

/** What a link in a step asks the app. */
export type AlgorithmLinks = {
  /** What a click on a link to a file not written yet does, said on it; nothing for a file that is there. */
  missing: (target: string) => string | undefined;
  follow: (target: string, part: string) => void;
};

/** How a block is shown: `card`, or `editing` (as written) with the caret in it; its number and its heading's level by
 *  what stands above it; `seen` the redraw's count; `named`: the note's algorithms' numbers by title. */
type Drawn = { editing: boolean; card: boolean; number: number; level: number; seen: number; named: string };

/** The name in a link to a part of this note with no words of its own (`[[#Title]]`), in lower case. */
function ownPart(src: string): string | undefined {
  const m = wikiLink("", { bang: "", empty: true, start: true, end: true }).exec(src);
  return m && !m[2].trim() && m[4] === undefined ? m[3]?.slice(1).trim().toLowerCase() : undefined;
}
/** A heading or an algorithm of the note, by name (a heading first), brought into sight: where `[[#…]]` leads. */
export function showPart(view: EditorView, name: string) {
  const want = name.trim().toLowerCase();
  let heading: number | undefined, algorithm: number | undefined;
  view.state.doc.descendants((n, pos) => {
    if (n.type === schema.nodes.heading && n.textContent.trim().toLowerCase() === want) heading ??= pos;
    else if (isAlgorithmBlock(n) && algorithmTitle(n.textContent).toLowerCase() === want) algorithm ??= pos;
    return !n.isTextblock;
  });
  const at = heading ?? algorithm;
  if (at !== undefined) (view.nodeDOM(at) as HTMLElement | null)?.scrollIntoView({ block: "start" });
}

/** A press outside a card that has ended and is still to be settled, by its editor. */
const ended = new WeakMap<EditorView, () => void>();
/** Settles it before a key that is quicker than its timer is acted on: the editor has read by then where the press put
 *  the caret. It stands first among the plugins, so that no other takes the key before. */
export const algorithmPress = new Plugin({
  props: {
    handleKeyDown(view, e) {
      if (e.keyCode !== 229) ended.get(view)?.(); // an input method's key: the caret is not read yet
      return false;
    },
  },
});

/** The view a block is drawn by. */
const views = new WeakMap<globalThis.Node, AlgorithmView>();
/** Where a stretch of the note is on the screen, in an algorithm that is drawn as on paper or as its card; undefined: it
 *  is text there. */
export function algorithmBoxes(view: EditorView, from: number, to: number): DOMRect[] | undefined {
  const $from = view.state.doc.resolve(from),
    dom = isAlgorithmBlock($from.parent) && view.nodeDOM($from.before()),
    start = $from.start();
  return dom ? views.get(dom)?.boxes(from - start, Math.min(to, $from.end()) - start) : undefined;
}

export class AlgorithmView extends SnippetView {
  paper: HTMLElement;
  card: AlgorithmCard | null = null;
  edit: HTMLButtonElement;
  links: AlgorithmLinks;
  /** What the drawing is of: nothing is drawn again while it stays the same. */
  of = "";
  /** The numbers a `[[#Title]]` in a step reads. */
  named = new Map<string, number>();
  constructor(
    node: Node,
    view: EditorView,
    getPos: () => number | undefined,
    cells: CellSlots | undefined,
    decorations: readonly Decoration[],
    links: AlgorithmLinks,
  ) {
    super(node, view, getPos, cells, decorations);
    this.links = links;
    views.set(this.dom, this);
    this.dom.classList.add("pm-algo");
    this.paper = document.createElement("div");
    this.paper.className = "pm-algo-paper";
    this.paper.contentEditable = "false";
    this.paper.addEventListener("mousedown", (e) => this.press(e));
    this.edit = document.createElement("button");
    this.edit.type = "button";
    this.edit.className = "key sm pm-algo-edit";
    this.edit.contentEditable = "false";
    this.edit.textContent = "Edit";
    this.edit.title = "Its card: a field for each part of a step";
    this.edit.addEventListener("click", () => this.open(0));
    this.dom.append(this.paper, this.edit);
    this.drawFace(decorations);
  }
  takes(node: Node) {
    return isAlgorithmBlock(node);
  }
  update(node: Node, decorations: readonly Decoration[] = []) {
    if (!super.update(node, decorations)) return false;
    this.drawFace(decorations);
    return true;
  }
  drawFace(decorations: readonly Decoration[]) {
    const spec = decorations.map((d) => d.spec as Drawn).find((s) => s.number !== undefined),
      card = this.view.editable && !!spec?.card,
      editing = this.view.editable && !this.closed && !!spec?.editing;
    this.dom.classList.toggle("pm-editing", editing);
    this.dom.classList.toggle("pm-carded", card);
    this.edit.style.display = this.view.editable && !this.closed && !card ? "" : "none"; // the kit's .key sets its own display
    // while the drawing or the card says the lines, a screen reader is not told them a second time
    this.contentDOM.parentElement!.setAttribute("aria-hidden", String(!editing));
    if (spec && card) this.drawCard(spec.number);
    else this.closeCard();
    if (!spec) return; // drawn also while the lines show: paper has the drawing alone
    const of = `${spec.number} ${spec.level} ${spec.seen} ${spec.named} ${this.node.textContent}`;
    if (of === this.of) return;
    this.of = of;
    this.named = new Map(JSON.parse(spec.named) as [string, number][]);
    this.paper.innerHTML = algorithmHtml(this.node.textContent, {
      number: spec.number,
      level: spec.level,
      link: this.link,
    });
  }
  link: AlgorithmLink = (x) => {
    const w = wikiParts(x);
    if (!w) return null;
    const why = w.target && !isWebAddress(w.target) ? this.links.missing(w.target) : undefined,
      number = w.target || x[4] !== undefined ? undefined : this.named.get(w.part.toLowerCase());
    return `<a class="wl${why ? " miss" : ""}" data-target="${esc(w.target)}" data-part="${esc(w.part)}"${why ? ` title="${esc(why)}"` : ""}>${number ? `Algorithm ${number}` : esc(w.label)}</a>`;
  };
  press(e: MouseEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const target = e.target as Element,
      a = target.closest<HTMLElement>("a[data-target]");
    if (a) return this.links.follow(a.dataset.target!, a.dataset.part!);
    const line = target.closest<HTMLElement>("[data-line]")?.dataset.line,
      lines = this.node.textContent.split("\n");
    this.open(line === undefined ? 0 : lines.slice(0, Number(line) + 1).join("\n").length);
  }

  boxes(from: number, to: number): DOMRect[] | undefined {
    if (this.card) return this.card.boxes(from, to);
    if (!this.paper.offsetHeight) return;
    const text = this.node.textContent,
      line = (at: number) => text.slice(0, at).split("\n").length - 1,
      [first, last] = [line(from), line(to)],
      range = document.createRange(),
      boxes = Array.from({ length: last - first + 1 }, (_, i) => {
        const drawn = this.paper.querySelector(`[data-line="${first + i}"]`);
        if (!drawn) return [];
        range.selectNodeContents(drawn.querySelector(".algo-text") ?? drawn);
        const all = [...range.getClientRects()].filter((r) => r.width),
          within = (r: DOMRect, o: DOMRect) =>
            r.left >= o.left - 1 && r.right <= o.right + 1 && r.top < o.bottom && o.top < r.bottom;
        return all.filter((r, i) => !all.slice(0, i).some((o) => within(r, o))); // a formula's words are in its box
      }).flat();
    if (from !== to) return boxes;
    // a formula is not drawn letter by letter: a caret in a line stands at the line's end
    const end = boxes.at(-1);
    return end && [new DOMRect(end.right, end.top, 0, end.height)];
  }

  /** The card, the caret in the field at this place of the text. */
  open(place: number) {
    const at = this.getPos(),
      { state } = this.view;
    if (at === undefined || !this.view.editable || this.closed) return; // read-only or closed: the drawing only
    const tr = state.tr.setSelection(TextSelection.create(state.doc, at + 1 + place));
    this.view.dispatch(tr.setMeta(algorithmKey, { open: at }));
    this.card?.focusHere();
  }
  private drawCard(number: number) {
    if (!this.card) {
      const { view } = this;
      this.card = new AlgorithmCard({
        view,
        start: () => {
          const at = this.getPos();
          return at === undefined ? undefined : at + 1;
        },
        leave: () => this.leave(),
      });
      this.dom.append(this.card.dom);
      view.dom.addEventListener("focus", this.back);
      document.addEventListener("pointerdown", this.down, true);
      for (const t of ["pointerup", "pointercancel"]) document.addEventListener(t, this.up, true);
      queueMicrotask(() => view.hasFocus() && this.back()); // made with the caret in the editor ('/' Algorithm)
    }
    this.card.draw(this.node.textContent, number, this.closed);
  }
  private closeCard() {
    const { card, view } = this;
    if (!card) return;
    const inside = card.dom.contains(document.activeElement);
    this.card = null;
    view.dom.removeEventListener("focus", this.back);
    document.removeEventListener("pointerdown", this.down, true);
    for (const t of ["pointerup", "pointercancel"]) document.removeEventListener(t, this.up, true);
    card.destroy();
    // the caret has gone somewhere else in the note (an undo, a search), and the focus with it
    if (inside) queueMicrotask(() => !view.isDestroyed && view.focus());
  }
  private leave() {
    const at = this.getPos(),
      { view } = this;
    if (at === undefined) return;
    const { doc, tr } = view.state,
      $after = doc.resolve(at + this.node.nodeSize),
      code = $after.nodeAfter?.type.spec.code && gapValid($after); // not into the next equation or snippet
    view.dispatch(code ? tr.setSelection(new GapCursor($after)) : leaveBlock(view.state, at, this.node, 1));
    view.focus();
  }
  /** The editor is given the focus (a menu closed, an undo from the menu bar): it is the card's. */
  private back = () => {
    if (!this.pressed) this.card?.focusHere();
  };
  /** A press outside the card. Its selection closes the card, but only as the pointer goes up again: the page would else
   *  move under it, and the press select what comes there. */
  private pressed: Element | null = null;
  private down = (e: PointerEvent) => {
    const el = e.target as Element;
    if (e.button !== 0 || this.card?.dom.contains(el) || el.closest(".pop-float")) return;
    this.pressed = el;
    this.view.dispatch(this.view.state.tr.setMeta(algorithmKey, { held: true }));
  };
  private up = () => {
    const { pressed, view } = this;
    if (!pressed) return;
    this.pressed = null;
    const settle = () => {
      if (ended.get(view) !== settle || view.isDestroyed) return;
      ended.delete(view);
      view.dispatch(view.state.tr.setMeta(algorithmKey, { held: false }));
      const page = view.dom.closest(".edit");
      // on the note's empty margin the caret stays where it was; the page's own scroll bar, or a key there, closes nothing
      if (this.card && page?.contains(pressed) && pressed !== page && !pressed.closest("button, input, a, .menu"))
        this.leave();
    };
    ended.set(view, settle);
    setTimeout(settle); // after the editor has read where the press put the caret
  };
  destroy() {
    this.closeCard();
    super.destroy();
  }
}

/** The algorithms of a note, and where the text of each starts. */
function algorithmsOf(doc: Node) {
  const all: { text: string; start: number }[] = [];
  doc.descendants((n, pos) => {
    if (isAlgorithmBlock(n)) all.push({ text: n.textContent, start: pos + 1 });
    return !n.isTextblock;
  });
  return all;
}
/** Whether `tr`, an undo or a redo, is of a change that somebody else has changed the note after. */
function othersSince(old: EditorState, tr: Transaction): boolean {
  const h = historyOf(old),
    items = h && (tr.getMeta(h.key)?.redo ? h.hist.undone : h.hist.done).items;
  for (let i = (items?.length ?? 0) - 1; items && i >= 0; i--) {
    const { step, selection } = items.get(i);
    if (!step) return true;
    if (selection) return false; // its first change
  }
  return false;
}
/** What is typed in a step while somebody else moves it goes along with it, in the same change of the note as the undo or
 *  the change of theirs that left it behind. It is no undo step: the lists of the history only move on over it. */
function gather(trs: readonly Transaction[], old: EditorState, state: EditorState): Transaction | null {
  const change = trs.find((tr) => tr.docChanged && isHistoryTransaction(tr)),
    theirs = !!change?.getMeta(liveKey);
  if (!change || !(theirs || othersSince(old, change))) return null;
  const [was, now] = [algorithmsOf(old.doc), algorithmsOf(state.doc)],
    { selection } = old,
    tr = state.tr;
  if (was.length !== now.length) return null;
  for (const [i, { text, start }] of now.entries()) {
    const at = selection.head - was[i].start,
      here = selection.empty && at >= 0 && at <= was[i].text.length;
    if (text === was[i].text || (theirs && !here)) continue;
    // an undo puts the caret in its place itself
    const found = theirs ? gathered(was[i].text, text, at, state.selection.head - start) : gathered(was[i].text, text);
    if (!found) continue;
    const from = tr.mapping.map(start);
    for (const c of found.changes)
      if (c.insert) tr.replaceWith(from + c.from, from + c.to, schema.text(c.insert));
      else tr.delete(from + c.from, from + c.to);
    if (found.caret >= 0) tr.setSelection(TextSelection.create(tr.doc, from + found.caret));
  }
  if (!tr.docChanged) return tr.selectionSet ? tr : null;
  const h = historyOf(state);
  if (!h) return tr;
  const { done, undone, prevTime, prevComposition } = h.hist,
    historyState = new h.hist.constructor(over(done, tr, []), over(undone, tr, []), null, prevTime, prevComposition);
  return tr.setMeta(h.key, { historyState });
}

/** `open`: the block whose card is open, by its place in the note; `held`: a press outside it goes on, so it stays. */
type AlgorithmState = { seen: number; open: number | null; held: boolean };
/** Ask every algorithm to draw again (`true`: the hub's files changed, so a link may now be to a file there), or a card
 *  to open. */
export const algorithmKey = new PluginKey<AlgorithmState>("algorithm");
/** Each algorithm block decorated with how it is shown. */
export const algorithmPlugin = new Plugin<AlgorithmState>({
  key: algorithmKey,
  state: {
    init: () => ({ seen: 0, open: null, held: false }),
    apply(tr, was, _old, now) {
      const meta = tr.getMeta(algorithmKey) as true | { open?: number; held?: boolean } | undefined,
        asked = typeof meta === "object" ? meta : {},
        held = asked.held ?? was.held,
        { $from } = now.selection;
      let open = asked.open ?? (was.open === null ? null : tr.mapping.map(was.open));
      // the card is where the caret is: a change of the note can put the block back in another place
      if (open !== null && isAlgorithmBlock($from.parent)) open = $from.before();
      else if (!held || open === null || !isAlgorithmBlock(now.doc.nodeAt(open))) open = null;
      const seen = meta === true ? was.seen + 1 : was.seen;
      return seen === was.seen && open === was.open && held === was.held ? was : { seen, open, held };
    },
  },
  appendTransaction: gather,
  props: {
    decorations(state) {
      const $from = state.selection.$from,
        inside = isAlgorithmBlock($from.parent) ? $from.before() : -1,
        { seen, open } = algorithmKey.getState(state)!,
        out: Decoration[] = [];
      let number = 0,
        heading = 1;
      const numbers = new Map<string, number>(),
        headings: string[] = [],
        blocks: [number, Node, Omit<Drawn, "named">][] = [];
      state.doc.descendants((n, pos) => {
        if (n.type === schema.nodes.heading) {
          heading = n.attrs.level as number;
          headings.push(n.textContent.trim().toLowerCase());
        } else if (isAlgorithmBlock(n)) {
          const card = open === pos,
            name = algorithmTitle(n.textContent).toLowerCase();
          blocks.push([
            pos,
            n,
            { editing: inside === pos && !card, card, number: ++number, level: Math.min(heading + 1, 6), seen },
          ]);
          if (name && !numbers.has(name)) numbers.set(name, number);
        }
        return !n.isTextblock;
      });
      for (const h of headings) numbers.delete(h); // the heading is what the link names
      const named = JSON.stringify([...numbers]);
      for (const [pos, n, spec] of blocks) out.push(Decoration.node(pos, pos + n.nodeSize, {}, { ...spec, named }));
      if (numbers.size)
        state.doc.descendants((n, pos) => {
          if (n.type !== schema.nodes.lit || n.attrs.kind !== "wiki") return;
          const name = ownPart(n.attrs.src as string),
            algorithm = name === undefined ? undefined : numbers.get(name);
          if (algorithm) out.push(Decoration.node(pos, pos + n.nodeSize, {}, { algorithm }));
        });
      return out.length ? DecorationSet.create(state.doc, out) : DecorationSet.empty;
    },
  },
});

registerBlock({
  id: "algorithm",
  label: "Algorithm",
  group: "Math & code",
  glyph: "x←",
  is: isAlgorithmBlock,
  shortcut: "```algorithm",
  alias: ["pseudocode", "steps", "procedure", "loop", "method"],
  /** A card with one step still to be written, in place of the empty line (else under the line). */
  insert(view) {
    const { $from } = view.state.selection,
      para = $from.parent,
      block = schema.nodes.code_block.create({ params: "algorithm" }, schema.text(`${UNWRITTEN} <- ${UNWRITTEN}`)),
      at = para.content.size ? $from.after() : $from.before(),
      tr = para.content.size
        ? view.state.tr.insert(at, block)
        : view.state.tr.replaceWith(at, at + para.nodeSize, block);
    view.dispatch(tr.setSelection(TextSelection.create(tr.doc, at + 1)).setMeta(algorithmKey, { open: at }));
    view.focus();
  },
});
