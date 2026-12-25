// The quick diagram's file: a .diagram.svg written and read back byte for byte, its metadata one
// line per shape, its own style following the reader's dark mode; a shape's height follows its text; align and
// distribute; a Mermaid flowchart converted; the next free name beside the note.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { chromium, type Page } from "playwright-core";
import {
  GRID,
  SIZE,
  align,
  diagramPath,
  distribute,
  fromMermaid,
  fromSvg,
  heightFor,
  routes,
  textWidth,
  toSvg,
  wrap,
  type Diagram,
} from "../shared/diagram.ts";
import { chrome, makeHub, skip, startApp, tempDir } from "./browser.ts";

// the heights are the ones the text needs: a decision with three lines is taller than one with one
const D: Diagram = {
  shapes: [
    { id: "n1", kind: "box", x: 0, y: 0, w: 120, h: 44, text: "Zero check" },
    { id: "n2", kind: "dec", x: 200, y: 64, w: 128, h: 128, text: "Overshoot under 10 % & <ok>?" },
    { id: "n3", kind: "label", x: 0, y: 160, w: 110, h: 28, text: 'a "note"' },
  ],
  arrows: [
    { from: "n1", to: "n2", text: "yes" },
    { from: "n2", to: "n3", text: "" },
  ],
};

test("saved and read back, the file is byte for byte the same", () => {
  const svg = toSvg(D);
  assert.deepEqual(fromSvg(svg), D);
  assert.equal(toSvg(fromSvg(svg)!), svg);
  const empty = toSvg({ shapes: [], arrows: [] });
  assert.equal(toSvg(fromSvg(empty)!), empty);
});

test("the file is a picture: SVG with its own light and dark style, its data one line per shape", () => {
  const svg = toSvg(D);
  // (its second arrow passes under: out of the decision's left it would lie on the first one, that arrives there)
  assert.match(
    svg,
    /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="-16 -16 360 240" width="360" height="240">/,
  );
  assert.match(svg, /<style>[\s\S]*@media \(prefers-color-scheme: dark\)[\s\S]*<\/style>/);
  const meta = /<metadata id="malachite-diagram">\n([\s\S]*?)\n<\/metadata>/.exec(svg)![1].split("\n");
  assert.equal(meta.filter((l) => l.includes('"kind"')).length, 3, "a line per shape");
  assert.equal(meta.filter((l) => l.includes('"from"')).length, 2, "a line per arrow");
  assert.ok(!/[<&]/.test(meta.join("")), "no markup in the metadata: it is JSON as written");
  assert.match(svg, /<tspan x="264">Overshoot<\/tspan>/);
  assert.match(svg, /&amp; &lt;ok&gt;\?/, "the text escaped in the picture");
  assert.match(
    svg,
    /<path class="w" d="M120 22H160V128H200" marker-end="url\(#ah\)"\/><text class="wl" x="166" y="79" style="text-anchor:start">yes<\/text>/,
  );
  assert.equal(fromSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>'), null, "a plain SVG has no diagram");
  assert.equal(fromSvg('<svg><metadata id="malachite-diagram">{oops</metadata></svg>'), null);
});

test("a newline in a shape's text is a line of its own, and every line wraps", () => {
  assert.deepEqual(wrap("one\ntwo", 120), ["one", "two"]);
  assert.deepEqual(wrap("one\n\ntwo", 120), ["one", "", "two"], "an empty line stays a line");
  assert.deepEqual(wrap("one\n", 120), ["one", ""], "a line break at the end is a line");
  assert.deepEqual(wrap("", 120), [""], "no text: no line");
  assert.deepEqual(wrap("a b c d e f g h i j k l m n o p", 120), ["a b c d e f g h", "i j k l m n o p"]);
  assert.deepEqual(wrap("one two\nthree four", 80), ["one two", "three", "four"], "each line wraps for itself");
});

test("a shape's height follows its text: more lines, a taller shape, and back to the kind's own height", () => {
  assert.equal(heightFor("box", "One line", 120), SIZE.box[1], "a box's own height");
  assert.equal(heightFor("box", "One line\nSecond line", 120), 56, "two lines: taller");
  assert.equal(heightFor("box", "One\nTwo\nThree", 120), 72);
  assert.equal(heightFor("box", "", 120), SIZE.box[1], "no text: the kind's own height");
  assert.equal(heightFor("label", "One line", 110), SIZE.label[1], "a label's own height");
  assert.ok(heightFor("label", "One\nTwo", 110) > SIZE.label[1], "a label with two lines is taller");
  assert.equal(heightFor("dec", "One line", 128), SIZE.dec[1], "a decision's own height");
  assert.ok(heightFor("dec", "One\nTwo", 128) > SIZE.dec[1], "a decision with two lines is taller");
  // a decision's text sits in a diamond, which narrows towards its top and bottom: it needs more room
  assert.ok(
    heightFor("dec", "One\nTwo", 128) > heightFor("box", "One\nTwo", 128),
    "a decision grows faster than a box",
  );
  for (const kind of ["box", "dec", "label"] as const)
    for (const text of ["", "one", "one\ntwo", "one\ntwo\nthree", "one\ntwo\nthree\nfour"]) {
      const h = heightFor(kind, text, 120);
      assert.ok(h >= SIZE[kind][1], `${kind}: never smaller than its own height`);
      assert.ok(h === SIZE[kind][1] || h % GRID === 0, `${kind}: on the grid`);
    }
  assert.equal(textWidth("box", 120), 120, "a box's text may use its width");
  assert.ok(textWidth("dec", 128) < 128, "a decision's text is narrower, to stay inside the diamond");
});

test("a shape with several lines: saved and read back, the lines and the height", () => {
  const d: Diagram = {
    shapes: [
      { id: "n1", kind: "box", x: 0, y: 0, w: 120, h: 44, text: "First line\nSecond line" },
      { id: "n2", kind: "dec", x: 200, y: 0, w: 128, h: 72, text: "Too high?\nNot too high" },
    ],
    arrows: [],
  };
  const svg = toSvg(d);
  const back = fromSvg(svg)!;
  assert.equal(back.shapes[0].text, "First line\nSecond line", "the newline kept");
  assert.equal(back.shapes[0].h, 56, "the height the text needs");
  assert.equal(back.shapes[1].h, heightFor("dec", "Too high?\nNot too high", 128));
  assert.equal(toSvg(back), svg, "byte for byte");
  assert.match(
    svg,
    /<text y="25"><tspan x="60">First line<\/tspan><tspan x="60" dy="15">Second line<\/tspan><\/text>/,
    "a line each",
  );
  assert.match(svg, /<rect class="s" x="0" y="0" width="120" height="56" rx="6"\/>/, "the shape drawn taller");
});

test("align and distribute", () => {
  const ids = ["n1", "n2", "n3"];
  assert.deepEqual(
    align(D, ids, "left").shapes.map((n) => n.x),
    [0, 0, 0],
  );
  assert.deepEqual(
    align(D, ids, "right").shapes.map((n) => n.x + n.w),
    [328, 328, 328],
  );
  assert.deepEqual(
    align(D, ids, "vcenter").shapes.map((n) => n.y + n.h / 2),
    [96, 96, 96],
  );
  assert.deepEqual(align(D, ["n1"], "top"), D, "one shape: nothing to align");
  const spread = distribute({ ...D, shapes: D.shapes.map((n, i) => ({ ...n, y: [0, 10, 300][i], h: 40 })) }, ids, "y");
  assert.deepEqual(
    spread.shapes.map((n) => n.y),
    [0, 150, 300],
  );
});

test("a Mermaid flowchart becomes a drawing", () => {
  const d = fromMermaid(`flowchart LR
  Z[Zero check] --> F[Fill to the setpoint]
  F --> S[Step and record 120 s]
  S --> C{Overshoot under 10 %?}
  C -- yes --> N[Next step]
  C -- no --> G[Retune the gains in sweep.jl]
  G --> S`)!;
  assert.deepEqual(
    d.shapes.map((n) => [n.id, n.kind, n.text]),
    [
      ["Z", "box", "Zero check"],
      ["F", "box", "Fill to the setpoint"],
      ["S", "box", "Step and record 120 s"],
      ["C", "dec", "Overshoot under 10 %?"],
      ["N", "box", "Next step"],
      ["G", "box", "Retune the gains in sweep.jl"],
    ],
  );
  assert.deepEqual(
    d.arrows.map((a) => `${a.from}>${a.to}:${a.text}`),
    ["Z>F:", "F>S:", "S>C:", "C>N:yes", "C>G:no", "G>S:"],
  );
  assert.deepEqual(
    d.shapes.map((n) => n.x),
    [0, 176, 352, 528, 704, 704],
    "columns, left to right; the loop back left out",
  );
  assert.equal(new Set(d.shapes.map((n) => `${n.x},${n.y}`)).size, 6, "no two on the same spot");
  assert.equal(fromMermaid("sequenceDiagram\n A->>B: hi"), null);
});

test("the next free name, beside the note", () => {
  const taken = new Set(["notes/diagrams/tank-1.diagram.svg"]);
  assert.equal(
    diagramPath("notes/tank.md", (p) => taken.has(p)),
    "notes/diagrams/tank-2.diagram.svg",
  );
  assert.equal(
    diagramPath("top.md", () => false),
    "diagrams/top-1.diagram.svg",
  );
});

test("a note named with spaces, parentheses, % or other letters gets an image line every reader parses", async () => {
  const { marked } = await import("marked");
  const { linkPath, backupPath } = await import("../shared/diagram.ts");
  // the kit's embed line (livePreview.ts EMBED_MD), which draws the picture in its editor
  const EMBED_MD = /^\s*!\[([^\]]*)\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)\s*$/;
  for (const note of [
    "notes/Tank run (v2).md",
    "notes/Café 水位.md",
    "notes/50% done.md",
    "notes/a<b>.md",
    "notes/Q&A #2?.md",
  ]) {
    const p = diagramPath(note, () => false),
      rel = p.slice("notes/".length),
      line = `![Diagram](${linkPath(rel)})`;
    const img = /<img src="([^"]*)"/.exec(marked.parse(line, { async: false }) as string);
    assert.ok(img, `${note}: an image in CommonMark: ${line}`);
    assert.equal(decodeURIComponent(img![1].replace(/&amp;/g, "&")), rel, `${note}: its path`);
    assert.equal(decodeURIComponent(EMBED_MD.exec(line)![2]), rel, `${note}: the kit's editor draws it`);
  }
  assert.equal(linkPath("diagrams/Tank run (v2)-1.diagram.svg"), "diagrams/Tank%20run%20%28v2%29-1.diagram.svg");
  assert.equal(linkPath("diagrams/Café-1.diagram.svg"), "diagrams/Café-1.diagram.svg", "other letters as they are");
  assert.equal(
    backupPath("notes/diagrams/tank-1.diagram.svg", new Date("2026-11-30T09:05:07Z")),
    "notes/diagrams/tank-1.backup-20261130-090507.svg",
  );
});

test("a file from someone else: impossible numbers clamped, self and dangling arrows dropped, control characters gone", () => {
  const meta = (j: unknown) =>
    `<svg xmlns="http://www.w3.org/2000/svg"><metadata id="malachite-diagram">${JSON.stringify(j)}</metadata></svg>`;
  const d = fromSvg(
    meta({
      shapes: [
        { id: "a", kind: "box", x: -1e308, y: 5, w: -5, h: 1e308, text: "A\u0001\u0007b\u001F" },
        { id: "b", kind: "nope", x: "3", y: null, w: Infinity, text: 7 },
        { id: "a", kind: "dec", x: 0, y: 0, w: 1, h: 1, text: "the same id again" },
        null,
        3,
        { kind: "box" },
      ],
      arrows: [
        { from: "a", to: "a" },
        { from: "a", to: "b", text: "go\u0000" },
        { from: "a", to: "b" },
        { from: "a", to: "zz" },
        null,
      ],
    }),
  )!;
  assert.deepEqual(d.shapes, [
    { id: "a", kind: "box", x: -100000, y: 5, w: 8, h: 44, text: "Ab" },
    { id: "b", kind: "box", x: 0, y: 0, w: 120, h: 44, text: "7" },
  ]);
  assert.deepEqual(d.arrows, [
    { from: "a", to: "b", text: "go" },
    { from: "a", to: "b", text: "" }, // a second arrow the same way has a line of its own
  ]);
  const svg = toSvg({
    shapes: [{ id: "n1", kind: "box", x: 0, y: 0, w: 120, h: 44, text: "bell\u0007 tab\u000B" }],
    arrows: [],
  });
  assert.ok(
    !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(svg),
    "no control characters in the file: it stays valid XML",
  );
  assert.match(svg, /<tspan x="60">bell tab<\/tspan>/);
  assert.equal(
    fromSvg(meta({ shapes: {}, arrows: "x" }))!.shapes.length,
    0,
    "a list that isn't one: nothing, not an error",
  );
});

test("a file with too many shapes: the first 5000 read, marked to open view-only; a huge one is still written without a stack overflow", async () => {
  const { MAX_SHAPES } = await import("../shared/diagram.ts");
  const many = (n: number) => ({
    shapes: Array.from({ length: n }, (_, i) => ({
      id: `n${i}`,
      kind: "box" as const,
      x: i * 8,
      y: -i,
      w: 120,
      h: 44,
      text: "",
    })),
    arrows: [],
  });
  const d = fromSvg(toSvg(many(MAX_SHAPES + 1)))!;
  assert.equal(d.shapes.length, MAX_SHAPES);
  assert.equal(d.over, MAX_SHAPES + 1, "how many the file has, for the view-only note");
  assert.equal(fromSvg(toSvg(many(MAX_SHAPES)))!.over, undefined, "at the cap: editable");
  const big = toSvg(many(200_000)); // the spread into Math.min threw RangeError here
  assert.match(big.slice(0, 200), /viewBox="-16 -200015 1600144 200075"/);
  assert.deepEqual(
    align(many(3), ["n0", "n1", "n2"], "top").shapes.map((n) => n.y),
    [-2, -2, -2],
  );
});

test("an arrow's words are on no line, on no other words and under no shape", { skip, timeout: 60_000 }, async () => {
  const box = (id: string, x: number, y: number) => ({ id, kind: "box" as const, x, y, w: 128, h: 44, text: id });
  // one below another; two below one box; two beside one box, above and below; one a little to the side; two boxes
  // close beside each other, at different heights, with words that fit the gap and words wider than it; there and back,
  // beside, above, on the slant and in a narrow gap; three between two
  const svg = toSvg({
    shapes: [
      ...[box("a", 0, 0), box("b", 0, 160)],
      ...[box("c", 400, 0), box("d", 256, 160), box("e", 544, 160)],
      ...[box("f", 0, 400), box("g", 300, 312), box("h", 300, 488)],
      ...[box("i", 760, 0), box("j", 780, 160)],
      ...[box("k", 1000, 0), box("l", 1160, 40)],
      ...[box("m", 1000, 300), box("n", 1160, 340)],
      ...[box("o", 1000, 500), box("p", 1160, 500)],
      ...[box("q", 0, 640), box("s", 220, 640), box("t", 420, 640), box("u", 420, 800)],
      ...[box("v", 640, 640), box("w", 860, 740), box("x", 1100, 640), box("y", 1250, 640)],
      ...[box("a2", 0, 900), box("b2", 260, 900), box("c2", 520, 900), box("d2", 520, 1060)],
      // a decision with two boxes just far enough to its right for three letters at 6 px each, not for "now"
      { id: "q2", kind: "dec" as const, x: 1400, y: 0, w: 128, h: 128, text: "Overshoot under 10 %?" },
      ...[box("r2", 1576, 14), box("s2", 1576, 126)],
    ],
    arrows: [
      { from: "a", to: "b", text: "then" },
      { from: "c", to: "d", text: "too high" },
      { from: "c", to: "e", text: "settled" },
      { from: "f", to: "g", text: "yes" },
      { from: "f", to: "h", text: "no" },
      { from: "i", to: "j", text: "retry" },
      { from: "k", to: "l", text: "yes" },
      { from: "m", to: "n", text: "not settled" },
      { from: "o", to: "p", text: "once more" },
      ...[arrow("q", "s", "request"), arrow("s", "q", "answer")],
      ...[arrow("t", "u", "start"), arrow("u", "t", "done, again")],
      ...[arrow("v", "w", "there"), arrow("w", "v", "and back")],
      ...[arrow("x", "y", "measured value"), arrow("y", "x", "set point")],
      ...[arrow("a2", "b2", "one"), arrow("b2", "a2", "back"), arrow("a2", "b2", "two")],
      ...[arrow("c2", "d2", "one"), arrow("d2", "c2", "back"), arrow("c2", "d2", "two")],
      ...[arrow("q2", "r2", "now"), arrow("q2", "s2", "no")],
    ],
  });
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await browser.newPage();
    await page.setContent(svg);
    const faults = await page.evaluate(() => {
      const words = [...document.querySelectorAll<SVGTextElement>(".wl")].map((t) => ({
        text: t.textContent,
        box: t.getBBox(),
      }));
      const lines = [...document.querySelectorAll<SVGPathElement>("path.w")];
      const out: string[] = [];
      const shapes = [...document.querySelectorAll<SVGGraphicsElement>(".s")].map((s) => s.getBBox());
      for (const { text, box } of words) {
        if (
          shapes.some(
            (s) =>
              s.x < box.x + box.width && box.x < s.x + s.width && s.y < box.y + box.height && box.y < s.y + s.height,
          )
        )
          out.push(`${text}: under a shape`);
        for (const l of lines)
          for (let at = 0, end = l.getTotalLength(); at <= end; at += 2) {
            const p = l.getPointAtLength(at);
            if (p.x > box.x && p.x < box.x + box.width && p.y > box.y + 2 && p.y < box.y + box.height - 2) {
              out.push(`${text}: on a line`);
              break;
            }
          }
        for (const o of words)
          if (
            o.text !== text &&
            o.box.x < box.x + box.width &&
            box.x < o.box.x + o.box.width &&
            o.box.y < box.y + box.height &&
            box.y < o.box.y + o.box.height
          )
            out.push(`${text}: on ${o.text}`);
      }
      return [...new Set(out)];
    });
    assert.deepEqual(faults, []);
  } finally {
    await browser.close();
  }
});

const box = (id: string, x: number, y: number, text: string, h = 44) =>
  ({ id, kind: "box", x, y, w: 120, h, text }) as const;
// a step, a question about it, "yes" on to the next one, "no" to retune, and from there back to the step
const LOOP: Diagram = {
  shapes: [
    box("step", 352, 14, "Step and record 120 s", 56),
    { id: "ok", kind: "dec", x: 528, y: 0, w: 128, h: 128, text: "Overshoot under 10 %?" },
    box("next", 704, 14, "Next step"),
    box("tune", 704, 126, "Retune the gains in sweep.jl", 72),
  ],
  arrows: [
    { from: "step", to: "ok", text: "" },
    { from: "ok", to: "next", text: "yes" },
    { from: "ok", to: "tune", text: "no" },
    { from: "tune", to: "step", text: "" },
  ],
};
const LOOP_WAYS = [
  "M472 42H500V64H528",
  "M656 64H680V36H704",
  "M656 64H680V162H704",
  "M764 198V214H412V70", // under the question, not through it and back along the line that enters it
];
const ways = (d: Diagram) => routes(d.shapes, d.arrows).map((w) => w?.d);

test("an arrow goes another way where its first would run through a shape or along another arrow", () => {
  assert.deepEqual(ways(LOOP), LOOP_WAYS);
  const svg = toSvg(LOOP);
  assert.match(svg, /<text class="wl" x="680" y="30">yes<\/text>/); // too near the next step to stand beside its line
  assert.match(svg, /<text class="wl" x="686" y="117" style="text-anchor:start">no<\/text>/);
  const [, top, , height] = /viewBox="(-?\d+) (-?\d+) (\d+) (\d+)"/.exec(svg)!.slice(1).map(Number);
  assert.ok(top + height >= 214, "the picture holds the arrow that passes below every shape");
  assert.equal(toSvg(fromSvg(svg)!), svg);
  // two shapes that point at each other: two lines side by side, one head each
  const each = {
    shapes: [box("a", 0, 0, "A"), box("b", 200, 0, "B")],
    arrows: [
      { from: "a", to: "b", text: "" },
      { from: "b", to: "a", text: "" },
    ],
  };
  assert.deepEqual(ways(each), ["M120 14H200", "M200 30H120"]);
  // nothing in the way: arrows from one shape, or into one, go on sharing their first or last part
  const fan = {
    shapes: [box("top", 200, 0, "Top"), box("left", 0, 160, "Left"), box("right", 400, 160, "Right")],
    arrows: [
      { from: "top", to: "left", text: "" },
      { from: "top", to: "right", text: "" },
      { from: "left", to: "right", text: "" },
    ],
  };
  assert.deepEqual(ways(fan), ["M260 44V102H60V160", "M260 44V102H460V160", "M120 182H400"]);
});

const arrow = (from: string, to: string, text = "") => ({ from, to, text });
/** A drawing's words as they are written in its picture. */
const written = (d: Diagram) =>
  [...toSvg(d).matchAll(/<text class="wl" ([^>]*)>([^<]*)</g)].map((m) => `${m[2]}: ${m[1]}`);

test("arrows there and back are two lines side by side, evenly about where one would be, their words outside", () => {
  const there = arrow("a", "b", "yes"),
    back = arrow("b", "a", "no");
  const beside = { shapes: [box("a", 0, 0, "A"), box("b", 200, 0, "B")], arrows: [there, back] };
  assert.deepEqual(ways(beside), ["M120 14H200", "M200 30H120"]); // one alone: M120 22H200
  assert.deepEqual(written(beside), ['yes: x="160" y="8"', 'no: x="160" y="44"']);
  // drawn the other way round: the same picture, whoever drew last
  assert.deepEqual(ways({ ...beside, arrows: [back, there] }), ["M200 30H120", "M120 14H200"]);
  const above = { ...beside, shapes: [box("a", 0, 0, "A"), box("b", 0, 140, "B")] };
  assert.deepEqual(ways(above), ["M52 44V140", "M68 140V44"]);
  assert.deepEqual(written(above), [
    'yes: x="46" y="96" style="text-anchor:end"',
    'no: x="74" y="96" style="text-anchor:start"',
  ]);
  const diagonal = { ...beside, shapes: [box("a", 0, 0, "A"), box("b", 240, 100, "B")] };
  assert.deepEqual(ways(diagonal), ["M120 14H188V114H240", "M240 130H172V30H120"]);
  assert.deepEqual(written(diagonal), ['yes: x="180" y="8"', 'no: x="180" y="144"']);
  // a decision's sides slant: each line ends on its edge
  const dec = { id: "a", kind: "dec", x: 0, y: 0, w: 128, h: 72, text: "Hot?" } as const;
  assert.deepEqual(ways({ ...beside, shapes: [dec, box("b", 240, 14, "B")] }), ["M114 28H240", "M240 44H114"]);
  // a shape between them: both go round it, together
  const between = { ...beside, shapes: [box("a", 0, 0, "A"), box("b", 360, 0, "B"), box("c", 180, 0, "C")] };
  assert.deepEqual(ways(between), ["M68 44V76H412V44", "M428 44V92H52V44"]);
});

// the drawing of malachite#810: three boxes in a row, there and back between each two, and one below the middle
const SHARED: Diagram = {
  shapes: [
    box("mei", 0, 14, "Browser of Mei"),
    { ...box("pc", 192, 0, "Malachite on the computer that shares"), h: 72 },
    { ...box("tomas", 384, 8, "Browser of Tomas"), h: 56 },
    box("note", 192, 128, "settling.md"),
  ],
  arrows: [arrow("mei", "pc"), arrow("tomas", "pc"), arrow("pc", "mei"), arrow("pc", "tomas"), arrow("pc", "note")],
};

test("the way back stays between its two shapes: no line goes round, or along the arrow below", () => {
  assert.deepEqual(ways(SHARED), [
    "M120 28H192",
    "M384 44H312",
    "M192 44H120",
    "M312 28H384",
    "M252 72V128", // the third arrow where it was
  ]);
});

test("three arrows between two shapes have a line each, saved twice to the same bytes", () => {
  const three: Diagram = {
    shapes: [box("a", 0, 0, "A"), box("b", 200, 0, "B")],
    arrows: [arrow("a", "b", "two"), arrow("b", "a", "back"), arrow("a", "b", "one")],
  };
  // there before back, each way by its words: "one" on top, "two" in the middle
  assert.deepEqual(ways(three), ["M120 22H200", "M200 38H120", "M120 6H200"]);
  assert.deepEqual(written(three), ['two: x="160" y="18"', 'back: x="160" y="52"', 'one: x="160" y="0"']);
  const svg = toSvg(three);
  assert.deepEqual(fromSvg(svg)!.arrows, three.arrows, "a second arrow the same way is kept");
  assert.equal(toSvg(fromSvg(svg)!), svg);
});

test("on a side too short for two lines they stand closer; with no room for both heads they stay as before", () => {
  const stacked = (w: number): Diagram => ({
    shapes: [
      { ...box("a", 0, 0, ""), w },
      { ...box("b", 0, 140, ""), w },
    ],
    arrows: [arrow("a", "b"), arrow("b", "a")],
  });
  assert.deepEqual(ways(stacked(24)), ["M6 44V140", "M18 140V44"]); // 12 apart, not 16
  assert.deepEqual(ways(stacked(16)), ["M8 44V140", "M16 162H32V22H16"]); // the way back goes round, as it did
});

/** The canvas's words stand across where the saved picture has them: beside a line, 6 px from it. */
async function asPictured(page: Page, d: Diagram) {
  const pictured = [...toSvg(d).matchAll(/<text class="wl" x="(-?\d+)"[^>]*?(?:anchor:(start|end)")?>([^<]*)</g)];
  const drawn = await page.evaluate(() => {
    const view = document.querySelector(".react-flow__viewport")!,
      zoom = new DOMMatrix(getComputedStyle(view).transform).a,
      left = view.getBoundingClientRect().left;
    return [...document.querySelectorAll(".dg-el")].map((e) => {
      const r = e.getBoundingClientRect(),
        pad = parseFloat(getComputedStyle(e).paddingLeft);
      return { text: e.textContent, start: (r.left - left) / zoom + pad, end: (r.right - left) / zoom - pad };
    });
  });
  assert.equal(drawn.length, pictured.length);
  for (const [, x, anchor, text] of pictured) {
    const at = drawn.filter((w) => w.text === text).map((w) => w[anchor as "start" | "end"] ?? (w.start + w.end) / 2);
    assert.ok(
      at.some((is) => Math.abs(is - Number(x)) < 1),
      `${text}: at ${at.join(", ")} on the canvas, ${x} in the picture`,
    );
  }
}

test("the editor draws the arrows as the saved picture does", { skip, timeout: 60_000 }, async () => {
  const tmp = tempDir("mlc-arrows-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_arrows", name: "Furuta Lab" });
  fs.mkdirSync(path.join(hub, "diagrams"));
  fs.writeFileSync(path.join(hub, "diagrams", "loop.diagram.svg"), toSvg(LOOP));
  const app = await startApp(hub, { tmp });
  try {
    const page = await app.browser.newPage();
    await page.goto(`${app.url}?open=diagrams/loop.diagram.svg`);
    const paths = page.locator(".react-flow__edge-path");
    await paths.nth(3).waitFor({ state: "attached" });
    assert.deepEqual(await paths.evaluateAll((l) => l.map((e) => e.getAttribute("d"))), LOOP_WAYS);
    await page.locator(".dg-el").nth(1).waitFor();
    await asPictured(page, LOOP);
  } finally {
    await app.close();
  }
});

test("the editor draws arrows side by side as the saved picture does, their words clear of every line and shape", {
  skip,
  timeout: 60_000,
}, async () => {
  // there and back beside and above each other, and three between two shapes
  const pairs: Diagram = {
    shapes: [
      ...[box("a", 0, 0, "A"), box("b", 240, 0, "B")],
      ...[box("c", 0, 120, "C"), box("d", 0, 280, "D")],
      ...[box("e", 240, 120, "E"), box("f", 240, 280, "F")],
    ],
    arrows: [
      ...[arrow("a", "b", "request"), arrow("b", "a", "answer")],
      ...[arrow("c", "d", "start"), arrow("d", "c", "done")],
      ...[arrow("e", "f", "one"), arrow("f", "e", "back"), arrow("e", "f", "two")],
    ],
  };
  const tmp = tempDir("mlc-pairs-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_pairs", name: "Furuta Lab" });
  fs.mkdirSync(path.join(hub, "diagrams"));
  fs.writeFileSync(path.join(hub, "diagrams", "pairs.diagram.svg"), toSvg(pairs));
  const app = await startApp(hub, { tmp });
  try {
    const page = await app.browser.newPage({ viewport: { width: 1400, height: 1000 } });
    await page.goto(`${app.url}?open=diagrams/pairs.diagram.svg`);
    const paths = page.locator(".react-flow__edge-path");
    await paths.nth(pairs.arrows.length - 1).waitFor({ state: "attached" });
    await page
      .locator(".dg-el")
      .nth(pairs.arrows.length - 1)
      .waitFor();
    assert.deepEqual(await paths.evaluateAll((l) => l.map((e) => e.getAttribute("d"))), ways(pairs));
    await asPictured(page, pairs);
    const faults = await page.evaluate(() => {
      type R = { left: number; right: number; top: number; bottom: number };
      const on = (a: R, b: R) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const words = [...document.querySelectorAll(".dg-el")].map((e) => {
        const r = e.getBoundingClientRect();
        return {
          text: e.textContent,
          box: { left: r.left + 2, right: r.right - 2, top: r.top + 3, bottom: r.bottom - 3 },
        };
      });
      const shapes = [...document.querySelectorAll(".dg-n")].map((e) => e.getBoundingClientRect());
      const lines = [...document.querySelectorAll<SVGPathElement>(".react-flow__edge-path")];
      const out: string[] = [];
      for (const { text, box } of words) {
        if (shapes.some((s) => on(box, s))) out.push(`${text}: under a shape`);
        if (words.some((o) => o.text !== text && on(box, o.box))) out.push(`${text}: on other words`);
        for (const l of lines)
          for (let at = 0, end = l.getTotalLength(); at <= end; at += 2) {
            const p = l.getPointAtLength(at).matrixTransform(l.getScreenCTM()!);
            if (p.x > box.left && p.x < box.right && p.y > box.top && p.y < box.bottom) {
              out.push(`${text}: on a line`);
              break;
            }
          }
      }
      return [...new Set(out)];
    });
    assert.deepEqual(faults, []);
    if (process.env.PB_SHOTS)
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.waitForTimeout(400);
        await page.locator(".dg-canvas").screenshot({ path: path.join(process.env.PB_SHOTS, `pairs-${scheme}.png`) });
      }
  } finally {
    await app.close();
  }
});
