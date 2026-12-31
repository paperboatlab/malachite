// The callout kinds (shared/reader/callouts.ts): aliases, any case, and a note for a kind it doesn't know. Insert
// callout (client/editor/rules.ts) and a mark given back as text, plain: the editor's state alone, no page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { EditorState, TextSelection, type Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { insertCallout } from "../client/editor/rules.ts";
import { CALLOUT_KINDS, calloutKind } from "../shared/reader/callouts.ts";
import { parse, schema, serialize } from "../shared/noteDocument.ts";

test("a callout's type names its kind, an alias too, in any case; an unknown one is a note", () => {
  assert.deepEqual(calloutKind("tip"), { kind: "tip", icon: "lightbulb", role: "accent" });
  assert.equal(calloutKind("HINT").kind, "tip");
  assert.equal(calloutKind("error").kind, "danger");
  assert.equal(calloutKind("fail").role, "danger");
  assert.equal(calloutKind("caution").role, "ink"); // a warning stays in ink: red is only for harm and failure
  assert.equal(calloutKind("whatever").kind, "note");
  const names = CALLOUT_KINDS.flatMap((k) => [k.kind, ...k.aliases]);
  assert.equal(new Set(names).size, names.length, "no alias names two kinds");
});

/** The note `text` after Insert callout, with the caret at the end of the line that reads `from`, or, with `to`, the
 *  text chosen from that line's start to `to`'s end. The caret ends in the first callout made. */
function inserted(text: string, from: string, to?: string) {
  const doc = parse(text);
  const end = (words: string) => {
    let at = 0;
    doc.descendants((n, pos) => {
      if (n.isTextblock && n.textContent === words) at = pos + n.nodeSize - 1;
    });
    assert.ok(at, words);
    return at;
  };
  let state = EditorState.create({
    doc,
    selection: TextSelection.create(doc, to ? end(from) - from.length : end(from), end(to ?? from)),
  });
  const view = {
    get state() {
      return state;
    },
    dispatch: (tr: Transaction) => {
      state = state.apply(tr);
    },
    focus() {},
  } as unknown as EditorView;
  const made = insertCallout(view, null);
  state.doc.check();
  assert.equal(state.selection.from, made[0] + 1);
  const out = serialize(state.doc);
  assert.equal(serialize(parse(out)), out, "written, it reads as the same note");
  return out;
}

test("Insert callout puts one under the line; chosen lines go into it, as Turn into takes them", () => {
  assert.equal(inserted("start\n\nwords\n\nlast\n", "words"), "start\n\nwords\n\n> [!note]\n\nlast\n");
  assert.equal(inserted("one\n\ntwo\n\nthree\n", "two", "three"), "one\n\n> [!note]\n> two\n>\n> three\n");
  assert.equal(
    inserted("- a\n- b\n\n## head\n\n> said\n", "a", "said"),
    "> [!note]\n>\n> - a\n> - b\n>\n> ## head\n\n> [!note]\n> said\n",
  );
  assert.equal(inserted("> [!tip] Old\n\nmore\n", "more"), "> [!tip] Old\n\nmore\n\n> [!note]\n");
  // where no words can go into it: under
  assert.equal(inserted("```js\nx\n```\n", "x"), "```js\nx\n```\n\n> [!note]\n");
  assert.equal(inserted("| A |\n| - |\n| c |\n", "c"), "| A |\n| - |\n| c |\n\n> [!note]\n");
});

test("a mark that is only text at a line's start is written \\[, so it reads as the text it shows", () => {
  const plain = schema.node("doc", null, [schema.node("paragraph", null, schema.text("[!tip] no"))]);
  assert.equal(serialize(plain), "\\[!tip] no\n");
  assert.equal(parse("\\[!tip] no\n").firstChild!.firstChild!.attrs.kind, "escape"); // no callout's mark
  // a mark a file has is written as it was
  for (const text of ["[!tip] no\n", "> [!tip] yes\n", "[!tip](a.md)\n"]) assert.equal(serialize(parse(text)), text);
});
