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

// what YAML gives a meaning, a space, a line end, and characters that end a line for some programs only
const HARD = [
  ...[
    "",
    " ",
    "a, b",
    ",",
    "a,",
    'say "hi"',
    '"',
    "it's",
    "'",
    "''",
    "'q'",
    '"q"',
    "[x]",
    "a [b]",
    "[",
    "]",
    "{x: 1}",
    "}",
  ],
  ...[
    "a: b",
    "a:b",
    ":",
    "a:",
    " lead",
    "trail ",
    "\tt\t",
    "#t",
    "a # b",
    "- d",
    "-",
    "? q",
    "* x",
    "&a",
    "!t",
    "| x",
    "> x",
  ],
  ...[
    "%a",
    "@x",
    "`x`",
    "a\nb",
    "\n",
    "a\r\nb",
    "a\u2028b",
    "a\x85b",
    "\uFEFFa",
    "C:\\new",
    "a\\",
    '\\"',
    "---",
    "caf\u00e9 \u{1F600}",
  ],
];

test("every value is read back as it was written, alone, in a list and in a block list", () => {
  const back = (v: string | string[]) => {
    const props = { before: "x", k: v, after: ["y", "z"] };
    assert.deepEqual(split(join(props, "# Body\n")), { props, body: "# Body\n" }, JSON.stringify(v));
    const block = "---\nbefore: x\nk:\n  - old\nafter: [y, z]\n---\n# Body\n";
    assert.deepEqual(
      split(patch(block, props)),
      { props, body: "# Body\n" },
      `over a block list: ${JSON.stringify(v)}`,
    );
  };
  back([]);
  for (const v of HARD) for (const value of [v, [v], ["one", v, "two"], [v, v]]) back(value);
  // and any mix of them: 3000 values, the same ones each time
  let seed = 7;
  const some = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 3000; i++) {
    const text = () => Array.from({ length: 1 + some(4) }, () => HARD[some(HARD.length)]).join(some(2) ? "" : " ");
    back(some(3) ? Array.from({ length: some(4) }, text) : text());
  }
});

test("a list or a text another tool wrote is read as YAML reads it, and stays as it is written", () => {
  for (const [lines, value] of [
    [`k: ["a, b", 'c, d', e]`, ["a, b", "c, d", "e"]],
    ["k: ['it''s', \"x\\ty\", it's, 5 \" pipe]", ["it's", "x\ty", "it's", '5 " pipe']],
    ['k: [ "" , a, , b, ]', ["", "a", "b"]],
    ["k: [a, [b, c], {d: e, f: g}]", ["a", "[b, c]", "{d: e, f: g}"]],
    ["k: [a, b] # why", ["a", "b"]],
    ['k: "a # b" # why', "a # b"],
    // Python's: its lists wrapped at 80 characters, its letters outside ASCII as escapes
    ["k: [one, two,\n  'three, four']", ["one", "two", "three, four"]],
    ['k: "Caf\\xE9 \\U0001F600 \\u2028\\L\\e"', "Caf\u00e9 \u{1F600} \u2028\u2028\x1b"],
    ['k:\n- "a, b"\n- ""\n-\n- c', ["a, b", "", "c"]],
    // Prettier's long list
    ["k:\n  [\n    one,\n    two,\n  ]", ["one", "two"]],
    // no list, and no escape: text as somebody typed it
    ["k: [x] done", "[x] done"],
    ["k: [a, b", "[a, b"],
    ['k: "C:\\data\\new"', "C:\\data\\new"],
  ] as [string, string | string[]][]) {
    const text = `---\n${lines}\nz: 1\n---\n# T\n`;
    assert.deepEqual(split(text).props, { k: value, z: "1" }, lines);
    assert.equal(patch(text, { k: value, z: "2" }), text.replace("z: 1", "z: 2"), "another property changed");
    assert.equal(patch(text, { k: "new", z: "1" }), "---\nk: new\nz: 1\n---\n# T\n", "all its lines are replaced");
    assert.equal(patch(text, { z: "1" }), "---\nz: 1\n---\n# T\n", "or removed");
  }
});

test("an empty item of a list is no tag", () => {
  assert.deepEqual(parse('---\ntags: ["", "#", "#pump", lab]\n---\n').tags, ["pump", "lab"]);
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

test("a title taken from a heading keeps the words of its inline code", () => {
  const title = (body: string) => parse(body, "file").title;
  assert.equal(title("# The `pbr` command"), "The pbr command");
  assert.equal(title("# `pbr`"), "pbr");
  assert.equal(title("# ``a ` b`` and `c\\d`, a \\` alone and a \\*star\\*"), "a ` b and c\\d, a ` alone and a *star*");
  assert.equal(title("# Saving with `<!-- this -->` <!-- not this -->"), "Saving with <!-- this -->");
  // in code, a link or a tag is still none
  const n = parse("# Links as `[[target]]` and `#tag`", "file");
  assert.equal(n.title, "Links as [[target]] and #tag");
  assert.deepEqual([n.links, n.tags], [[], []]);
});
