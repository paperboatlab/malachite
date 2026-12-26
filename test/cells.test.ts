// The cells the page finds are the server's: one fence scanner and one hash input in shared/cells.ts.
import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { missingIn } from "../client/create.ts";
import { cellAt, fenceAt } from "../shared/cells.ts";
import { cellBlocks, parse as pageOf, schema, serialize } from "../shared/noteDocument.ts";
import { findTables } from "../shared/pipeTable.ts";
import { searchPage } from "../shared/reader/book.ts";
import { headings } from "../shared/reader/content.ts";
import { toctreeLines } from "../shared/reader/contents.ts";
import { cellHash, parse } from "../server/note.ts";

// the page's hash takes the kit's SHA-256, TypeScript that node doesn't strip under node_modules: bundled
const out = path.join(import.meta.dirname, "../node_modules/.cache/cell-hash-test.mjs");
await build({
  entryPoints: [path.join(import.meta.dirname, "../client/cellHash.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: out,
  logLevel: "silent",
});
const { webCellHash } = (await import(pathToFileURL(out).href)) as typeof import("../client/cellHash.ts");

const NOTE = [
  "---",
  "tags: [pump]",
  "---",
  "# Pump",
  "",
  "```julia",
  "x = 1",
  "```",
  "",
  "~~~python",
  "print(1)",
  "```",
  "still the cell",
  "~~~",
  "",
  "```text",
  "not a cell",
  "```",
  "",
  "````py",
  "y = 2",
].join("\n");

test("the page's cell hash is the server's", async () => {
  for (const [lang, code] of [
    ["julia", "x = 1"],
    ["python", "print('é')\n"],
    ["python", ""],
  ] as const)
    assert.equal(await webCellHash(lang, code), cellHash(lang, code));
});

test("a fence closes on a bare fence of its own character, or not at all", () => {
  const lines = ["~~~python", "```", "~~~ not bare", "~~~"];
  assert.deepEqual(fenceAt(lines, 0), { info: "python", close: 3 });
  assert.deepEqual(fenceAt(["```", "a"], 0), { info: "", close: 2 });
  assert.equal(fenceAt(["text"], 0), null);
});

test("a fence closes on one at least as long as its opening, indented by three spaces at most", () => {
  const close = (...lines: string[]) => fenceAt(lines, 0)?.close;
  assert.equal(close("````md", "```", "```` x", "````"), 3);
  assert.equal(close("~~~~", "~~~", "`````", "~~~~~ \r"), 3, "a longer one, with a space and a line end after it");
  assert.equal(close("```", "    ```", "   ```"), 2);
  assert.equal(close("```x``` is code"), undefined, "inline code opens no block");
  assert.deepEqual(fenceAt(["~~~py `x`"], 0), { info: "py", close: 1 });
});

test("an example in a longer fence is code wherever a note is read, and the cell after it is the note's own", () => {
  const example = "# Not the title\n\n```python\nprint(1)\n```\n\n## No heading\n\n[[gone]]\n\n| a |\n|---|\n",
    own = "# Pump\n\n## Run\n\n```python\nprint(2)\n```\n";
  for (const mark of ["````", "~~~~", "`````"]) {
    const body = `${mark}md\n${example}${mark}\n\n${own}`;
    const note = parse(body),
      drawn: string[] = [];
    assert.deepEqual([note.title, note.links, note.cells.map((c) => c.code)], ["Pump", [], ["print(2)"]]);
    pageOf(body).descendants((n) => {
      if (n.type === schema.nodes.code_block && n.attrs.params === "python") drawn.push(n.textContent);
    });
    assert.deepEqual(drawn, ["print(2)"], "the page draws the same cell");
    assert.equal(cellAt(body, body.indexOf("print(1)")), null);
    assert.equal(cellAt(body, body.indexOf("print(2)"))?.code, "print(2)");
    assert.deepEqual(
      headings(body).map((h) => h.text),
      ["Pump", "Run"],
    );
    assert.deepEqual(searchPage("n.md", "Pump", body).headings, ["Run"]);
    assert.deepEqual(findTables(body.split("\n")), []);
    assert.deepEqual(
      missingIn(body, "n.md", () => null),
      [],
    );
    assert.deepEqual(toctreeLines(body.replace("```python\nprint(1)", "```toctree\n[[a]]")), []);
  }
});

test("the cell around a place in the text is the one the server parses there", () => {
  const cells = parse(NOTE).cells;
  assert.deepEqual(
    cells.map((c) => [c.lang, c.code]),
    [
      ["julia", "x = 1"],
      ["python", "print(1)\n```\nstill the cell"],
      ["python", "y = 2"],
    ],
  );
  for (const c of cells) {
    const pos = NOTE.indexOf(c.code) + 1;
    assert.deepEqual(cellAt(NOTE, pos), { lang: c.lang, code: c.code, line: c.line });
  }
  assert.equal(cellAt(NOTE, NOTE.indexOf("not a cell")), null, "a fence of no runtime's language");
  assert.equal(cellAt(NOTE, NOTE.indexOf("# Pump")), null, "outside any fence");
});

test("a cell keeps its hash whatever the note's line endings: the editor counts each as one", async () => {
  const text = NOTE.replace("x = 1", "x = 1\nx + 1"),
    cells = parse(text.replaceAll("\n", "\r\n")).cells;
  assert.deepEqual(
    cells.map((c) => c.hash),
    parse(text).cells.map((c) => c.hash),
  );
  const at = cellAt(text, text.indexOf("x + 1"))!; // as Ctrl Enter in Edit source finds it
  assert.equal(await webCellHash(at.lang, at.code), cells[0].hash);
});

// where a fence stands: the server counts a cell, and the editor offers Run, or neither does
const julia = (indent: string, lead = indent) => `${lead}\`\`\`julia\n${indent}1 + 1\n${indent}\`\`\`\n`;
for (const [where, text, cells] of [
  ["at the start of its line", julia(""), 1],
  ["indented by one to three spaces", [" ", "  ", "   "].map((s) => julia(s)).join("\n"), 0],
  ["in a list", `- step\n\n${julia("  ")}- ${julia("  ", "").trimStart()}`, 0],
  ["in a quote", julia("> "), 0],
] as const)
  test(`a fence ${where}: the editor's cells are the server's`, () => {
    const doc = pageOf(text);
    let fences = 0;
    doc.descendants((n) => {
      if (n.type === schema.nodes.code_block) fences++;
    });
    assert.ok(fences, "the editor reads it as a code block");
    assert.equal(serialize(doc), text);
    assert.equal(parse(text).cells.length, cells, "the server");
    assert.equal(cellBlocks(doc).length, cells, "the editor");
  });

test("the editor asks about the note as it would be written: after front matter, and past what swallows a fence", () => {
  const found = (text: string) => cellBlocks(pageOf(text)).map((at) => pageOf(text).nodeAt(at)?.textContent);
  assert.deepEqual(found(`---\ntags: [pump]\n---\n\n\`\`\`julia\na\n\`\`\`\n\ntext\n\n~~~py\nb\n~~~\n`), ["a", "b"]);
  assert.deepEqual(found("\uFEFF\r\n```julia\r\na\r\n```\r\n"), ["a"]);
  // an indented fence closed at the line's start: to the server that close opens a fence, which takes the next cell
  const stray = "  ```julia\n  a\n```\n\n```julia\nb\n```\n";
  assert.equal(parse(stray).cells.length, 0);
  assert.deepEqual(found(stray), []);
});
