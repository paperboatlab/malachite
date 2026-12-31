// A note as slides: where it is cut, what each block is, and where the blocks of a slide go on their own.
import assert from "node:assert/strict";
import { test } from "node:test";
import { blockText, parse } from "../shared/noteDocument.ts";
import {
  arrange,
  blockKey,
  freeSpot,
  type Place,
  problemsOf,
  SLIDE,
  type SlideBlock,
  separated,
  slidesOf,
} from "../shared/slides.ts";

const note = (...blocks: string[]) => parse(`${blocks.join("\n\n")}\n`);
/** Each slide as its blocks' kinds. */
const kinds = (text: string) => slidesOf(parse(text))?.map((s) => s.map((b) => b.kind));

test("a note is cut at its separators", () => {
  assert.deepEqual(kinds("# A\n\n---\n\ntext\n\n---\n\n# B\n"), [["heading"], ["text"], ["heading"]]);
  assert.equal(slidesOf(note("# A", "text")), null, "no separator, no slides");
  // the other ways to write the rule draw the same line in the note
  assert.deepEqual(kinds("a\n\n***\n\nb\n\n___\n\nc\n"), [["text"], ["text"], ["text"]]);
});

test("what only looks like a separator cuts nothing", () => {
  assert.equal(slidesOf(note("A title\n---", "text")), null, "a rule under a line makes it a heading");
  assert.equal(slidesOf(note("```\n---\n```")), null, "in code");
  assert.equal(slidesOf(note("> ---")), null, "in a callout");
  assert.equal(slidesOf(parse("---\ntags: [a]\n---\n\ntext\n")), null, "the front matter's");
});

test("nothing before the first separator or after the last is no slide, nothing between two is an empty one", () => {
  // (a note that opens with `---` opens its front matter, so the first rule here is written `***`)
  assert.deepEqual(kinds("***\n\na\n\n---\n"), [["text"]]);
  assert.deepEqual(kinds("a\n\n---\n\n---\n\nb\n"), [["text"], [], ["text"]]);
  assert.deepEqual(kinds("<!-- draft -->\n\n---\n\na\n"), [["text"]]);
});

test("each block is a heading, a text, a card or a cell", () => {
  const blocks = [
    "## Heading",
    "words with a ![picture](a.png) among them",
    "- one\n- two",
    "> [!note] A callout\n> words",
    "| a |\n| --- |\n| 1 |",
    "$$\nx^2\n$$",
    "```txt\nplain\n```",
    "<div>shown as its text</div>",
    "![[step.pbr]]",
    "![a picture](a.png)",
    "```julia\n1 + 1\n```",
    "1. a list\n\n   ```julia\n   2\n   ```",
  ];
  assert.deepEqual(kinds(`${blocks.join("\n\n")}\n\n---\n`), [
    ["heading", "text", "text", "text", "text", "text", "text", "text", "card", "card", "cell", "text"],
  ]);
});

test("a comment and a link's definition draw nothing", () => {
  const doc = note("see [here][x]", "<!-- not said -->", "[x]: https://example.org", "---", "b");
  assert.deepEqual(
    slidesOf(doc)?.map((s) => s.map((b) => b.at)),
    [[0], [4]],
    "a block keeps its place among the note's blocks",
  );
});

test("asked of a note's text, a separator is where the slides have one", () => {
  const texts = [
    "a\n\n---\n\nb\n",
    "a\r\n\r\n***\r\n",
    "A title\n---\n",
    "```\n---\n```\n",
    "> ---\n",
    "---\ntags: [a]\n---\n\ntext\n",
    "<div>\n---\n</div>\n",
    "a - b - c\n",
  ];
  for (const t of texts) assert.equal(separated(t), slidesOf(parse(t)) !== null, JSON.stringify(t));
  assert.deepEqual(texts.map(separated), [true, true, false, false, false, false, false, false]);
});

// ── where the blocks go ──

const block = (kind: SlideBlock["kind"], at: number): SlideBlock => ({ kind, at, node: parse("x").child(0) });
/** The places of blocks of these kinds, `tall` their rows (1 where not said); as [column, row, width, height]. */
function placed(list: SlideBlock["kind"][], tall: number[] = []) {
  const blocks = list.map(block);
  return arrange(blocks, (b) => tall[b.at] ?? 1).map((p) => p && [p.col, p.row, p.width, p.height]);
}

test("headings alone stand in the middle", () => {
  const places = arrange([block("heading", 0), block("heading", 1)], () => 1);
  assert.deepEqual(places, [
    { col: 0, row: 3, width: 12, height: 1, centred: true },
    { col: 0, row: 4, width: 12, height: 1, centred: true },
  ]);
});

test("text stands under its heading, one block under the other", () => {
  assert.deepEqual(placed(["heading", "text", "text"], [1, 2, 3]), [
    [0, 0, 12, 1],
    [0, 1, 12, 2],
    [0, 3, 12, 3],
  ]);
});

test("one card stands beside the text", () => {
  assert.deepEqual(placed(["heading", "text", "card"], [1, 3]), [
    [0, 0, 12, 1],
    [0, 1, 6, 3],
    [6, 1, 6, 5],
  ]);
  // a cell is as tall as its code and its output
  assert.deepEqual(placed(["heading", "text", "cell"], [1, 1, 3])[2], [6, 1, 6, 3]);
});

test("cards share the width, under the text", () => {
  assert.deepEqual(placed(["heading", "card"]), [
    [0, 0, 12, 1],
    [0, 1, 12, 7],
  ]);
  assert.deepEqual(placed(["text", "card", "cell"], [2]), [
    [0, 0, 12, 2],
    [0, 2, 6, 6],
    [6, 2, 6, 6],
  ]);
});

test("what finds no room is cut short or left out, and the cards keep two rows", () => {
  assert.deepEqual(placed(["text", "text", "text"], [5, 5, 1]), [[0, 0, 12, 5], [0, 5, 12, 3], null]);
  assert.deepEqual(placed(["text", "card", "card"], [9]), [
    [0, 0, 12, 6],
    [0, 6, 6, 2],
    [6, 6, 6, 2],
  ]);
  assert.equal(placed(Array(13).fill("card"))[12], null, "a thirteenth card side by side");
});

test("no two places overlap and none passes the grid", () => {
  const all: SlideBlock["kind"][] = ["heading", "text", "card", "cell"];
  // every slide of up to four blocks, at a few heights
  let lists: SlideBlock["kind"][][] = [[]];
  for (let n = 0; n < 4; n++)
    lists = [...lists, ...lists.filter((l) => l.length === n).flatMap((l) => all.map((k) => [...l, k]))];
  for (const list of lists)
    for (const tall of [1, 3, 9]) {
      const places = arrange(list.map(block), () => tall).filter((p): p is Place => !!p);
      const taken = new Set<string>();
      for (const p of places) {
        const where = `${list.join(" ")} at ${tall}`;
        assert(p.width >= 1 && p.height >= 1 && p.col >= 0 && p.row >= 0, where);
        assert(p.col + p.width <= SLIDE.columns && p.row + p.height <= SLIDE.rows, where);
        for (let x = p.col; x < p.col + p.width; x++)
          for (let y = p.row; y < p.row + p.height; y++) {
            assert(!taken.has(`${x},${y}`), where);
            taken.add(`${x},${y}`);
          }
      }
    }
});

test("the list on the button: what doesn't fit, what isn't there and what is empty, slide by slide", () => {
  const doc = note(
    "# Talk",
    "---",
    "words",
    "![[rig.stl]]",
    "```julia\n1 + 1\n```",
    "---",
    "---",
    "A ![gone](img/gone.png) picture and ![[also gone#Part|words]] and ![web](https://example.org/a.png).",
    "![[runs/lost.pbr]]",
  );
  const there = (target: string) => target === "rig.stl" || target.startsWith("https:");
  // the blocks' places among the note's: 0 the title, 2 the words, 3 the card, 4 the cell
  assert.deepEqual(problemsOf(doc, new Set([2, 3, 4]), there), [
    { slide: 2, at: 2, what: "text" },
    { slide: 2, at: 3, what: "card", name: "rig.stl" },
    { slide: 2, at: 4, what: "cell" },
    { slide: 3, at: 5, what: "empty" },
    { slide: 4, at: 7, what: "missing", name: "gone.png" },
    { slide: 4, at: 7, what: "missing", name: "also gone" },
    { slide: 4, at: 8, what: "missing", name: "lost.pbr" },
  ]);
  assert.deepEqual(
    problemsOf(note("***", "", "---", "b"), new Set(), () => true),
    [{ slide: 1, at: 0, what: "empty" }],
    "an empty slide after the one a leading separator drops",
  );
  assert.deepEqual(
    problemsOf(note("no slides", "![[nowhere]]"), new Set(), () => false),
    [],
  );
  assert.deepEqual(
    problemsOf(note("***", "one", "two", "![[a.png]]", "![[a.png]]"), new Set([1, 2]), () => false),
    [
      { slide: 1, at: 1, what: "text" },
      { slide: 1, at: 3, what: "missing", name: "a.png" },
    ],
    "a line once a slide, going to the first",
  );
});

test("a bullet list and a checklist split into separate slide blocks", () => {
  const mixed = "- bullet\n- points\n- list\n\n- [ ] check\n- [ ] list\n\n1. enumerated\n2. list\n\n---\n";
  const doc = parse(mixed);
  const blocks = slidesOf(doc)![0];
  assert.equal(blocks.length, 3);
  assert.deepEqual(
    blocks.map((b) => [b.kind, b.at, blockKey(b), b.items]),
    [
      ["text", 0, "0", [0, 3]],
      ["text", 0, "0.1", [3, 5]],
      ["text", 1, "1", undefined],
    ],
  );
  assert.deepEqual(
    blocks.map((b) => blockText(b.node, doc.attrs.eol, doc.attrs.orig)),
    ["- bullet\n- points\n- list", "- [ ] check\n- [ ] list", "1. enumerated\n2. list"],
  );

  // switching back and forth without blank lines also splits
  const alt = "- [x] done\n- plain\n- [ ] todo\n\n---\n";
  const altBlocks = slidesOf(parse(alt))![0];
  assert.equal(altBlocks.length, 3);
  assert.deepEqual(altBlocks.map(blockKey), ["0", "0.1", "0.2"]);

  // two plain bullet lists separated by a blank line stay one loose list (as in CommonMark and noteDocument.ts)
  const plainLoose = "- one\n- two\n\n- three\n- four\n\n---\n";
  assert.equal(slidesOf(parse(plainLoose))![0].length, 1);

  // a marked box is just bold text, not a task item
  const boldBox = "- bullet\n- **[ ]** words\n\n---\n";
  assert.equal(slidesOf(parse(boldBox))![0].length, 1);
});

test("freeSpot finds open space for an unplaced block on the 12x8 grid", () => {
  // bottom 3 rows free: takes full width at requested height
  const bottomFree: (Place | null)[] = [
    { col: 0, row: 0, width: 12, height: 1 },
    { col: 0, row: 1, width: 6, height: 4 },
    { col: 6, row: 1, width: 6, height: 4 },
    null,
  ];
  assert.deepEqual(freeSpot(bottomFree, 12, 2), { col: 0, row: 5, width: 12, height: 2 });

  // right side open: shrinks width to fit full requested height
  const rightFree: (Place | null)[] = [{ col: 0, row: 0, width: 7, height: 8 }, null];
  assert.deepEqual(freeSpot(rightFree, 12, 2), { col: 7, row: 0, width: 5, height: 2 });

  // only a 6x1 strip free: prefers readable width over a 1x2 sliver
  const stripAndSliver: (Place | null)[] = [
    { col: 0, row: 0, width: 11, height: 7 },
    { col: 6, row: 7, width: 5, height: 1 },
    null,
  ];
  assert.deepEqual(freeSpot(stripAndSliver, 12, 2), { col: 0, row: 7, width: 6, height: 1 });

  // completely full grid: returns null
  assert.equal(freeSpot([{ col: 0, row: 0, width: 12, height: 8 }], 6, 2), null);
});
