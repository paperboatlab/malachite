import assert from "node:assert/strict";
import { test } from "node:test";
import { cellHash, join, parse, split, withFiles } from "../server/note.ts";
import { moveCard, patch } from "../shared/frontmatter.ts";

test("front matter round-trips: scalars, lists, quotes", () => {
  const props = { id: "n_1", title: "Step: 5 cm", tags: ["tank", "step"], author: "cyyth" };
  const text = join(props, "\n# Body\n");
  assert.equal(text.split("\n")[2], 'title: "Step: 5 cm"');
  assert.deepEqual(split(text), { props, body: "\n# Body\n" });
});

test("a note without front matter is all body", () => {
  assert.deepEqual(split("# Just text\n"), { props: {}, body: "# Just text\n" });
});

test("title, tags, links and cells; code is not scanned for links or tags", () => {
  const n = parse(
    `---
tags: [tank]
---
# Step response

See [[protocol-level-sensor]] and ![[level-loop.pst]], [[pump-check|the pump]] and [[a#section]].
Inline \`[[not-a-link]]\` and #step but not # heading or #12.

\`\`\`julia
x = 1  # [[nope]] #nope
\`\`\`

\`\`\`py
print(2)
\`\`\`

\`\`\`text
plain
\`\`\`
`,
    "step-response",
  );
  assert.equal(n.title, "Step response");
  assert.deepEqual(n.links, ["protocol-level-sensor", "level-loop.pst", "pump-check", "a"]);
  assert.deepEqual(n.tags.sort(), ["step", "tank"]);
  assert.deepEqual(
    n.cells.map((c) => [c.lang, c.code]),
    [
      ["julia", "x = 1  # [[nope]] #nope"],
      ["python", "print(2)"],
    ],
  );
  assert.equal(n.cells[0].hash, cellHash("julia", "x = 1  # [[nope]] #nope"));
});

test("a cell's hash changes with its code and its language", () => {
  assert.notEqual(cellHash("julia", "1"), cellHash("julia", "2"));
  assert.notEqual(cellHash("julia", "1"), cellHash("python", "1"));
});

test("the file name is the title of last resort", () => {
  assert.equal(parse("no heading", "my-note").title, "my-note");
});

test("a cell closes at a bare fence, not at the next opening one; empty cells count", () => {
  const n = parse("```julia\n```\n```python\nx = 1\n```\n");
  assert.deepEqual(
    n.cells.map((c) => [c.lang, c.code, c.line]),
    [
      ["julia", "", 0],
      ["python", "x = 1", 2],
    ],
  );
});

test("a properties edit rewrites only the lines it changes", () => {
  const text = "---\nid: n_1\ncreated: 2026-11-16T09:12:00Z\n# a comment\nstatus: done\ntags: [pump]\n---\n# Pump\n";
  assert.equal(
    patch(text, { id: "n_1", created: "2026-11-16T09:12:00Z", status: "open", tags: ["pump"], due: "2026-12-01" }),
    "---\nid: n_1\ncreated: 2026-11-16T09:12:00Z\n# a comment\nstatus: open\ntags: [pump]\ndue: 2026-12-01\n---\n# Pump\n",
  );
  assert.equal(
    patch(text, { id: "n_1", created: "2026-11-16T09:12:00Z", status: "done" }),
    "---\nid: n_1\ncreated: 2026-11-16T09:12:00Z\n# a comment\nstatus: done\n---\n# Pump\n",
  );
  assert.equal(patch("# Bare\n", { kind: "note" }), "---\nkind: note\n---\n# Bare\n");
});

test("block lists, as Obsidian writes them, are read and stay block lists when edited", () => {
  const text = '---\ntags:\n  - ST\n  - "a: b"\naliases:\n  - orbit\nallias:\n---\n# Flow\n';
  const n = parse(text);
  assert.deepEqual(n.props, { tags: ["ST", "a: b"], aliases: ["orbit"], allias: "" });
  assert.deepEqual(n.tags, ["ST", "a: b"]);
  assert.equal(
    patch(text, { ...n.props, tags: ["ST", "PM"] }),
    "---\ntags:\n  - ST\n  - PM\naliases:\n  - orbit\nallias:\n---\n# Flow\n",
  );
  assert.equal(patch(text, { tags: n.props.tags }), '---\ntags:\n  - ST\n  - "a: b"\n---\n# Flow\n');
});

test("an embedded .jl or .py is a run card: a cell of the file's text, in the note's order (#91)", () => {
  const n = parse(
    "![[models/step.jl]] and ![[fit.py|the fit]]\n```julia\n1\n```\n![[plot.png]] ![[missing.jl]]\n[[models/step.jl]]\n![[models/step.jl]]\n",
  );
  assert.deepEqual(
    n.embeds,
    [
      { target: "models/step.jl", line: 0 },
      { target: "fit.py", line: 0 },
      { target: "missing.jl", line: 4 },
      { target: "models/step.jl", line: 6 },
    ],
    "embeds only, not a plain link or a picture",
  );
  const files: Record<string, string> = { "models/step.jl": "x = 1\n", "fit.py": "print(2)\n" };
  const cells = withFiles(n, (t) => (files[t] !== undefined ? { path: t, text: files[t] } : null));
  assert.deepEqual(
    cells.map((c) => [c.lang, c.file ?? null, c.line]),
    [
      ["julia", "models/step.jl", 0],
      ["python", "fit.py", 0],
      ["julia", null, 1],
    ],
    "a missing file is no card; one embedded twice is one",
  );
  assert.equal(cells[0].code, "x = 1\n");
  assert.equal(cells[0].hash, cellHash("julia", "x = 1\n", "models/step.jl"));
  assert.notEqual(
    cellHash("julia", "x = 1\n", "models/step.jl"),
    cellHash("julia", "x = 1\n", "other.jl"),
    "two files of one text keep their own outputs",
  );
  assert.notEqual(cellHash("julia", "x = 1\n", "models/step.jl"), cellHash("julia", "x = 1\n"));
});

test("a card moved on a board: of a list only the value of the column it leaves changes", () => {
  const moved = (tags: string, from: string, to: string) => {
    const text = (t: string) =>
        `---\n# who looks after it\nid: n_1\n${t}rig:\n  volume: 4\nstatus: open\n---\n# Pump\n`,
      after = moveCard(text(tags), "tags", from, to);
    const [head, tail] = text("\0").split("\0");
    assert.ok(after.startsWith(head) && after.endsWith(tail), `every other line stays:\n${after}`);
    return after.slice(head.length, after.length - tail.length);
  };
  const list = "tags: [pump, urgent, lab]\n";
  assert.equal(moved(list, "pump", "motor"), "tags: [motor, urgent, lab]\n");
  assert.equal(moved("tags:\n  - pump\n  - urgent\n", "pump", "motor"), "tags:\n  - motor\n  - urgent\n");
  assert.equal(moved(list, "pump", "lab"), "tags: [lab, urgent]\n", "a value the list has already stands in it once");
  assert.equal(
    moved('tags: ["#pump", "#lab", rig]\n', "pump", "lab"),
    "tags: [lab, rig]\n",
    "a tag written with its #",
  );
  // to the column for none: the others stay, and with the last one the property goes
  assert.equal(moved(list, "pump", ""), "tags: [urgent, lab]\n");
  assert.equal(moved("tags: [pump]\n", "pump", ""), "");
  // the column's value isn't in the list: a #tag in the words, or somebody else moved the card
  assert.equal(moved(list, "encoder", "motor"), "tags: [motor, pump, urgent, lab]\n");
  assert.equal(moved(list, "encoder", ""), list);
  // from the column for none, and one value that is no list
  assert.equal(moveCard("---\nid: n_1\n---\n", "tags", "", "motor"), "---\nid: n_1\ntags: motor\n---\n");
  assert.equal(moved("tags: []\n", "", "motor"), "tags: [motor]\n");
  assert.equal(moved("tags: pump\n", "pump", "motor"), "tags: motor\n");
  assert.equal(moved("tags: pump\n", "pump", ""), "");
});
