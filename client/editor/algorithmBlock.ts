// An algorithm block in place (malachite#718): drawn as on paper (shared/reader/algorithm.ts) while the caret is
// elsewhere, and as the code block it is with the caret in it, its language and its lines. A click on a drawn line puts
// the caret at that line's end; a link in a step follows. The number is the block's place among the note's algorithms.
// On disk: the fence and its lines, as written.
import type { Node } from "prosemirror-model";
import { Plugin, PluginKey, TextSelection } from "prosemirror-state";
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view";
import { isAlgorithm } from "../../shared/algorithm.ts";
import { schema } from "../../shared/noteDocument.ts";
import { type AlgorithmLink, algorithmHtml } from "../../shared/reader/algorithm.ts";
import { esc } from "../../shared/reader/embeds.ts";
import { isWebAddress, wikiParts } from "../../shared/wikilink.ts";
import { type CellSlots, SnippetView } from "./snippet.ts";

/** Whether a node is an algorithm block. */
export const isAlgorithmBlock = (n: Node) =>
  n.type === schema.nodes.code_block && isAlgorithm(n.attrs.params as string);

/** What a link in a step asks the app. */
export type AlgorithmLinks = {
  /** What a click on a link to a file not written yet does, said on it; nothing for a file that is there. */
  missing: (target: string) => string | undefined;
  follow: (target: string, part: string) => void;
};

type Drawn = { editing: boolean; number: number; level: number; seen?: number };

export class AlgorithmView extends SnippetView {
  paper: HTMLElement;
  links: AlgorithmLinks;
  /** What the drawing is of: nothing is drawn again while it stays the same. */
  of = "";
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
    this.dom.classList.add("pm-algo");
    this.paper = document.createElement("div");
    this.paper.className = "pm-algo-paper";
    this.paper.contentEditable = "false";
    this.paper.addEventListener("mousedown", (e) => this.press(e));
    this.dom.appendChild(this.paper);
    this.drawPaper(decorations);
  }
  takes(node: Node) {
    return isAlgorithmBlock(node);
  }
  update(node: Node, decorations: readonly Decoration[] = []) {
    if (!super.update(node, decorations)) return false;
    this.drawPaper(decorations);
    return true;
  }
  drawPaper(decorations: readonly Decoration[]) {
    const spec = decorations.map((d) => d.spec as Drawn).find((s) => s.number !== undefined),
      editing = this.view.editable && !this.closed && !!spec?.editing;
    this.dom.classList.toggle("pm-editing", editing);
    // while the drawing says the lines, a screen reader is not told them a second time
    this.contentDOM.parentElement!.setAttribute("aria-hidden", String(!editing));
    if (editing || !spec) return; // drawn when the caret leaves, as the lines then are
    const of = `${spec.number} ${spec.level} ${spec.seen} ${this.node.textContent}`;
    if (of === this.of) return;
    this.of = of;
    this.paper.innerHTML = algorithmHtml(this.node.textContent, {
      number: spec.number,
      level: spec.level,
      link: this.link,
    });
  }
  link: AlgorithmLink = (x) => {
    const w = wikiParts(x);
    if (!w) return null;
    const why = w.target && !isWebAddress(w.target) ? this.links.missing(w.target) : undefined;
    return `<a class="wl${why ? " miss" : ""}" data-target="${esc(w.target)}" data-part="${esc(w.part)}"${why ? ` title="${esc(why)}"` : ""}>${esc(w.label)}</a>`;
  };
  press(e: MouseEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const target = e.target as Element,
      a = target.closest<HTMLElement>("a[data-target]");
    if (a) return this.links.follow(a.dataset.target!, a.dataset.part!);
    const at = this.getPos();
    if (at === undefined || !this.view.editable || this.closed) return; // read-only or closed: the drawing only
    const lines = this.node.textContent.split("\n"),
      line = target.closest<HTMLElement>("[data-line]")?.dataset.line,
      end = lines.slice(0, line === undefined ? lines.length : Number(line) + 1).join("\n").length;
    this.view.dispatch(this.view.state.tr.setSelection(TextSelection.create(this.view.state.doc, at + 1 + end)));
    this.view.focus();
  }
}

/** Ask every algorithm to draw again (the hub's files changed, so a link may now be to a file there). */
export const algorithmKey = new PluginKey<number>("algorithm");
/** Each algorithm block decorated: `editing` while the caret is in it, its number and its heading's level by what stands
 *  above it, `seen` the redraw's count. */
export const algorithmPlugin = new Plugin<number>({
  key: algorithmKey,
  state: { init: () => 0, apply: (tr, n) => (tr.getMeta(algorithmKey) ? n + 1 : n) },
  props: {
    decorations(state) {
      const $from = state.selection.$from,
        inside = isAlgorithmBlock($from.parent) ? $from.before() : -1,
        seen = algorithmKey.getState(state),
        out: Decoration[] = [];
      let number = 0,
        heading = 1;
      state.doc.descendants((n, pos) => {
        if (n.type === schema.nodes.heading) heading = n.attrs.level as number;
        else if (isAlgorithmBlock(n)) {
          const spec: Drawn = { editing: inside === pos, number: ++number, level: Math.min(heading + 1, 6), seen };
          out.push(Decoration.node(pos, pos + n.nodeSize, {}, spec));
        }
        return !n.isTextblock;
      });
      return out.length ? DecorationSet.create(state.doc, out) : DecorationSet.empty;
    },
  },
});
