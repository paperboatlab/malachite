// The card an algorithm is written in (malachite#718): a field for each part of a step, drawn from the block's text, which
// stays the only copy. A field is a real input, and what is typed in it changes its own characters in the note at once
// (shared/algorithm.ts says which); the caret in it is the editor's selection too, at the same place in the text, so the
// note's history and the other people in it know where it is. Rows are kept from one drawing to the next: the field one
// types in is never made again.
import { Menu, Popover, panelOverlayOpen } from "@paperboatlab/ui";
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
  HOLDS,
  type HeadPart,
  isStep,
  isWords,
  type Kind,
  parse,
  placeFor,
  type Row,
  removeStep,
  rowsOf,
  setField,
  spansOf,
  type Step,
  turnStep,
  typed,
  UNWRITTEN,
} from "../../shared/algorithm.ts";
import { diff } from "../../shared/diff.ts";
import { schema } from "../../shared/noteDocument.ts";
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

/** An input for a part of a line. `row`: the line's place among the text's (-1: a line of the head that is not there
 *  yet), `i`: the field's in it, after the last one the remark. */
class Field {
  el: HTMLInputElement;
  /** What the note says in it, as last drawn. */
  was = "";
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
    const parts: HTMLElement[] = [this.number];
    words.forEach((w, i) => {
      if (w) parts.push(w === this.name.textContent ? this.name : make("span", "pm-ac-w", w));
      if (this.fields[i]) parts.push(this.fields[i].el);
    });
    this.line.replaceChildren(...parts, this.end);
    this.el.classList.toggle("holds", HOLDS.has(kind));
    this.name.classList.toggle("sign", !words[0]);
  }
}

/** Which old row each new one is: those that say the same, and where they differ, the one with the caret (`held`: the
 *  old, the new) its own and the others in their order. */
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
  return out;
}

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
  heads: Field[] = [];
  closed = false;
  private label = make("b", "", "Algorithm");
  private io = make("div", "pm-ac-io");
  private list = make("div", "pm-ac-list");
  private add = button("pm-ac-add", "+ step", () =>
    this.pickKind(this.add, undefined, (kind) => this.addIn(null, kind)),
  );
  private menu: Root;
  /** The step one was last in: the keys under the steps put a new one after it. */
  private last: StepRow | null = null;
  /** The card is drawing: a field that loses the focus by it is not left. */
  private drawing = false;
  /** Where an edit of the card puts the caret, while the note takes it. */
  private going: Edit | null = null;
  /** The last change was a click's: what is typed after it is another undo step. */
  private clicked = false;
  private listening = new AbortController();

  constructor(block: CardBlock) {
    this.block = block;
    this.dom.contentEditable = "false";
    this.dom.setAttribute("role", "group");
    const head = make("div", "pm-ac-head"),
      kinds = make("div", "pm-ac-kinds"),
      menu = make("span", "");
    head.append(
      this.label,
      button("key primary sm", "Done", () => this.done()),
    );
    kinds.append(
      make("span", "", "A new step:"),
      ...(Object.keys(KINDS) as Kind[])
        .filter((kind) => kind !== "elif")
        .map((kind) => button("key sm", KINDS[kind].name, () => this.addAt(kind))),
    );
    this.list.append(this.add);
    this.dom.append(head, this.io, this.list, kinds, menu);
    this.menu = createRoot(menu);
    for (const { part, name, asks } of PARTS) {
      const f = new Field();
      f.part = part;
      f.ask(asks, part === "title" ? asks : name);
      this.heads.push(f);
      if (part === "title") this.label.after(f.el);
      else this.io.append(make("span", "", name), f.el);
    }
    const on = { signal: this.listening.signal };
    this.dom.addEventListener("input", (e) => this.input(e as InputEvent), on);
    this.dom.addEventListener("beforeinput", (e) => this.before(e as InputEvent), on);
    this.dom.addEventListener("paste", (e) => this.paste(e), on);
    this.dom.addEventListener("keydown", (e) => this.key(e), on);
    this.dom.addEventListener("compositionend", (e) => this.input(e), on);
    this.dom.addEventListener("focusin", (e) => this.came(e.target), on);
    this.dom.addEventListener("focusout", (e) => this.left(e.target), on);
    document.addEventListener("selectionchange", () => this.mirror(), on);
  }

  destroy() {
    this.drawing = true;
    this.listening.abort();
    this.dom.remove();
    const { menu } = this;
    setTimeout(() => menu.unmount()); // React may be drawing just now
  }

  // ---- drawing: the text as it is now, in the rows that are there ----

  private fields(): Field[] {
    return [...this.heads, ...this.steps.flatMap((s) => [...s.fields, s.remark])];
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

  draw(text: string, number: number, closed: boolean) {
    this.drawing = true;
    const had = this.focused,
      hadStep = had && this.stepOf(had),
      hadAt = had && ([had.el.value, had.el.selectionStart, had.el.selectionEnd] as const);
    this.text = text;
    this.closed = closed;
    this.label.textContent = `Algorithm ${number}`;
    this.dom.setAttribute("aria-label", this.label.textContent);
    this.rows = rowsOf(parse(text));
    const at = this.going ?? this.caret(),
      steps = this.rows.flatMap((r, k) => (isStep(r.line) ? [{ row: r, line: r.line, k }] : [])),
      says = steps.map(({ row }) => text.slice(row.from + row.line.indent.length, row.to).trimEnd()),
      kept = pairs(
        this.steps.map((s) => s.says),
        says,
        [hadStep ? this.steps.indexOf(hadStep) : -1, steps.findIndex((s) => s.k === at?.row)],
      ),
      rows = steps.map((_, n) => {
        const i = kept[n];
        return i === undefined ? new StepRow(this) : this.steps[i];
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
        i = filled.get(list) ?? 0;
      if (list.children[i] !== rows[n].el) list.insertBefore(rows[n].el, list.children[i] ?? null);
      filled.set(list, i + 1);
    }
    for (const f of this.fields()) f.el.readOnly = closed;
    for (const b of this.dom.querySelectorAll<HTMLButtonElement>("button:not(.primary)")) b.disabled = closed;
    if (this.last && !rows.includes(this.last)) this.last = null;
    this.drawing = false;
    if (!had || this.going || this.focused === had) return;
    // its line stands somewhere else on the page now, or has gone
    if (had.el.isConnected && had.el.value === hadAt![0]) {
      had.el.focus({ preventScroll: true });
      had.el.setSelectionRange(hadAt![1], hadAt![2]);
    } else this.focusHere();
  }

  /** The lines of the head, the first of each part in the field it always has; another one gets its own under them. */
  private drawHead() {
    const lines = this.rows.flatMap((r, k) =>
        isStep(r.line) ? [] : [{ part: r.line.part, says: r.line.fields[0], k }],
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
        f = new Field();
      f.ask(asks, name);
      this.heads.push(f);
      this.io.append(make("span", "", name), f.el);
    }
    [...own, ...more].forEach((line, i) => {
      this.heads[i].row = line?.k ?? -1;
      this.show(this.heads[i], line?.says ?? "");
    });
  }

  private drawStep(s: StepRow, row: Row, line: Step, k: number, n: number) {
    s.k = k;
    s.number.textContent = String(n);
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
  private drawRemark(s: StepRow) {
    s.end.classList.toggle("on", s.asked || !!s.remark.was || !!s.remark.text);
  }
  private size(f: Field, kind?: Kind) {
    f.fit(kind === "do" ? "360px" : "");
    f.el.classList.toggle("formula", !!kind && kind !== "do" && !!f.el.value && !isWords(f.el.value));
  }

  /** What the note says in a field. In the one that is being typed in, what is not in the note yet (a space at the end, a
   *  word on the way) stays as long as the note says the same. */
  private show(f: Field, says: string) {
    const said = says === UNWRITTEN ? "" : says,
      mine = document.activeElement === f.el;
    if (mine && (said === f.was || said === f.text)) {
      f.was = said;
      return;
    }
    f.was = said;
    if (f.el.value === said) return;
    f.el.value = said;
    const at = mine && !this.going && this.caret();
    if (at && at.row === f.row && at.field === f.i) f.el.setSelectionRange(at.caret, at.caret);
  }

  // ---- the caret: in a field, and in the note's text at the same place ----

  /** The editor's caret, as a place in the text's rows. */
  private caret() {
    const start = this.block.start();
    return start === undefined ? null : fieldAt(this.rows, this.block.view.state.selection.head - start);
  }

  /** The focus into the field where the editor's caret is; a title still to be written is before all of the text. */
  focusHere() {
    const start = this.block.start(),
      { head } = this.block.view.state.selection;
    if (head === start && this.heads[0].row < 0) this.focus(this.heads[0], 0);
    else this.go(this.caret());
  }
  private go(at: { row: number; field: number; caret: number } | null) {
    const step = this.steps.find((s) => s.k === at?.row),
      f = step
        ? (step.fields[at!.field] ?? (at!.field > 0 || !step.fields.length ? step.remark : undefined))
        : this.heads.find((h) => h.row === at?.row);
    if (step && f === step.remark && !step.asked && !f.was) {
      if (!step.fields.length) return step.name.focus({ preventScroll: true }); // an `else`, with nothing to write in
      step.asked = true;
      this.drawRemark(step);
    }
    if (f) this.focus(f, at!.caret);
    else this.add.focus({ preventScroll: true });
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
  }

  // ---- changes of the note ----

  /** Puts changes in the note, and the caret where they leave it. `own`: an undo step of its own (a click). */
  private change(changes: readonly Change[], to: Edit | null, own = false) {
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
    const f = this.focused;
    // typing goes on where it is: the browser has the caret there already
    if (f && f.row === to.row && f.i === to.field && f.text === f.was && !own) return this.mirror();
    this.go(to);
  }

  /** What is in the field when it is left, written as it stands. */
  private keep(f: Field) {
    if (f.text === f.was) return;
    const row = this.rows[f.row];
    if (row) this.change(setField(row, f.i, f.text), null);
    else if (f.part && f.text) this.change(addHead(this.text, f.part, f.text).changes, null);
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
      { view } = this.block;
    if (f && f.text !== f.was)
      f.el.value = f.was; // what was on the way is not in the note yet
    else if (!this.closed) command(view.state, view.dispatch);
    if (this.dom.isConnected) this.focusHere();
  }
  private before(e: InputEvent) {
    if (e.inputType !== "historyUndo" && e.inputType !== "historyRedo") return;
    e.preventDefault();
    this.history(e.inputType === "historyUndo" ? undo : redo);
  }

  private key(e: KeyboardEvent) {
    if (e.isComposing) return;
    const f = this.fieldOf(e.target),
      command = e.ctrlKey || e.metaKey,
      key = e.key.toLowerCase();
    if (command && !e.altKey && (key === "z" || (key === "y" && !e.shiftKey))) {
      e.preventDefault();
      this.history(key === "z" && !e.shiftKey ? undo : redo);
    } else if (e.key === "Escape" && !panelOverlayOpen()) {
      e.preventDefault();
      e.stopPropagation();
      this.done();
    } else if (!f || command || e.altKey || e.shiftKey) return;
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
    const next = this.heads[this.heads.indexOf(f) + 1] ?? this.steps[0]?.fields[0];
    if (next) this.focus(next, next.el.value.length);
    else if (this.steps[0]) this.go({ row: this.steps[0].k, field: 0, caret: 0 });
    else this.addAt("set");
  }

  /** Backspace in an empty field: a step that says nothing goes, else the caret goes to the field before. */
  private back(f: Field) {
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
    const f = this.fieldOf(el);
    if (f) this.last = this.stepOf(f) ?? null;
  }
  private left(el: EventTarget | null) {
    const f = this.fieldOf(el);
    if (!f || this.drawing || this.going) return;
    this.keep(f);
    if (f.el.value !== f.was) f.el.value = f.was;
    const step = this.stepOf(f);
    if (step?.remark !== f) return;
    step.asked = false;
    this.drawRemark(step);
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
