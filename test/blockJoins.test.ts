// Two blocks made one, or one put under another, with Backspace or Delete: what is saved reads back as what the editor
// shows (malachite#934). Every pair of block kinds, side by side and in lists and quotes, joined by the editor's own
// keys on a state (as todoKeys.test.ts), written, read again and compared. Then the two notes of the issue in a browser,
// which needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Node } from "prosemirror-model";
import { EditorState, TextSelection, type Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { plugins } from "../client/editor/rules.ts";
import { parse, serialize } from "../shared/noteDocument.ts";
import { HOME, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const mac = process.platform === "darwin"; // ProseMirror's Mod is Cmd there, as in the app

/** `state` after `keys`: a key (Backspace, Mod-z) goes to the editor's keymap, one character is typed. */
const press = (state: EditorState, ...keys: string[]) => {
  let now = state;
  const view = {
    get state() {
      return now;
    },
    dispatch: (tr: Transaction) => {
      now = now.apply(tr);
    },
    composing: false,
    endOfTextblock: (dir: string) => {
      const { $head } = now.selection;
      return dir === "forward" ? $head.parentOffset === $head.parent.content.size : $head.parentOffset === 0;
    },
  } as unknown as EditorView;
  for (const key of keys) {
    if (key.length === 1) {
      const { from, to } = now.selection;
      const typed = now.plugins.some((p) => p.props.handleTextInput?.call(p, view, from, to, key, () => now.tr));
      if (!typed) view.dispatch(now.tr.insertText(key, from, to));
      continue;
    }
    const mod = key.startsWith("Mod-");
    const event = {
      type: "keydown",
      key: mod ? key.slice(4) : key,
      keyCode: 0,
      ctrlKey: mod && !mac,
      metaKey: mod && mac,
      altKey: false,
      shiftKey: false,
    } as unknown as KeyboardEvent;
    now.plugins.some((p) => p.props.handleKeyDown?.call(p, view, event));
  }
  return now;
};

const open = (text: string, at: number) => {
  const doc = parse(text);
  return EditorState.create({ doc, plugins: plugins(), selection: TextSelection.create(doc, at) });
};
/** The state of `text` with the caret at the start of the first line that says `words`, or at its end. */
const caret = (text: string, words: string, end = false) => {
  let at = -1;
  parse(text).descendants((n, pos) => {
    if (at < 0 && n.isTextblock && n.textContent.includes(words)) at = pos + 1 + (end ? n.content.size : 0);
    return at < 0;
  });
  assert.ok(at >= 0, words);
  return open(text, at);
};

/** A line's words as drawn: a break is a new line, a link or a formula itself, a mark's name before its words. */
const line = (block: Node) => {
  const runs: [string, string][] = [];
  block.forEach((n) => {
    let words = n.text ?? "";
    if (n.type.name === "lit")
      words = n.attrs.kind === "break" ? "\n" : n.attrs.kind === "escape" ? n.attrs.src.slice(1) : `⟨${n.attrs.src}⟩`;
    else if (n.type.name === "hard_break") words = "\n";
    else if (!n.isText) words = `⟨${n.type.name} ${n.attrs.src}⟩`;
    const marks = n.marks.map((m) => `${m.type.name} ${m.attrs.href ?? ""}`).join();
    if (runs.at(-1)?.[1] === marks) runs.at(-1)![0] += words;
    else runs.push([words, marks]);
  });
  return (
    runs
      .map(([words, marks]) => (marks ? `‹${marks}|${words}›` : words))
      .join("")
      .replace(/[ \t]*\n[ \t]*/g, "⏎")
      .trim()
      // the space after a to-do's box is the writer's: beside the box it shows as none
      .replace(/^(⟨\[[ x]\]⟩) ?/, "$1 ")
  );
};
/** What the editor shows of `node`, as text. What looks the same is the same: a tight and a loose list, two bulleted
 *  lists of one marker side by side and one, a picture alone on a line as a block or as a line. */
const shown = (node: Node): string => {
  const name = node.type.name;
  if (name === "paragraph") {
    const only = node.childCount === 1 && /^!\[\[(.*)\]\]$/.exec(node.firstChild!.attrs.src ?? "");
    return only ? `embed ${only[1]}` : `p(${line(node)})`;
  }
  if (name === "embed") return `embed ${node.attrs.target}`;
  if (node.isTextblock)
    return `${name}${node.attrs.level ?? ""}(${node.type.spec.code ? node.textContent : line(node)})`;
  if (node.isAtom) return `${name}(${node.attrs.src ?? ""})`;
  const inside: string[] = [];
  let last: Node | null = null;
  node.forEach((child) => {
    if (child.type.name === "paragraph" && !child.content.size) return; // an empty line is written as nothing
    const said = shown(child);
    if (last?.type.name === "bullet_list" && child.type === last.type && child.attrs.bullet === last.attrs.bullet)
      inside.push(`${inside.pop()!.slice(0, -1)} ${said.slice(said.indexOf("{") + 1)}`);
    else inside.push(said);
    last = child;
  });
  return `${name}${name === "ordered_list" ? node.attrs.order : ""}{${inside.join(" ")}}`;
};

const BLOCKS: Record<string, string> = {
  paragraph: "para",
  "two lines": "one\ntwo",
  "a hard break": "one\\\ntwo",
  "heading 1": "# Head",
  "heading 3": "### Head",
  "heading of two lines": "one\ntwo\n===",
  "bulleted list": "- a\n- b",
  "loose list": "- a\n\n- b",
  "numbered list": "1. a\n2. b",
  "to-dos": "- [ ] a\n- [x] b",
  "nested list": "- a\n  - b",
  quote: "> q",
  "quote of two paragraphs": "> q\n>\n> r",
  callout: "> [!note]\n> body",
  code: "```\ncc\ndd\n```",
  formula: "$$\nx\n$$",
  separator: "---",
  table: "| a |\n| - |\n| 1 |",
  picture: "![[pic.png]]",
  html: "<div>x</div>",
  marks: "**b** and `c`",
  links: "see [[n]] and $y$",
};

const indent = (text: string, by: string) => text.replace(/\n(?!\n|$)/g, `\n${by}`);
const quoted = (text: string) =>
  text
    .split("\n")
    .map((l) => (l ? `> ${l}` : ">"))
    .join("\n");
const item = (text: string) => `- ${indent(text, "  ")}`;

/** The blocks that are words, which a to-do's own line can hold. */
const WORDS = new Set(["paragraph", "two lines", "a hard break", "marks", "links", "picture"]);

/** Where the two blocks stand. */
const PLACES: Record<string, (a: string, b: string) => string> = {
  "with an empty line between": (a, b) => `${a}\n\n${b}\n`,
  "one under the other": (a, b) => `${a}\n${b}\n`,
  "in an item of a loose list": (a, b) => `- x\n\n  ${indent(a, "  ")}\n\n  ${indent(b, "  ")}\n`,
  "in an item of a tight list": (a, b) => `- x\n  ${indent(a, "  ")}\n  ${indent(b, "  ")}\n`,
  "first in an item": (a, b) => `${item(a)}\n  ${indent(b, "  ")}\n- z\n`,
  "first in an item of a loose list": (a, b) => `${item(a)}\n\n  ${indent(b, "  ")}\n\n- z\n`,
  "under a to-do": (a, b) => `- [ ] ${indent(a, "  ")}\n  ${indent(b, "  ")}\n- [ ] z\n`,
  "in a quote": (a, b) => `${quoted(`${a}\n\n${b}`)}\n`,
  "in a quote, one under the other": (a, b) => `${quoted(`${a}\n${b}`)}\n`,
  "a quote, then a block": (a, b) => `${quoted(a)}\n\n${b}\n`,
  "a block, then a quote": (a, b) => `${a}\n\n${quoted(b)}\n`,
  "a list item, then a block": (a, b) => `${item(a)}\n\n${b}\n`,
  "a block, then a list item": (a, b) => `${a}\n\n${item(b)}\n`,
  "two list items": (a, b) => `${item(a)}\n${item(b)}\n`,
  "two numbered items": (a, b) => `1. ${indent(a, "   ")}\n2. ${indent(b, "   ")}\n`,
};

/** A line of a paragraph that would open a block of its own: the note had it as words only for its indent, and written
 *  again it has another. The notes made here that say one are not the two blocks they were meant to be. */
const stray = (doc: Node) => {
  let found = false;
  doc.descendants((n) => {
    if (n.type.name === "paragraph")
      found ||= line(n)
        .split("⏎")
        .slice(1)
        .some((l) => /^([|=>#]|```|-{3}|[-*+] )/.test(l));
    return !found;
  });
  return found;
};

test("every pair of block kinds, joined with Backspace or Delete, reads back as it shows", () => {
  const wrong: string[] = [];
  let joins = 0;
  for (const [place, make] of Object.entries(PLACES))
    for (const [first, a] of Object.entries(BLOCKS))
      for (const [second, b] of Object.entries(BLOCKS)) {
        const text = make(a, b),
          doc = parse(text);
        if (stray(doc) || (place === "under a to-do" && !WORDS.has(first))) continue;
        const ends: [string, number][] = [];
        doc.descendants((n, pos) => {
          if (n.isTextblock) ends.push(["Backspace", pos + 1], ["Delete", pos + 1 + n.content.size]);
          return !n.isTextblock;
        });
        for (const [key, at] of ends) {
          let state = open(text, at);
          // three presses: a second one deletes what the first one selected, and its neighbours meet
          for (let n = 1; n <= 3; n++) {
            const before = state.doc;
            state = press(state, key);
            if (state.doc.eq(before)) continue;
            joins++;
            const saved = serialize(state.doc),
              now = shown(state.doc),
              read = shown(parse(saved));
            if (now === read) continue;
            wrong.push(`${first} and ${second}, ${place}, ${key} at ${at}, press ${n}: ${JSON.stringify(text)} saved
  ${JSON.stringify(saved)}\n  shows ${now}\n  reads ${read}`);
            break;
          }
        }
      }
  assert.equal(
    wrong.length,
    0,
    `${wrong.length} of ${joins} joins read back otherwise:\n${wrong.slice(0, 12).join("\n")}`,
  );
  assert.ok(joins > 10_000, `${joins} joins`);
});

const after = (state: EditorState, ...keys: string[]) => serialize(press(state, ...keys).doc);

test("a heading that takes a line of two is one line, and code joined up in a list item leaves the next line apart", () => {
  // the two notes of malachite#934
  assert.equal(after(caret("# Head\n\none\ntwo\n", "one"), "Backspace"), "# Headone two\n");
  assert.equal(after(caret("- para\n  ```js\n  code\n  ```\n  more\n", "code"), "Backspace"), "- paracode\n\n  more\n");
  // the same by Delete, with hard breaks, in a quote, under a to-do
  assert.equal(after(caret("# Head\n\none\ntwo\n", "Head", true), "Delete"), "# Headone two\n");
  assert.equal(after(caret("## Head\n\none\\\ntwo  \nthree\n", "one"), "Backspace"), "## Headone two three\n");
  // in a quote, the code selected and deleted: the two lines that meet stay two
  assert.equal(after(caret("> q\n> ```\n> cc\n> ```\n> more\n", "q", true), "Delete", "Delete"), "> q\n>\n> more\n");
  assert.equal(after(caret("- [ ] do\n  ```\n  cc\n  ```\n  more\n", "cc"), "Backspace"), "- [ ] docc\n\n  more\n");
  // one Ctrl Z gives the two lines back
  const two = "# Head\n\none\ntwo\n";
  assert.equal(after(press(caret(two, "one"), "Backspace"), "Mod-z"), two);
});

test("what a join or an edit puts one under the other stays apart in the file", () => {
  assert.equal(after(caret("a\n# Head\n", "Head"), "Backspace"), "a\n\nHead\n");
  // two paragraphs of a quote in a tight list, the list written again
  assert.equal(after(caret("- a\n  > q\n  >\n  > r\n- b\n", "b", true), "!"), "- a\n\n  > q\n  >\n  > r\n- b!\n");
  // a heading of two lines in a list, the list written again: still one heading
  assert.equal(after(caret("- one\n  two\n  ===\n- b\n", "b", true), "!"), "- one\n  two\n  ===\n\n- b!\n");
  // the first item of a numbered list goes: the next keeps the number it shows
  assert.equal(after(caret("1. ```\n   cc\n   ```\n2. para\n", "para"), "Backspace", "Backspace"), "1. para\n");
  // an item that starts with a rule is no rule of the note
  assert.equal(after(caret("- - a\n  - b\n  ---\n- z\n", "a"), "Backspace"), "- a\n\n  - b\n\n- ___\n\n- z\n");
});

test("`# ` before a paragraph of two lines makes one line of them, and Backspace gives both back", () => {
  const state = press(caret("one\ntwo\n", "one"), "#", " ");
  assert.equal(serialize(state.doc), "# one two\n");
  assert.equal(after(state, "Backspace"), "\\# one\ntwo\n");
});

test("in a browser: the two notes of malachite#934 look the same opened again", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-joins-");
  const hub = path.join(tmp, "hub"),
    file = path.join(hub, "notes", "t.md");
  makeHub(hub, { id: "h_joinstest", name: "joins" });
  fs.mkdirSync(path.join(hub, "notes"));
  fs.writeFileSync(file, "Start.\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1000, height: 800 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const doc = page.locator(".pm-doc");
    const load = async (text?: string) => {
      await page.goto("about:blank");
      if (text !== undefined) fs.writeFileSync(file, text);
      await page.goto(`${url}?open=notes/t.md&mode=blocks`);
      await doc.locator("h1, p").first().waitFor();
    };
    /** The blocks drawn and the lines of each, as they stand on the page. */
    const drawn = () =>
      doc.evaluate((d) => [...d.querySelectorAll("h1, p, li")].map((e) => `${e.tagName} ${e.textContent}`));
    for (const [before, words, saved] of [
      ["# Head\n\none\ntwo\n", "one", "# Headone two\n"],
      ["- para\n  ```js\n  code\n  ```\n  more\n", "code", "- paracode\n\n  more\n"],
    ]) {
      await load(before);
      await doc.getByText(words).first().click();
      await page.waitForTimeout(250); // ProseMirror undoes a jump to the note's start within 200 ms of the focus
      await page.keyboard.press(HOME);
      await page.keyboard.press("Backspace");
      await waitForFile(file, saved);
      const then = await drawn();
      await load();
      assert.deepEqual(await drawn(), then, saved);
      assert.deepEqual(errors, []);
    }
  } finally {
    await close();
  }
});
