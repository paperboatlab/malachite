// A snippet in place: a fenced block's code edited where it is, its language in a small field above
// it, and for a cell in a language the hub runs (the app's list) the cell below: Run (Ctrl Enter) and the
// output, as Malachite draws a cell today (the app portals it into `out`). On disk: the fence and its language.
// Which blocks are cells is the server's rule (cellBlocks): one in a list or a quote is a code block like any other.
import type { Node } from "prosemirror-model";
import { closeHistory } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import { Plugin, PluginKey, TextSelection } from "prosemirror-state";
import { Decoration, DecorationSet, type EditorView, type NodeView } from "prosemirror-view";
import { outsideText, registerBlock } from "./blocks.ts";
import { isClosed, liveKey } from "./livePlugin.ts";
import { cellBlocks, schema } from "../../shared/noteDocument.ts";
import { isAlgorithm } from "../../shared/algorithm.ts";
import { toctreeInfo } from "../../shared/reader/contents.ts";
import { languageOf } from "./highlight.ts";
import { composing } from "@paperboatlab/ui";
import { isToc } from "./toctreeBlock.ts";

/** Where a runnable snippet's cell is drawn: `mount` on making, `unmount` on going (the app portals into `el`). */
export type CellSlots = {
  langs: readonly string[];
  mount: (el: HTMLElement, cell: { lang: string; code: string }) => void;
  unmount: (el: HTMLElement) => void;
  /** A Mermaid fence's Convert to a drawing: its diagram written beside the note, then the link to it (null: none). */
  convert?: (src: string) => Promise<string | null>;
};

/** Marks the snippets that are cells, for their views: any edit of the note can make or unmake one. */
const cellDecorations = (doc: Node) =>
  DecorationSet.create(
    doc,
    cellBlocks(doc).map((at) => Decoration.node(at, at + doc.nodeAt(at)!.nodeSize, {}, { cell: true })),
  );
const cellKey = new PluginKey<DecorationSet>("snippetCells");
export const snippetCells = new Plugin<DecorationSet>({
  key: cellKey,
  state: {
    init: (_, state) => cellDecorations(state.doc),
    apply: (tr, was) => (tr.docChanged ? cellDecorations(tr.doc) : was),
  },
  props: { decorations: (state) => cellKey.getState(state) },
});
const isCell = (decorations: readonly Decoration[]) => decorations.some((d) => d.spec.cell);

export class SnippetView implements NodeView {
  dom: HTMLElement;
  contentDOM: HTMLElement;
  lang: HTMLInputElement;
  convert: HTMLButtonElement;
  out: HTMLElement | null = null;
  node: Node;
  view: EditorView;
  getPos: () => number | undefined;
  cells?: CellSlots;
  closed = false;
  cell = false;
  constructor(
    node: Node,
    view: EditorView,
    getPos: () => number | undefined,
    cells?: CellSlots,
    decorations: readonly Decoration[] = [],
  ) {
    this.node = node;
    this.view = view;
    this.getPos = getPos;
    this.cells = cells;
    this.cell = isCell(decorations);
    this.closed = isClosed(decorations) || !!liveKey.getState(view.state)?.closed;
    this.dom = document.createElement("div");
    this.dom.className = "pm-code";
    const head = document.createElement("div");
    head.className = "pm-code-head";
    head.contentEditable = "false";
    this.lang = document.createElement("input");
    this.lang.className = "pm-lang";
    this.lang.placeholder = "language";
    this.lang.spellcheck = false;
    this.lang.setAttribute("aria-label", "Language");
    this.lang.value = node.attrs.params as string;
    this.lang.readOnly = !view.editable || this.closed; // read-only (an example, a sealed note, a closed block): shown, never changed
    this.lang.addEventListener("change", () => this.setLang(this.lang.value.trim()));
    this.lang.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === "Escape") && !composing(e)) {
        e.preventDefault();
        this.setLang(this.lang.value.trim());
        this.view.focus();
      }
    });
    head.appendChild(this.lang);
    // a ```mermaid fence (Malachite draws no Mermaid: its source shows): Convert to a drawing
    this.convert = document.createElement("button");
    this.convert.type = "button";
    this.convert.className = "key quiet sm pm-convert";
    this.convert.textContent = "Convert to a drawing";
    this.convert.title = "A .diagram.svg beside the note, drawn from this flowchart; the fence becomes its image line";
    this.convert.onclick = () => void this.toDrawing();
    head.appendChild(this.convert);
    const pre = document.createElement("pre");
    pre.className = "pm-code-src";
    this.contentDOM = document.createElement("code");
    pre.appendChild(this.contentDOM);
    this.dom.append(head, pre);
    this.place();
    this.shown();
  }
  /** Convert shows on a Mermaid fence the note can change, when the app converts. */
  // (style, not `hidden`: the kit's .key sets its own display)
  shown() {
    this.convert.style.display =
      this.mermaid() && this.view.editable && !this.closed && this.cells?.convert ? "" : "none";
  }
  mermaid() {
    return (this.node.attrs.params as string).split(/\s/)[0].toLowerCase() === "mermaid";
  }
  /** The fence in place of its drawing's image line, once the app has written the drawing (one undo step). */
  async toDrawing() {
    if (!this.view.editable || this.closed) return;
    const target = await this.cells?.convert?.(this.node.textContent);
    const at = this.getPos();
    if (!target || at === undefined || this.view.isDestroyed || !this.view.editable || this.closed) return;
    const node = schema.nodes.embed.create({
      wiki: false,
      target,
      alt: "Diagram",
      gap: this.node.attrs.gap,
      eol: this.node.attrs.eol,
    });
    this.view.dispatch(this.view.state.tr.replaceWith(at, at + this.node.nodeSize, node));
    // the button went with its block: the note has the keys again, so that Ctrl Z takes this back
    if (document.activeElement === document.body) this.view.focus();
  }
  runs() {
    const lang = (this.node.attrs.params as string).split(/\s/)[0].toLowerCase();
    return this.cell && !!this.cells && this.cells.langs.includes(lang);
  }
  /** The cell below the code, while it is one in a language the hub runs. */
  place() {
    if (this.runs() && !this.out) {
      this.out = document.createElement("div");
      this.out.className = "pm-code-out";
      this.out.contentEditable = "false";
      this.dom.appendChild(this.out);
    } else if (!this.runs() && this.out) {
      this.cells!.unmount(this.out);
      this.out.remove();
      this.out = null;
      return;
    }
    if (this.out)
      this.cells!.mount(this.out, {
        lang: (this.node.attrs.params as string).split(/\s/)[0],
        code: this.node.textContent,
      });
  }
  setLang(lang: string) {
    const at = this.getPos();
    if (at === undefined || !this.view.editable || this.closed) {
      this.lang.value = this.node.attrs.params as string; // refused: back to the block's language
      return;
    }
    if (lang === this.node.attrs.params) return;
    this.view.dispatch(this.view.state.tr.setNodeMarkup(at, undefined, { ...this.node.attrs, params: lang }));
  }
  /** Whether this view draws `node`: a toctree is the Contents card, an algorithm its drawing (algorithmBlock.ts). */
  takes(node: Node) {
    return node.type === schema.nodes.code_block && !isToc(node) && !isAlgorithm(node.attrs.params as string);
  }
  update(node: Node, decorations: readonly Decoration[] = []) {
    if (!this.takes(node)) return false;
    const was = this.node,
      wasCell = this.cell;
    this.node = node;
    this.cell = isCell(decorations);
    this.closed = isClosed(decorations);
    if (document.activeElement !== this.lang || this.closed) this.lang.value = node.attrs.params as string;
    this.lang.readOnly = !this.view.editable || this.closed;
    if (node.attrs.params !== was.attrs.params || node.textContent !== was.textContent || this.cell !== wasCell)
      this.place();
    this.shown();
    return true;
  }
  stopEvent(e: Event) {
    return !this.contentDOM.contains(e.target as globalThis.Node) && e.type !== "dragstart";
  }
  ignoreMutation(m: { target: globalThis.Node; type: string }) {
    return outsideText(this, m);
  }
  destroy() {
    if (this.out) this.cells?.unmount(this.out);
  }
}

/** A code block with the caret in it, in place of the empty line (else under the line). */
export function insertSnippet(view: EditorView, lang: string) {
  const C = schema.nodes.code_block,
    { $from } = view.state.selection,
    para = $from.parent,
    at = $from.before();
  const tr = para.content.size
    ? view.state.tr.insert($from.after(), C.create({ params: lang }))
    : view.state.tr.replaceWith(at, at + para.nodeSize, C.create({ params: lang }));
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, (para.content.size ? $from.after() : at) + 1)));
  view.focus();
}
/** Enter after a word typed right behind the three backticks: a language's name is the block's language, as in the file,
 *  not its first line of code. False: the word is none, and Enter is the code's. */
export function nameFence(view: EditorView): boolean {
  const { $from, empty } = view.state.selection,
    code = $from.parent,
    word = code.textContent;
  if (!empty || code.type !== schema.nodes.code_block || code.attrs.params || $from.parentOffset < code.content.size)
    return false;
  if (/\s/.test(word) || !(languageOf(word) || toctreeInfo(word) || word === "mermaid" || word === "algorithm"))
    return false;
  const tr = closeHistory(view.state.tr).delete($from.start(), $from.end());
  view.dispatch(tr.setNodeMarkup($from.before(), undefined, { ...code.attrs, params: word }));
  return true;
}
registerBlock({
  id: "code",
  label: "Code block",
  group: "Math & code",
  icon: "snippet",
  is: (n) => n.type === schema.nodes.code_block && !isAlgorithm(n.attrs.params as string),
  shortcut: "```",
  alias: ["snippet", "listing", "fence", "preformatted", "program"],
  insert: (view) => insertSnippet(view, ""),
});

/** Ctrl Enter in a snippet that runs: its cell's Run (the cell saves the note first). */
export const snippetKeys = keymap({
  "Mod-Enter": (state, _dispatch, view) => {
    const $f = state.selection.$from;
    if ($f.parent.type !== schema.nodes.code_block || !view) return false;
    const run = (view.nodeDOM($f.before()) as HTMLElement | null)?.querySelector<HTMLButtonElement>(
      ".pm-code-out .chd button:not(:disabled)",
    );
    if (!run) return false;
    run.click();
    return true;
  },
});
