// Turn into on the blocks that are chosen (client/editor/rules.ts): every line in them becomes the kind, a list stays
// one list, and what holds no lines (code) stays as it is. Plain: the editor's state alone, no page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { EditorState, type Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { blockKinds } from "../client/editor/blocks.ts";
import { turnBlocks } from "../client/editor/rules.ts";
import { parse, serialize } from "../shared/noteDocument.ts";

/** The note `text` once its blocks `first` to `last` are turned into `kind`, and the blocks that end up chosen. */
function turned(text: string, first: number, last: number, kind: string) {
  let state = EditorState.create({ doc: parse(text) });
  const view = {
    get state() {
      return state;
    },
    dispatch: (tr: Transaction) => {
      state = state.apply(tr);
    },
    focus() {},
  } as unknown as EditorView;
  const at: number[] = [];
  state.doc.forEach((n, pos) => at.push(pos, pos + n.nodeSize));
  const from = at[2 * first],
    to = turnBlocks(view, from, at[2 * last + 1], blockKinds().find((k) => k.id === kind)!);
  state.doc.check();
  let chosen = 0;
  state.doc.nodesBetween(from, to, () => {
    chosen++;
    return false;
  });
  const out = serialize(state.doc);
  assert.equal(serialize(parse(out)), out, "written, it reads as the same note");
  return { out, chosen };
}

const NOTE =
  "one\n\ntwo\n\n- a\n- b\n  - c\n\n> q1\n>\n> q2\n\n```python\n1\n```\n\n## Head\n\n- [ ] do\n- [x] done\n\nlast\n";
const code = "```python\n1\n```\n";
for (const [kind, chosen, want] of [
  ["text", 11, `one\n\ntwo\n\na\n\nb\n\nc\n\nq1\n\nq2\n\n${code}\nHead\n\ndo\n\ndone\n\nlast\n`],
  [
    "h2",
    11,
    `## one\n\n## two\n\n## a\n\n## b\n\n## c\n\n## q1\n\n## q2\n\n${code}\n## Head\n\n## do\n\n## done\n\nlast\n`,
  ],
  ["ul", 3, `- one\n- two\n- a\n- b\n  - c\n- q1\n- q2\n\n${code}\n- Head\n- do\n- done\n\nlast\n`],
  ["ol", 3, `1. one\n2. two\n3. a\n4. b\n   - c\n5. q1\n6. q2\n\n${code}\n1. Head\n2. do\n3. done\n\nlast\n`],
  [
    "todo",
    3,
    `- [ ] one\n- [ ] two\n- [ ] a\n- [ ] b\n  - c\n- [ ] q1\n- [ ] q2\n\n${code}\n- [ ] Head\n- [ ] do\n- [x] done\n\nlast\n`,
  ],
  [
    "quote",
    4,
    `> one\n>\n> two\n>\n> - a\n> - b\n>   - c\n\n> q1\n>\n> q2\n\n${code}\n> ## Head\n>\n> - [ ] do\n> - [x] done\n\nlast\n`,
  ],
] as const)
  test(`every chosen block becomes the kind, code among them stays: ${kind}`, () => {
    const t = turned(NOTE, 0, 6, kind);
    assert.equal(t.out, want);
    assert.equal(t.chosen, chosen);
  });

test("a block alone: the whole list, or the one line", () => {
  assert.equal(turned("- a\n- b\n\nend\n", 0, 0, "ol").out, "1. a\n2. b\n\nend\n");
  assert.equal(turned("* a\n* b\n\nend\n", 0, 0, "todo").out, "* [ ] a\n* [ ] b\n\nend\n");
  assert.equal(turned("one\n\ntwo\n", 1, 1, "h1").out, "one\n\n# two\n");
});
