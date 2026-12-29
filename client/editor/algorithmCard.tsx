// The card an algorithm is written in (malachite#718): a field for each part of a step, drawn from the block's text, which
// stays the only copy. A field is a real input, and what is typed in it changes its own characters in the note at once
// (shared/algorithm.ts says which); the caret in it is the editor's selection too, at the same place in the text, so the
// note's history and the other people in it know where it is. Rows are kept from one drawing to the next: the field one
// types in is never made again.
import { composing, type DropPlace, Menu, Popover, panelOverlayOpen, pressGrip } from "@paperboatlab/ui";
import { closeHistory } from "prosemirror-history";
import { type Command, TextSelection } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { createRoot, type Root } from "react-dom/client";
import {
  addHead,
  addStep,
  type Change,
  type Edit,
  entered,
  fieldAt,
  type Gap,
  gapBy,
  gapsFor,
  HOLDS,
  type HeadPart,
  isStep,
  isWords,
  joined,
  type Kind,
  moveStep,
  parse,
  placeFor,
  type Row,
  removeStep,
  rowsOf,
  setField,
  spansOf,
  type Step,
  strayed,
  together,
  turnStep,
  typed,
  UNWRITTEN,
} from "../../shared/algorithm.ts";
import { diff } from "../../shared/diff.ts";
import { schema } from "../../shared/noteDocument.ts";
import { type AlgorithmLink, algorithmHtml } from "../../shared/reader/algorithm.ts";
import { esc } from "../../shared/reader/embeds.ts";
import { wikiParts } from "../../shared/wikilink.ts";
import { redo, undo } from "./ownUndo.ts";

/** Each kind's name, what it is for (its menu), the words between its fields, and what an empty field asks for. */
const KINDS: Record<Kind, { name: string; hint: string; words: string[]; asks: string[] }> = {
  set: { name: "set", hint: "x <- value", words: ["", "←"], asks: ["x", "value"] },
  do: { name: "do", hint: "in words", words: [""], asks: ["what happens"] },
  each: { name: "for each", hint: "every item", words: ["for each", "in"], asks: ["x", "X"] },
  for: { name: "for", hint: "counting", words: ["for", "from", "to"], asks: ["i", "1", "n"] },
  while: { name: "while", hint: "as long as", words: ["while"], asks: ["condition"] },
  repeat: { name: "repeat until", hint: "at least once", words: ["repeat until"], asks: ["condition"] },
  if: { name: "if", hint: "one way", words: ["if"], asks: ["condition"] },
  elif: { name: "else if", hint: "another way", words: ["else if"], asks: ["condition"] },
  else: { name: "else", hint: "otherwise", words: ["else"], asks: [] },
  return: { name: "return", hint: "the result", words: ["return"], asks: ["result"] },
};
const PARTS: { part: HeadPart; name: string; asks: string }[] = [
  { part: "title", name: "Algorithm", asks: "Title" },
  { part: "input", name: "Input", asks: "what it is given" },
  { part: "output", name: "Output", asks: "what it gives back" },
];

function make<T extends keyof HTMLElementTagNameMap>(tag: T, cls: string, text = ""): HTMLElementTagNameMap[T] {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
}
function button(cls: string, text: string, press: (e: MouseEvent) => void, title = "") {
  const b = make("button", cls, text);
  b.type = "button";
  if (title) {
    b.title = title;
    b.setAttribute("aria-label", title);
  }
  b.addEventListener("click", press);
  return b;
}

/** How far in a list its rows begin (app.css). */
const INSET = 12;

/** Measures words as an input shows them. */
const pen = document.createElement("canvas").getContext("2d")!;
type Spot = { row: number; field: number; caret: number };

/** An input for a part of a line. `row`: the line's place among the text's (-1: a line of the head that is not there
 *  yet), `i`: the field's in it, after the last one the remark. */
class Field {
  el: HTMLInputElement;
  /** What the note says in it, as last drawn. */
  was = "";
  /** What the note said when it was last put in the input: what is typed is on top of that. */
  seen = "";
  /** A character is being put together in it (an accent, Japanese): the browser's, until it is there. */
  composing = false;
  row = -1;
  i = 0;
  part?: HeadPart;
  constructor(cls = "") {
    this.el = make("input", `pm-ac-f${cls}`);
    this.el.spellcheck = false;
    this.el.autocomplete = "off";
  }
  get text() {
    return this.el.value.trim();
  }
  ask(words: string, label: string) {
    this.el.placeholder = words;
    this.el.setAttribute("aria-label", label);
  }
  /** What the note says now, with what is being typed here and is not in the note yet. */
  take() {
    const { el, seen, was } = this;
    if (was === seen || this.composing) return;
    const { text, at } = joined(seen, el.value, was, [el.selectionStart ?? 0, el.selectionEnd ?? 0]);
    this.seen = was;
    if (text === el.value) return;
    el.value = text;
    el.setSelectionRange(at[0], at[1]);
  }
  /** What the note says, and nothing else. */
  set() {
    this.seen = this.was;
    if (this.text !== this.was) this.el.value = this.was;
  }
  /** Where a part of what it says is on the screen. */
  box(from: number, to: number) {
    const { el } = this,
      { left, top, width, height } = el.getBoundingClientRect(),
      style = getComputedStyle(el),
      scale = width / el.offsetWidth;
    pen.font = style.font;
    const [x, end] = [from, to].map((n) => {
      const at = parseFloat(style.paddingLeft) + pen.measureText(el.value.slice(0, n)).width - el.scrollLeft;
      return left + scale * Math.max(0, Math.min(at, el.offsetWidth));
    });
    return new DOMRect(x, top, end - x, height);
  }
  /** As wide as what is in it. */
  fit(least = "") {
    const width = `calc(${Math.max(2, (this.el.value || this.el.placeholder).length)}ch + 20px)`;
    this.el.style.width = least ? `max(${least}, ${width})` : width;
  }
}

/** A step's line, and under it those inside it. */
class StepRow {
  el = make("div", "pm-ac-step");
  line = make("div", "pm-ac-line");
  grip = button("row-grip", "", () => {}, "Drag it to its place, or move it with the arrow keys");
  number = make("span", "pm-ac-n");
  inside = make("div", "pm-ac-in");
  end = make("span", "pm-ac-rem");
  sign = make("span", "", "▷");
  fields: Field[] = [];
  remark = new Field();
  kind?: Kind;
  /** Its place among the text's lines, and what it says there. */
  k = -1;
  says = "";
  /** Its remark is asked for (▷), though nothing is written in it yet. */
  asked = false;
  name = button("pm-ac-kind", "", () => this.card.pickKind(this.name, this.kind, (kind) => this.card.turn(this, kind)));
  add = button("pm-ac-add", "+ step", () =>
    this.card.pickKind(this.add, undefined, (kind) => this.card.addIn(this, kind)),
  );
  ask = button("pm-ac-x", "▷", () => this.card.askRemark(this), "Add a remark");
  remove = button("pm-ac-x", "×", () => this.card.remove(this), "Remove the step");
  card: AlgorithmCard;
  constructor(card: AlgorithmCard) {
    this.card = card;
    this.grip.addEventListener("pointerdown", (e) => card.drag(e, this));
    this.sign.setAttribute("aria-hidden", "true");
    this.end.append(this.sign, this.remark.el, this.ask, this.remove);
    this.inside.append(this.add);
    this.el.append(this.line, this.inside);
  }
  /** The words and fields of its kind. A field that was there stays the same input. */
  face(kind: Kind) {
    if (kind === this.kind) return;
    this.kind = kind;
    const { name, words, asks } = KINDS[kind];
    while (this.fields.length < asks.length) this.fields.push(new Field());
    this.fields.length = asks.length;
    this.name.textContent = words[0] || words[1] || "";
    this.name.title = `${name}: make it another kind of step`;
    this.name.setAttribute("aria-label", this.name.title);
    const parts: HTMLElement[] = [this.grip, this.number];
    words.forEach((w, i) => {
      if (w) parts.push(w === this.name.textContent ? this.name : make("span", "pm-ac-w", w));
      if (this.fields[i]) parts.push(this.fields[i].el);
    });
    this.line.replaceChildren(...parts, this.end);
    this.el.classList.toggle("holds", HOLDS.has(kind));
    this.name.classList.toggle("sign", !words[0]);
  }
}

/** A line of the head: its field, and after it its remark, as a step's: there when it has one, or `//` asks for it. */
class HeadRow {
  el = make("span", "pm-ac-hl");
  field = new Field();
  remark = new Field();
  end = make("span", "pm-ac-rem");
  asked = false;
  constructor(label: string, asks: string) {
    this.field.ask(asks, label);
    this.remark.ask("remark", `${label}: remark`);
    const sign = make("span", "", "▷");
    sign.setAttribute("aria-hidden", "true");
    this.end.append(sign, this.remark.el);
    this.el.append(this.field.el, this.end);
  }
}

/** Which old row each new one is: those that say the same, also in another place, and where they differ, the one with the
 *  caret (`held`: the old, the new) its own and the others in their order. */
function pairs(old: string[], now: string[], held: [number, number]): (number | undefined)[] {
  const out: (number | undefined)[] = [];
  let o = 0,
    n = 0;
  const same = (to: number) => {
      while (o < to) out[n++] = o++;
    },
    between = (oEnd: number, nEnd: number) => {
      while (o < oEnd && n < nEnd) out[n++] = o++;
      o = oEnd;
      n = nEnd;
    };
  for (const h of diff(old, now)) {
    same(h.from);
    const end = n + h.with.length;
    if (held[0] >= o && held[0] < h.to && held[1] >= n && held[1] < end) {
      between(...held);
      same(o + 1);
    }
    between(h.to, end);
  }
  same(old.length);
  const [was, is] = held;
  if (old[was] !== undefined && old[was] === now[is] && out[is] !== was) {
    const other = out.indexOf(was);
    if (other >= 0) out[other] = out[is];
    out[is] = was;
  }
  const free = new Set(old.keys());
  for (const i of out) if (i !== undefined) free.delete(i);
  now.forEach((says, i) => {
    const moved = out[i] === undefined ? [...free].find((k) => old[k] === says) : undefined;
    if (moved === undefined) return;
    out[i] = moved;
    free.delete(moved);
  });
  return out;
}

/** Where the other people in a note write (./peers.ts). */
export const othersIn = new WeakMap<EditorView, readonly { anchor: number; head: number }[]>();

/** The block a card is in. */
export type CardBlock = {
  view: EditorView;
  /** Where its text starts in the note. */
  start: () => number | undefined;
  /** Out of the card: the caret after the block, which is then drawn as on paper. */
  leave: () => void;
};

export class AlgorithmCard {
  dom = make("div", "pm-ac");
  block: CardBlock;
  text = "";
  rows: Row[] = [];
  steps: StepRow[] = [];
  heads: HeadRow[] = [];
  closed = false;
  private label = make("b", "", "Algorithm");
  private io = make("div", "pm-ac-io");
  private list = make("div", "pm-ac-list");
  private add = button("pm-ac-add", "+ step", () =>
    this.pickKind(this.add, undefined, (kind) => this.addIn(null, kind)),
  );
  private menu: Root;
  /** Says where a step has come to. */
  private said = make("span", "pb-said");
  /** Gives up the drag that goes on. */
  private giveUp = () => {};
  /** The step one was last in: the keys under the steps put a new one after it. */
  private last: StepRow | null = null;
  /** The card is drawing: a field that loses the focus by it is not left. */
  private drawing = false;
  /** The field one is in, while the card is drawn. */
  private mine?: Field;
  /** Where an edit of the card puts the caret, while the note takes it. */
  private going: Edit | null = null;
  /** The last change was a click's: what is typed after it is another undo step. */
  private clicked = false;
  /** What the editor was last told of the caret in the field. */
  private told: readonly (number | null)[] = [];
  private listening = new AbortController();

  constructor(block: CardBlock) {
    this.block = block;
    this.dom.contentEditable = "false";
    this.dom.tabIndex = -1;
    this.dom.setAttribute("role", "group");
    const head = make("div", "pm-ac-head"),
      kinds = make("div", "pm-ac-kinds"),
      menu = make("span", "");
    head.append(
      this.label,
      button("key primary sm", "Done", () => this.done()),
    );
    kinds.append(
      make("span", "", "Click, or drag to its place:"),
      ...(Object.keys(KINDS) as Kind[])
        .filter((kind) => kind !== "elif")
        .map((kind) => {
          const key = button("key sm", KINDS[kind].name, () => this.addAt(kind));
          key.addEventListener("pointerdown", (e) => this.drag(e, kind));
          return key;
        }),
    );
    this.said.setAttribute("aria-live", "polite");
    this.list.append(this.add);
    this.dom.append(head, this.io, this.list, kinds, menu, this.said);
    this.menu = createRoot(menu);
    for (const { part, name, asks } of PARTS) {
      const row = new HeadRow(part === "title" ? asks : name, asks);
      row.field.part = part;
      this.heads.push(row);
      if (part === "title") this.label.after(row.el);
      else this.ioLine(name, row);
    }
    const on = { signal: this.listening.signal };
    this.dom.addEventListener("input", (e) => this.input(e as InputEvent), on);
    this.dom.addEventListener("beforeinput", (e) => this.before(e as InputEvent), on);
    this.dom.addEventListener("paste", (e) => this.paste(e), on);
    this.dom.addEventListener("keydown", (e) => this.key(e), on);
    this.dom.addEventListener("compositionstart", (e) => this.composes(e, true), on);
    this.dom.addEventListener("compositionend", (e) => this.composes(e, false), on);
    this.dom.addEventListener("focusin", (e) => this.came(e.target), on);
    // a press between the fields leaves the caret where it is
    this.dom.addEventListener(
      "mousedown",
      (e) => (e.target as Element).closest("input, button, .pop-float") || e.preventDefault(),
      on,
    );
    this.dom.addEventListener("focusout", (e) => this.left(e.target), on);
    document.addEventListener("selectionchange", () => this.mirror(), on);
  }

  destroy() {
    this.drawing = true;
    this.giveUp();
    this.listening.abort();
    this.dom.remove();
    const { menu } = this;
    setTimeout(() => menu.unmount()); // React may be drawing just now
  }

  private ioLine(name: string, row: HeadRow) {
    this.io.append(make("span", "", name), row.el);
  }

  // ---- drawing: the text as it is now, in the rows that are there ----

  private fields(): Field[] {
    return [...this.heads.flatMap((h) => [h.field, h.remark]), ...this.steps.flatMap((s) => [...s.fields, s.remark])];
  }
  private fieldOf(el: unknown): Field | undefined {
    return this.fields().find((f) => f.el === el);
  }
  /** The field one is in. */
  private get focused() {
    return this.fieldOf(document.activeElement);
  }
  private stepOf(f: Field): StepRow | undefined {
    return this.steps.find((s) => s.remark === f || s.fields.includes(f));
  }
  private headOf(f: Field): HeadRow | undefined {
    return this.heads.find((h) => h.remark === f || h.field === f);
  }

  draw(text: string, number: number, closed: boolean) {
    this.drawing = true;
    const had = this.focused,
      on = !had && this.list.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null,
      hadStep = had && this.stepOf(had),
      before = had && {
        kind: hadStep?.kind,
        was: had.was,
        // the editor has the caret where the field has it, and has taken it along with the others' changes
        told: had.el.value === had.seen && this.selected(had).every((n, i) => n === this.told[i]),
      },
      // somebody else took the step away as one typed in it: the last letters are left on another line
      stray = hadStep && !this.going ? strayed(this.text, hadStep.k, text) : null,
      old = stray ? this.steps.filter((s) => s !== hadStep) : this.steps;
    if (stray) queueMicrotask(() => this.text === text && this.clear(stray));
    this.mine = had;
    this.text = text;
    this.closed = closed;
    this.label.textContent = `Algorithm ${number}`;
    this.dom.setAttribute("aria-label", this.label.textContent);
    this.rows = rowsOf(parse(text));
    const at = this.going ?? this.caret(),
      steps = this.rows.flatMap((r, k) => (isStep(r.line) ? [{ row: r, line: r.line, k }] : [])),
      says = steps.map(({ row }) => text.slice(row.from + row.line.indent.length, row.to).trimEnd()),
      kept = pairs(
        old.map((s) => s.says),
        says,
        [hadStep ? old.indexOf(hadStep) : -1, steps.findIndex((s) => s.k === at?.row)],
      ),
      rows = steps.map((_, n) => {
        const i = kept[n];
        return i === undefined ? new StepRow(this) : old[i];
      });
    for (const s of this.steps) if (!rows.includes(s)) s.el.remove();
    this.steps = rows;
    this.drawHead();
    for (const [n, { row, line, k }] of steps.entries()) {
      rows[n].says = says[n];
      this.drawStep(rows[n], row, line, k, n + 1);
    }
    // each step in the list of the one it is inside, in order
    const filled = new Map<HTMLElement, number>();
    for (const [n, { row }] of steps.entries()) {
      const list = rows[steps.findIndex((s) => s.k === row.parent)]?.inside ?? this.list,
        i = filled.get(list) ?? 0,
        { el } = rows[n];
      if (el.parentElement !== list || !el.contains(document.activeElement)) {
        if (list.children[i] !== el) list.insertBefore(el, list.children[i] ?? null);
      } else while (list.children[i] !== el) el.after(list.children[i]); // the one with the focus stays: it would lose it
      filled.set(list, i + 1);
    }
    for (const f of this.fields()) f.el.readOnly = closed;
    for (const b of this.dom.querySelectorAll<HTMLButtonElement>("button:not(.primary)")) b.disabled = closed;
    if (this.last && !rows.includes(this.last)) this.last = null;
    this.drawing = false;
    this.mine = undefined;
    if (this.going) return;
    if (on && on !== document.activeElement) (this.dom.contains(on) ? on : this.dom).focus({ preventScroll: true });
    if (!had || !before) return;
    // somebody else took its line away: what is still being typed for it goes into no other
    if (hadStep ? !rows.includes(hadStep) : !this.headOf(had)) this.dom.focus({ preventScroll: true });
    else if (!had.el.isConnected || (hadStep?.kind !== before.kind && had.was !== before.was)) this.focusHere();
    else if (this.focused !== had || (before.told && had.was !== before.was)) {
      const { anchor, head } = this.block.view.state.selection,
        ends = [this.caret(anchor), this.caret(head)],
        [from, to] = ends.map((p) => (p?.row === had.row && p.field === had.i ? p.caret : null));
      had.el.focus({ preventScroll: true }); // its line may stand somewhere else on the page now
      if (before.told && from !== null && to !== null)
        had.el.setSelectionRange(Math.min(from, to), Math.max(from, to), to < from ? "backward" : "forward");
      else {
        had.el.setSelectionRange(had.el.selectionStart, had.el.selectionEnd);
        queueMicrotask(() => this.mirror()); // the editor's caret stayed where the line was
      }
    }
  }
  private selected = ({ el }: Field) => [el.selectionStart, el.selectionEnd];

  /** The lines of the head, the first of each part in the row it always has; another one gets its own under them. */
  private drawHead() {
    const lines = this.rows.flatMap((r, k) =>
        isStep(r.line) ? [] : [{ part: r.line.part, says: r.line.fields[0], remark: r.line.remark, k }],
      ),
      own = PARTS.map(({ part }) => lines.find((l) => l.part === part)),
      more = lines.filter((l) => !own.includes(l));
    while (this.heads.length > own.length + more.length) {
      const { el } = this.heads.pop()!;
      el.previousSibling!.remove();
      el.remove();
    }
    for (const line of more.slice(this.heads.length - own.length)) {
      const { name, asks } = PARTS.find(({ part }) => part === line.part)!,
        row = new HeadRow(name, asks);
      this.heads.push(row);
      this.ioLine(name, row);
    }
    [...own, ...more].forEach((line, i) => {
      const row = this.heads[i];
      row.field.row = row.remark.row = line?.k ?? -1;
      row.remark.i = 1;
      this.show(row.field, line?.says ?? "");
      this.show(row.remark, line?.remark ?? "");
      this.size(row.remark);
      this.drawRemark(row);
    });
  }

  private drawStep(s: StepRow, row: Row, line: Step, k: number, n: number) {
    s.k = k;
    s.number.textContent = String(n);
    s.grip.setAttribute("aria-label", `Step ${n}: move`);
    s.face(line.kind);
    const { asks } = KINDS[line.kind];
    s.fields.forEach((f, i) => {
      f.row = k;
      f.i = i;
      f.ask(asks[i], `Step ${n}: ${asks[i]}`);
      this.show(f, line.fields[i]);
      this.size(f, line.kind);
    });
    s.remark.row = k;
    s.remark.i = line.fields.length;
    s.remark.ask("remark", `Step ${n}: remark`);
    this.show(s.remark, line.remark);
    this.size(s.remark);
    this.drawRemark(s);
    s.el.classList.toggle("holding", row.end > row.to);
  }
  private drawRemark(s: StepRow | HeadRow) {
    s.end.classList.toggle("on", s.asked || !!s.remark.was || !!s.remark.text);
  }
  private size(f: Field, kind?: Kind) {
    f.fit(kind === "do" ? "360px" : "");
    f.el.classList.toggle("formula", !!kind && kind !== "do" && !!f.el.value && !isWords(f.el.value));
  }

  /** What the note says in a field. In the one that is being typed in, what is not in the note yet (a space at the end, a
   *  word on the way) stays. */
  private show(f: Field, says: string) {
    f.was = says === UNWRITTEN ? "" : says;
    if (f === this.mine && !this.going) f.take();
    else f.set();
  }

  // ---- the caret: in a field, and in the note's text at the same place ----

  /** The editor's caret, as a place in the text's rows. */
  private caret(at = this.block.view.state.selection.head) {
    const start = this.block.start();
    return start === undefined ? null : fieldAt(this.rows, at - start);
  }

  /** The focus into the field where the editor's caret is; a title still to be written is before all of the text. */
  focusHere() {
    const start = this.block.start(),
      { head } = this.block.view.state.selection;
    if (head === start && this.heads[0].field.row < 0) this.focus(this.heads[0].field, 0);
    else this.go(this.caret());
  }
  private go(at: Spot | null) {
    const { step, head, f } = this.at(at),
      row = step ?? head;
    if (row && f === row.remark && !row.asked && !f.was) {
      if (step && !step.fields.length) return step.name.focus({ preventScroll: true }); // an `else`, with nothing to write in
      row.asked = true;
      this.drawRemark(row);
    }
    if (f) this.focus(f, at!.caret);
    else this.add.focus({ preventScroll: true });
  }
  /** The step or the line of the head that a place is in, and the field. */
  private at(at: Spot | null): { step?: StepRow; head?: HeadRow; f?: Field } {
    if (!at) return {};
    const step = this.steps.find((s) => s.k === at.row);
    if (step)
      return { step, f: step.fields[at.field] ?? (at.field > 0 || !step.fields.length ? step.remark : undefined) };
    const head = this.heads.find((h) => h.field.row === at.row);
    return { head, f: at.field ? head?.remark : head?.field };
  }
  private focus(f: Field, caret: number) {
    f.el.focus({ preventScroll: true });
    f.el.setSelectionRange(caret, caret);
    f.el.scrollIntoView({ block: "nearest" });
  }

  /** The caret in the field, given to the editor. */
  private mirror() {
    const f = this.focused,
      start = this.block.start();
    if (!f || this.drawing || this.going || start === undefined) return;
    const { el } = f,
      row = this.rows[f.row],
      from = start + (row ? spansOf(row)[f.i].from : 0),
      at = (n: number | null) => from + Math.min(n ?? 0, f.was.length),
      back = el.selectionDirection === "backward",
      { state } = this.block.view,
      selection = TextSelection.create(
        state.doc,
        at(back ? el.selectionEnd : el.selectionStart),
        at(back ? el.selectionStart : el.selectionEnd),
      );
    if (!selection.eq(state.selection)) this.block.view.dispatch(state.tr.setSelection(selection));
    this.told = this.selected(f);
  }

  /** Where the text from `from` to `to` is on the screen: in its field, or the lines that it goes over. */
  boxes(from: number, to: number): DOMRect[] {
    const [a, b] = [from, to].map((n) => fieldAt(this.rows, n));
    if (!a || !b) return [];
    const { step, head, f } = this.at(a);
    if (a.row === b.row && a.field === b.field) {
      if (f && f.row === a.row && f.el.offsetWidth) return [f.box(a.caret, b.caret)];
      // an `else` has no field, and a remark that says nothing shows none
      const { right, top, height } = (step?.name ?? head?.field.el ?? this.dom).getBoundingClientRect();
      return [new DOMRect(right, top, 0, height)];
    }
    return Array.from({ length: b.row - a.row + 1 }, (_, i) => this.at({ row: a.row + i, field: 0, caret: 0 })).flatMap(
      (at) => (at.step?.line ?? at.f?.el)?.getBoundingClientRect() ?? [],
    );
  }

  // ---- changes of the note ----

  /** Puts changes in the note, and the caret where they leave it. `own`: an undo step of its own (a click). `grip`: the
   *  focus goes to the step's grip, not into its field. */
  private change(changes: readonly Change[], to: Edit | null, own = false, grip = false) {
    const start = this.block.start(),
      { view } = this.block;
    if (start === undefined || this.closed) return;
    if (changes.length) {
      const tr = own || this.clicked ? closeHistory(view.state.tr) : view.state.tr;
      this.clicked = own;
      for (const { from, to: end, insert } of changes)
        if (insert) tr.replaceWith(start + from, start + end, schema.text(insert));
        else tr.delete(start + from, start + end);
      if (to) {
        const text = tr.doc.resolve(start).parent.textContent,
          row = rowsOf(parse(text))[to.row],
          at = row ? spansOf(row)[to.field].from + to.caret : 0;
        tr.setSelection(TextSelection.create(tr.doc, start + at));
      }
      this.going = to;
      view.dispatch(tr);
      this.going = null;
      if (!this.dom.isConnected) return;
    }
    if (!to) return;
    if (grip) return this.steps.find((s) => s.k === to.row)?.grip.focus();
    const f = this.focused;
    // typing goes on where it is: the browser has the caret there already
    if (f && f.row === to.row && f.i === to.field && f.text === f.was && !own) return this.mirror();
    f?.set(); // the word that ends it (`<-`) is not one of its own
    this.go(to);
  }

  /** Takes letters out that nobody meant to stand there: no undo brings them back. */
  private clear({ from, to }: Change) {
    const start = this.block.start(),
      { view } = this.block;
    if (start === undefined || this.closed) return;
    view.dispatch(view.state.tr.delete(start + from, start + to).setMeta("addToHistory", false));
  }

  /** What is in the field when it is left, written as it stands. */
  private keep(f: Field) {
    if (f.text === f.was) return;
    const row = this.rows[f.row];
    if (row) this.change(setField(row, f.i, f.text), null);
    else if (f.part && f.text) this.change(addHead(this.text, f.part, f.text).changes, null);
  }

  private composes(e: Event, on: boolean) {
    const f = this.fieldOf(e.target);
    if (!f) return;
    f.composing = on;
    if (on) return;
    f.take();
    this.input(e);
  }

  /** Typed in a field. */
  private input(e: Event) {
    const f = this.fieldOf(e.target);
    if (!f || (e as InputEvent).isComposing) return; // a character being put together is not one yet
    const { value, selectionStart } = f.el;
    if (!this.rows[f.row]) {
      if (f.part && f.text) this.change(...both(addHead(this.text, f.part, f.text), f.el));
    } else {
      const edit = typed(this.text, f.row, f.i, value, selectionStart ?? value.length);
      if (edit) this.change(edit.changes, edit);
    }
    const step = this.stepOf(f);
    if (step) this.size(f, f === step.remark ? undefined : step.kind);
    else if (this.headOf(f)?.remark === f) this.size(f);
  }

  private paste(e: ClipboardEvent) {
    const f = this.fieldOf(e.target),
      text = e.clipboardData?.getData("text/plain") ?? "";
    if (!f || f.el.readOnly || !/[\r\n]/.test(text)) return;
    e.preventDefault(); // a field is one line: the browser would join the words at the line's end
    f.el.setRangeText(text.replace(/\s*[\r\n]\s*/g, " "), f.el.selectionStart ?? 0, f.el.selectionEnd ?? 0, "end");
    this.input(e);
  }

  /** Undo and redo are the note's, whoever asks for them. */
  private history(command: Command) {
    const f = this.focused,
      grip = this.steps.find((s) => s.grip === document.activeElement),
      { view } = this.block;
    if (f && f.text !== f.was)
      f.set(); // what was on the way is not in the note yet
    else if (!this.closed) command(view.state, view.dispatch);
    if (!this.dom.isConnected) return;
    if (grip && this.steps.includes(grip)) grip.grip.focus();
    else this.focusHere();
  }
  private before(e: InputEvent) {
    if (e.inputType !== "historyUndo" && e.inputType !== "historyRedo") return;
    e.preventDefault();
    this.history(e.inputType === "historyUndo" ? undo : redo);
  }

  private key(e: KeyboardEvent) {
    if (composing(e)) return;
    const f = this.fieldOf(e.target),
      moved = this.steps.find((s) => s.grip === e.target),
      command = e.ctrlKey || e.metaKey,
      key = e.key.toLowerCase();
    if (command && !e.altKey && (key === "z" || (key === "y" && !e.shiftKey))) {
      e.preventDefault();
      this.history(key === "z" && !e.shiftKey ? undo : redo);
    } else if (e.key === "Escape" && !panelOverlayOpen()) {
      e.preventDefault();
      e.stopPropagation();
      this.done();
    } else if (command || e.altKey || e.shiftKey) return;
    else if (moved && e.key.startsWith("Arrow")) {
      e.preventDefault();
      this.move(moved, gapBy(this.text, moved.k, e.key));
    } else if (!f) return;
    else if (e.key === "Enter") {
      e.preventDefault();
      this.enter(f);
    } else if (e.key === "Backspace" && !f.el.value) {
      e.preventDefault();
      this.back(f);
    }
  }

  private enter(f: Field) {
    this.keep(f);
    if (this.stepOf(f)) {
      const edit = entered(this.text, f.row, f.i);
      if (edit) this.change(edit.changes, edit);
      return;
    }
    const next = this.heads[this.heads.indexOf(this.headOf(f)!) + 1]?.field ?? this.steps[0]?.fields[0];
    if (next) this.focus(next, next.el.value.length);
    else if (this.steps[0]) this.go({ row: this.steps[0].k, field: 0, caret: 0 });
    else this.addAt("set");
  }

  /** Backspace in an empty field: a step that says nothing goes, else the caret goes to the field before. */
  private back(f: Field) {
    const head = this.headOf(f);
    if (head?.remark === f) {
      this.keep(f);
      return this.focus(head.field, head.field.el.value.length);
    }
    const step = this.stepOf(f);
    if (!step) return;
    this.keep(f);
    const { line } = this.rows[step.k];
    if ([...step.fields, step.remark].every((x) => !x.text) && isStep(line) && !line.steps.length)
      return this.remove(step);
    const before = step.fields[f.i - 1];
    if (before) this.focus(before, before.el.value.length);
  }

  // ---- the steps ----

  turn(s: StepRow, kind: Kind) {
    const edit = turnStep(this.text, s.k, kind);
    this.change(edit.changes, edit, true);
  }
  remove(s: StepRow) {
    const edit = removeStep(this.text, s.k);
    this.change(edit.changes, edit, true);
  }
  /** A new step at the end of those in `s` (null: of all). */
  addIn(s: StepRow | null, kind: Kind) {
    const edit = addStep(this.text, { in: s?.k ?? -1 }, kind);
    this.change(edit.changes, edit, true);
  }
  /** A new step by the one last worked on. */
  private addAt(kind: Kind) {
    const edit = addStep(this.text, placeFor(this.text, this.last?.k ?? -1, kind), kind);
    this.change(edit.changes, edit, true);
  }
  /** A step goes to another place, and its grip keeps the focus: the next key moves it on. */
  private move(s: StepRow, gap: Gap | null) {
    const start = this.block.start() ?? 0,
      others = (othersIn.get(this.block.view) ?? [])
        .flatMap(({ anchor, head }) => [anchor - start, head - start])
        .filter((at) => at >= 0 && at <= this.text.length),
      edit = gap && moveStep(this.text, s.k, gap, others);
    if (!edit) return;
    this.change(edit.changes, edit, true, true);
    this.said.textContent = `Step ${this.steps.findIndex((x) => x.k === edit.row) + 1} of ${this.steps.length}`;
  }

  /** A press on a step's grip, or on the key of a kind: what is dragged from there goes where the line is. */
  drag(e: PointerEvent, what: StepRow | Kind) {
    if (e.button !== 0 || this.closed) return;
    const step = typeof what === "string" ? null : what,
      at = (k: number) => this.steps.find((s) => s.k === k);
    let up: StepRow[] = [];
    this.giveUp = pressGrip<Gap>(e, this.dom, {
      copy: () => (typeof what === "string" ? KINDS[what].name : this.onPaper(what)),
      places: () => (!step || this.steps.includes(step) ? this.places(step?.k ?? (what as Kind)) : []),
      onLift: (lifted) => {
        if (lifted && step) up = together(this.rows, step.k).flatMap((k) => at(k) ?? []);
        for (const s of up) s.el.classList.toggle("lifted", lifted);
      },
      onDrop: (gap) => {
        if (step) return this.move(step, gap);
        const edit = addStep(this.text, gap, what as Kind);
        this.change(edit.changes, edit, true);
      },
    });
  }
  /** Where a step, or a new one of a kind, can be dropped, and where that is on the screen. */
  private places(what: number | Kind): DropPlace<Gap>[] {
    const at = (k: number) => this.steps.find((s) => s.k === k);
    return gapsFor(this.text, what).map((gap) => {
      const list = at(gap.in)?.inside ?? this.list,
        box = list.getBoundingClientRect(),
        next = at(gap.before)?.el,
        last = this.steps.findLast((s) => s.el.parentElement === list)?.el;
      return {
        at: gap,
        y: next?.getBoundingClientRect().top ?? last?.getBoundingClientRect().bottom ?? box.top + 6,
        left: box.left + INSET,
        right: box.right - (list === this.list ? INSET : 0),
      };
    });
  }
  /** A step's line as it is on paper. */
  private onPaper(s: StepRow): HTMLElement {
    const paper = document.createElement("div"),
      link: AlgorithmLink = (m) => esc(wikiParts(m)?.label ?? m[0]);
    paper.innerHTML = algorithmHtml(this.text, { number: 0, level: 2, link });
    const line = paper.querySelectorAll<HTMLElement>(".algo-text")[this.steps.indexOf(s)];
    if (this.rows[s.k].end > this.rows[s.k].to) line.append(" …");
    return line;
  }

  askRemark(s: StepRow) {
    s.asked = true;
    this.drawRemark(s);
    this.focus(s.remark, s.remark.el.value.length);
  }

  /** The menu of the kinds under a key. */
  pickKind(key: HTMLElement, now: Kind | undefined, pick: (kind: Kind) => void) {
    const close = () => {
      this.menu.render(null);
      if (document.activeElement?.closest(".pop-float")) key.focus();
    };
    this.menu.render(
      <Popover anchor={{ current: key }} label="Kind of step" bare autoFocus onClose={close}>
        <Menu
          label="Kind of step"
          triggerRef={{ current: key }}
          items={(Object.keys(KINDS) as Kind[]).map((kind) => ({
            id: kind,
            label: KINDS[kind].name,
            meta: KINDS[kind].hint,
            ...(now && { checked: kind === now }),
            run: () => {
              if (kind !== now) pick(kind);
            },
          }))}
          onClose={close}
        />
      </Popover>,
    );
  }

  // ---- in and out ----

  private came(el: EventTarget | null) {
    const f = this.fieldOf(el),
      s = f ? this.stepOf(f) : this.steps.find((s) => s.grip === el);
    if (f || s) this.last = s ?? null;
    // a remark one is in stays, also with all of it taken out: what is typed next is still its
    const row = f && (s ?? this.headOf(f));
    if (row && row.remark === f) row.asked = true;
  }
  private left(el: EventTarget | null) {
    const f = this.fieldOf(el);
    if (!f || this.drawing || this.going) return;
    this.keep(f);
    if (f.el.value !== f.was) f.el.value = f.was;
    const row = this.stepOf(f) ?? this.headOf(f);
    if (row?.remark !== f) return;
    row.asked = false;
    this.drawRemark(row);
  }
  done() {
    const f = this.focused;
    if (f) this.keep(f);
    this.block.leave();
  }
}

/** An edit whose caret is where it is in the field. */
const both = (edit: Edit, el: HTMLInputElement): [Change[], Edit] => [
  edit.changes,
  { ...edit, caret: Math.min(el.selectionStart ?? 0, edit.caret) },
];
