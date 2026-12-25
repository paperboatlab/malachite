// What the card of an algorithm changes in the note's text (shared/algorithm.ts, malachite#718): a field its own
// characters only, a step its own lines only, each key and click with the caret after it. The two algorithms of the design
// are written here from the keys alone.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addHead,
  addStep,
  applied,
  type Change,
  type Edit,
  entered,
  fieldAt,
  gapBy,
  gapsFor,
  gathered,
  type HeadPart,
  joined,
  type Kind,
  moveStep,
  parse,
  placeFor,
  removeStep,
  rowsOf,
  setField,
  spansOf,
  strayed,
  turnStep,
  typed,
  UNWRITTEN,
} from "../shared/algorithm.ts";

const BISECTION = `Algorithm: Bisection
Input: a function f, an interval [a, b] with a change of sign, a tolerance tol
Output: a zero of f

while b - a > tol
  c <- (a + b) / 2
  if f(a) * f(c) < 0  // the zero is at the left
    b <- c
  else
    a <- c
return (a + b) / 2`;
const DIJKSTRA = `Algorithm: Shortest paths
Input: a graph G with a length w(u, v) for each edge, a start s
Output: the distance d(v) of every node v from s

for each v in G
  d(v) <- inf
d(s) <- 0
Q <- all nodes of G
while Q is not empty
  u <- the node in Q with the smallest d(u)
  remove u from Q
  for each v in the neighbours of u
    if d(u) + w(u, v) < d(v)  // a shorter way
      d(v) <- d(u) + w(u, v)
return d`;

const rows = (src: string) => rowsOf(parse(src));
/** The row that says `words`. */
const row = (src: string, words: string) => {
  const k = src.split("\n").findIndex((l) => l.trim().startsWith(words)),
    at = src.split("\n").slice(0, k).join("\n").length;
  return rows(src).findIndex((r) => r.from >= at);
};
/** The text after an edit, with `|` where the caret then is. */
const seen = (src: string, e: Edit | null) => {
  assert.ok(e, "nothing was done");
  const now = applied(src, e.changes),
    at = spansOf(rows(now)[e.row])[e.field].from + e.caret;
  return `${now.slice(0, at)}|${now.slice(at)}`;
};
/** Field `i` of the row that says `words`, given `value`: the text then. */
const set = (src: string, words: string, i: number, value: string) =>
  applied(src, setField(rows(src)[row(src, words)], i, value));

/** A person at the keys of a card, as the card uses these functions (client/editor/algorithmCard.tsx). */
function person(src: string, at: { row: number; field: number }) {
  let { row: k, field } = at,
    value = "",
    caret = 0;
  const shown = () => {
    const { line } = rows(src)[k],
      v = field < line.fields.length ? line.fields[field] : line.remark;
    return v === UNWRITTEN ? "" : v;
  };
  const go = (e: Edit) => {
    const stays = e.row === k && e.field === field;
    src = applied(src, e.changes);
    k = e.row;
    field = e.field;
    if (stays && value.trim() === shown()) return;
    value = shown();
    caret = e.caret;
  };
  /** The field is left: what it holds is written as it stands. */
  const leave = () => {
    src = applied(src, setField(rows(src)[k], field, value.trim()));
  };
  value = shown();
  caret = value.length;
  const me = {
    get src() {
      return src;
    },
    type(words: string) {
      for (const c of words) {
        value = (value.slice(0, caret) + c + value.slice(caret)).trimStart();
        caret = Math.min(caret + 1, value.length);
        const e = typed(src, k, field, value, caret);
        if (e) go(e);
      }
      return me;
    },
    enter(times = 1) {
      for (; times; times--) {
        leave();
        const e = entered(src, k, field);
        if (e) go(e);
      }
      return me;
    },
  };
  return me;
}

test("the places of the lines and of their fields are read from the text", () => {
  for (const src of [BISECTION, DIJKSTRA, "\n\nAlgorithm: A // b\n\n\tx<-1 //c\n\n  // d\n\n", "a\r\n  b\r\n"])
    for (const r of rows(src)) {
      const spans = spansOf(r);
      assert.equal(spans.length, r.line.fields.length + 1);
      spans.forEach((s, i) => {
        assert.equal(src.slice(s.from, s.to), i < r.line.fields.length ? r.line.fields[i] : r.line.remark);
      });
    }
  const [loop, , choice] = rows(BISECTION).slice(3);
  assert.equal(BISECTION.slice(loop.from, loop.end), BISECTION.slice(loop.from, BISECTION.indexOf("return")));
  assert.deepEqual([choice.depth, choice.parent], [1, 3]);
});

test("a field changes its own characters only", () => {
  const at = BISECTION.indexOf("tol\n  c"),
    condition = rows(BISECTION)[row(BISECTION, "while")],
    change = (value: string, caret?: number) => setField(condition, 0, value, caret);
  assert.deepEqual(change("b - a > tol"), []);
  assert.deepEqual(change("b - a > 2 tol"), [{ from: at, to: at, insert: "2 " }]);
  assert.deepEqual(change("b - a >= tol"), [{ from: at - 1, to: at - 1, insert: "=" }]);
  assert.deepEqual(change("b > tol"), [{ from: at - 6, to: at - 2, insert: "" }]);
  // a letter among the same letters goes in at the caret
  const twice = rows("x <- aaa")[0],
    said = (caret: number): Change[] => [{ from: 5 + caret, to: 5 + caret, insert: "a" }];
  for (const caret of [0, 1, 2, 3]) assert.deepEqual(setField(twice, 1, "aaaa", caret + 1), said(caret));
  // and a character of two halves goes whole
  assert.deepEqual(setField(rows("x <- 😀")[0], 1, "😃"), [{ from: 5, to: 7, insert: "😃" }]);
});

test("an emptied field leaves its line what it is", () => {
  assert.equal(set("x <- 1", "x", 0, ""), "… <- 1");
  assert.equal(set("x <- 1", "x", 1, ""), "x <- …");
  assert.equal(set("for each v in G", "for", 1, ""), "for each v in …");
  assert.equal(set("while a  // b", "while", 0, ""), "while …  // b");
  assert.equal(set("stop", "stop", 0, ""), "…");
  assert.equal(set("return x", "return", 0, ""), "return"); // a return may be alone
  assert.equal(set("Input: a\n\nx <- 1", "Input", 0, ""), "Input:\n\nx <- 1");
  // and what is written in it later has its space again
  assert.equal(set("… <- …", "…", 1, "1"), "… <- 1");
  assert.equal(set("return", "return", 0, "x"), "return x");
  assert.equal(set("return  // done", "return", 0, "x"), "return x  // done");
  assert.equal(set("Input:\nx <- 1", "Input", 0, "a"), "Input: a\nx <- 1");
  assert.equal(set("x <-", "x", 1, "1"), "x <- 1");
  assert.equal(set("x<-1", "x", 1, "2"), "x<-2"); // a line keeps the spaces it is written with
  assert.equal(set("// only this", "//", 0, "x"), "x  // only this");
});

test("a remark comes with its slashes, and goes with them", () => {
  assert.equal(set("x <- 1", "x", 2, "why"), "x <- 1  // why");
  assert.equal(set("else\n  a", "else", 0, "why"), "else  // why\n  a");
  assert.equal(set("x <- 1 //why", "x", 2, "why not"), "x <- 1 //why not");
  assert.equal(set("x <- 1  // why", "x", 2, ""), "x <- 1");
  assert.equal(set("// why", "//", 1, ""), "// "); // alone in its line it holds the line
  assert.equal(set("Input: a", "Input", 1, "b"), "Input: a  // b");
});

test("the words of the language, typed in a field, do what they say", () => {
  const typing = (src: string, k: number, i: number, value: string, caret = value.length) =>
    seen(src, typed(src, k, i, value, caret));
  assert.equal(typing("… <- …", 0, 0, "x"), "x| <- …");
  assert.equal(typing("x <- …", 0, 0, "x <-"), "x <- |…");
  assert.equal(typing("x <- …", 0, 1, "1 //"), "x <- 1|");
  assert.equal(typed("x <- …", 0, 1, "1 //", 4)?.field, 2); // the caret is in the remark still to be written
  assert.equal(typing("for each … in …", 0, 0, "v in "), "for each v in |…");
  assert.equal(typing("for i from … to n", 0, 1, "1 to "), "for i from 1 to |n");
  // a new step says what it is
  assert.equal(typing("… <- …", 0, 0, "while "), "while |…");
  assert.equal(typing("… <- …  // why", 0, 0, "else if "), "else if |…  // why");
  assert.equal(typing("… <- …", 0, 0, "Repeat until "), "repeat until |…");
  assert.equal(typing("… <- …", 0, 0, "return "), "return|");
  assert.equal(typing("… <- …", 0, 0, "for each "), "for each |… in …");
  assert.equal(typing("… <- …", 0, 0, "for i from "), "for i from |… to …");
  assert.equal(typing("…", 0, 0, "if "), "if |…");
  // one with a value keeps it
  assert.equal(typing("x <- 1", 0, 0, "while "), "while| <- 1");
  // a line in words pasted is the line it is
  assert.equal(typing("…", 0, 0, "for i from 1 to n"), "for i from 1 to n|");
  assert.equal(typed("…", 0, 0, "for i from 1 to n", 17)?.field, 2);
  assert.equal(typing("…", 0, 0, "x <- 1  // why"), "x <- 1  // why|");
});

test("a name may begin as a word of the language does", () => {
  for (const name of ["iffy", "ifft(x)", "whiles", "returned", "return_value", "format", "elsewhere", "each"]) {
    const me = person("… <- …", { row: 0, field: 0 }).type(`${name} <- 1`);
    assert.equal(me.src, `${name} <- 1`);
    assert.equal(parse(me.src).steps[0].kind, "set");
  }
  for (const name of ["if", "while", "return", "else"])
    assert.deepEqual(parse(`${name} <- 1`).steps[0].fields, [name, "1"]);
  assert.equal(parse("if a <- b").steps[0].kind, "if");
});

test("a value that would read as another line waits until it does not, or its field is left", () => {
  assert.equal(typed("for each … in G", 0, 0, "edge in", 7), null);
  assert.equal(typed("…", 0, 0, "else", 4), null);
  const me = person("for each … in G", { row: 0, field: 0 }).type("edge in");
  assert.equal(me.src, "for each edge i in G"); // the `n` is on the way
  assert.equal(me.type("cident to u").src, "for each edge incident to u in G");
  // in the middle of a field too
  assert.equal(typed("for each a b in G", 0, 0, "a in b", 4), null);
  assert.equal(seen("for each a b in G", typed("for each a b in G", 0, 0, "a inner b", 7)), "for each a inner| b in G");
});

test("the two algorithms of the design are written with the keys alone", () => {
  const start = (title: string, input: string, output: string) => {
    let src = "… <- …";
    for (const [part, value] of [
      ["title", title],
      ["input", input],
      ["output", output],
    ] as [HeadPart, string][])
      src = applied(src, addHead(src, part, value).changes);
    return person(src, { row: 3, field: 0 });
  };
  assert.equal(
    start("Bisection", "a function f, an interval [a, b] with a change of sign, a tolerance tol", "a zero of f")
      .type("while b - a > tol")
      .enter()
      .type("c <- (a + b) / 2")
      .enter()
      .type("if f(a) * f(c) < 0 // the zero is at the left")
      .enter()
      .type("b <- c")
      .enter(2)
      .type("else")
      .enter()
      .type("a <- c")
      .enter(3)
      .type("return (a + b) / 2").src,
    BISECTION,
  );
  assert.equal(
    start(
      "Shortest paths",
      "a graph G with a length w(u, v) for each edge, a start s",
      "the distance d(v) of every node v from s",
    )
      .type("for each v in G")
      .enter()
      .type("d(v)")
      .enter()
      .type("inf")
      .enter(2)
      .type("d(s) <- 0")
      .enter()
      .type("Q <- all nodes of G")
      .enter()
      .type("while Q is not empty")
      .enter()
      .type("u <- the node in Q with the smallest d(u)")
      .enter()
      .type("remove u from Q") // a name in words, with no value: a step in words
      .enter()
      .type("for each v in the neighbours of u")
      .enter()
      .type("if d(u) + w(u, v) < d(v) // a shorter way")
      .enter()
      .type("d(v) <- d(u) + w(u, v)")
      .enter(4)
      .type("return d").src,
    DIJKSTRA,
  );
});

test("Enter goes to the next field, then makes a step, and leaves a loop from an empty one", () => {
  const enter = (src: string, k: number, i: number) => seen(src, entered(src, k, i));
  assert.equal(enter("for i from 1 to n", 0, 0), "for i from |1 to n");
  assert.equal(enter("while a", 0, 0), "while a\n  |… <- …");
  assert.equal(enter("while a\n\tb", 1, 0), "while a\n\tb\n\t|… <- …");
  assert.equal(enter("while a\n  b\nc", 0, 0), "while a\n  b\n|… <- …\nc");
  assert.equal(enter("while a\n  … <- …\nc", 1, 0), "while a\n|… <- …\nc");
  assert.equal(enter("while a\n  … <- …\n  b", 1, 0), "while a\n  … <- |…\n  b"); // not the last: nothing to leave
  assert.equal(entered("… <- …", 0, 1), null);
  assert.equal(enter("else\n", 0, 0), "else\n  |… <- …\n");
  assert.equal(enter("return", 0, 0), "return\n|… <- …");
  assert.equal(enter("Quicksort(A, 1, n) <- …", 0, 0), "Quicksort(A, 1, n) <- |…");
  assert.equal(enter("Quicksort(A, 1, n) <- …", 0, 1), "Quicksort(A, 1, n)\n|… <- …");
  assert.equal(enter("else <- …", 0, 0), "else\n  |… <- …");
});

test("a new step goes after the step one is at, into an empty loop, and an else after its choice", () => {
  const add = (src: string, k: number, kind: Kind) => seen(src, addStep(src, placeFor(src, k, kind), kind));
  assert.equal(add("a\nb", 0, "do"), "a\n|…\nb");
  assert.equal(add("a\n\nb\n", 1, "return"), "a\n\nb\nreturn|\n");
  assert.equal(add("if a\nb", 0, "set"), "if a\n  |… <- …\nb");
  assert.equal(add("if a\n    b\nc", 0, "if"), "if a\n    b\nif |…\nc");
  assert.equal(add("while a\n  if b\n    c\nd", 2, "else"), "while a\n  if b\n    c\n  else\n    |… <- …\nd");
  assert.equal(add("if a\n  b\nelse if c\n  d", 3, "else"), "if a\n  b\nelse if c\n  d\nelse\n  |… <- …");
  // a choice and its else stay together
  assert.equal(add("if a\n  b\nelse\n  c\nd", 0, "set"), "if a\n  b\nelse\n  c\n|… <- …\nd");
  assert.equal(add("if a\n  b\nelse if c\n  d\ne", 1, "else"), "if a\n  b\nelse if c\n  d\nelse\n  |… <- …\ne");
  assert.equal(add("if a\n  b\nelse if c\n  d", 0, "elif"), "if a\n  b\nelse if |…\nelse if c\n  d");
  assert.equal(add("Algorithm: A", 0, "for"), "Algorithm: A\n\nfor |… from … to …");
  assert.equal(add("Algorithm: A\n\n", 0, "set"), "Algorithm: A\n\n|… <- …\n");
  assert.equal(add("", 0, "set"), "|… <- …");
  assert.equal(seen("while a\n  b\nc", addStep("while a\n  b\nc", { in: 0 }, "do")), "while a\n  b\n  |…\nc");
  assert.equal(seen("while a\nc", addStep("while a\nc", { in: -1 }, "do")), "while a\nc\n|…");
  assert.equal(
    seen("while a\n  b\nc", addStep("while a\n  b\nc", { in: 0, before: 1 }, "do")),
    "while a\n  |…\n  b\nc",
  );
});

test("a step taken away takes what is inside it, and no other line", () => {
  const without = (src: string, words: string) => seen(src, removeStep(src, row(src, words)));
  assert.equal(without(BISECTION, "if"), BISECTION.replace(/ {2}if.*\n.*\n/, "").replace("2\n  else", "2|\n  else"));
  assert.equal(without("a\nwhile b\n  c\n  d", "while"), "a|");
  assert.equal(without("a\r\nb", "b"), "a|");
  assert.equal(without("else\n  a\n  b", "a"), "else\n  |b"); // an else has no field for the caret
  assert.equal(removeStep("a", 0).row, -1);
});

test("a step made of another kind keeps what is written in it, and nobody's typing is touched", () => {
  const turn = (src: string, kind: Kind) => applied(src, turnStep(src, 0, kind).changes);
  assert.equal(turn("while Q is not empty  // on\n  a", "repeat"), "repeat until Q is not empty  // on\n  a");
  assert.equal(turn("while a", "each"), "for each a in …");
  assert.equal(turn("for each v in G", "while"), "while v G");
  assert.equal(turn("for i from 1 to n", "each"), "for each i in 1 n");
  assert.equal(turn("for each v in G", "set"), "v <- G");
  assert.equal(turn("x <-", "each"), "for each x in …");
  assert.equal(turn("… <- 3", "return"), "return 3");
  assert.equal(turn("… <- …", "return"), "return");
  assert.equal(turn("return", "for"), "for … from … to …");
  assert.equal(turn("… <- …", "do"), "…");
  assert.equal(turn("// why", "set"), "… <- …  // why");
  // an else has no field: the condition is kept as its remark
  assert.equal(turn("if a < b  // small\n  c", "else"), "else  // a < b small\n  c");
  assert.equal(turn("else  // small\n  c", "if"), "if …  // small\n  c");
  // the steps inside come out after a step that holds none
  assert.equal(turn("while a\n    b\n      c\n\n    d\ne", "do"), "a\nb\n  c\n\nd\ne");
  // the fields themselves are in no change
  const src = "for each v in the neighbours of u  // all";
  for (const kind of ["set", "while", "do", "return", "for", "repeat"] as Kind[]) {
    let now = src;
    for (const c of turnStep(src, 0, kind).changes) {
      assert.doesNotMatch(now.slice(c.from, c.to), /v|neighbours|all/, kind);
      now = applied(now, [c]);
    }
  }
});

test("a line of the head is put in its place, over an empty line", () => {
  const add = (src: string, part: HeadPart) => seen(src, addHead(src, part, "A"));
  assert.equal(add("x <- 1", "input"), "Input: A|\n\nx <- 1");
  assert.equal(add("\nx <- 1", "input"), "Input: A|\n\nx <- 1");
  assert.equal(add("Input: a\n\nx <- 1", "title"), "Algorithm: A|\nInput: a\n\nx <- 1");
  assert.equal(add("Algorithm: a\nOutput: b\n\nx <- 1", "input"), "Algorithm: a\nInput: A|\nOutput: b\n\nx <- 1");
  assert.equal(add("Algorithm: a", "output"), "Algorithm: a\nOutput: A|");
  assert.equal(add("", "title"), "Algorithm: A|");
});

test("a place in the text is in a field, or by the one next to it", () => {
  const at = (src: string) => {
    const f = fieldAt(rows(src.replace("|", "")), src.indexOf("|"));
    return f && [f.row, f.field, f.caret];
  };
  assert.deepEqual(at("for each v| in G"), [0, 0, 1]);
  assert.deepEqual(at("for each v i|n G"), [0, 1, 0]);
  assert.deepEqual(at("fo|r each v in G"), [0, 0, 0]);
  assert.deepEqual(at("a\n  |b"), [1, 0, 0]);
  assert.deepEqual(at("a\n|\nb"), [0, 0, 1]);
  assert.deepEqual(at("x <- 1  // w|hy"), [0, 2, 1]);
  assert.deepEqual(at("x <- …|"), [0, 1, 0]);
  assert.deepEqual(at("el|se"), [0, 0, 0]);
  assert.equal(at("|"), null);
});

test("a field that two people type in holds what both typed, and the caret stays by its words", () => {
  /** `mine` with `|` where the caret is, typed on `was`, when the note says `now`. */
  const both = (was: string, mine: string, now: string) => {
    const { text, at } = joined(was, mine.replace("|", ""), now, [mine.indexOf("|")]);
    return `${text.slice(0, at[0])}|${text.slice(at[0])}`;
  };
  // nothing on the way here: what the note says, the caret after the same words
  assert.equal(both("a + b", "a +| b", "2 * a + b"), "2 * a +| b");
  assert.equal(both("a + b", "a +| b", "a + b + c"), "a +| b + c");
  assert.equal(both("a + b", "a + b|", "a"), "a|");
  assert.equal(both("a + b", "a |+ b", ""), "|");
  // a space or a word on its way to the note stays, wherever the other typed
  assert.equal(both("edge", "edge in|", "an edge"), "an edge in|");
  assert.equal(both("edge", "edge in|", "edge e"), "edge e in|");
  assert.equal(both("a b", "a か| b", "a b c"), "a か| b c");
  assert.equal(both("a b", "| a b", "a b c"), "| a b c");
  // the same words changed: the other's, then one's own
  assert.equal(both("one two three", "one 2| three", "one four three"), "one four2| three");
  assert.equal(both("one two three", "one 2| three", "zero"), "zero2|");
  assert.equal(both("x", "y|", "z"), "zy|");
  assert.equal(both("x", "x |", ""), " |");
});

test("letters typed in a step as somebody else takes it away are told from any other change", () => {
  const src = "x <- 1\nif x > 2\n  y <- 3\nreturn y",
    left = (was: string, words: string, now: string) => {
      const change = strayed(was, row(was, words), now);
      return change && applied(now, [change]);
    };
  // the last step: its line went with the line end before it, and what was typed at its end stays on that line
  assert.equal(left(`${src}12`, "return", "x <- 1\nif x > 2\n  y <- 312"), "x <- 1\nif x > 2\n  y <- 3");
  // a step that begins at the line's start: what was typed there stands before the next step
  assert.equal(left(src, "x", "xif x > 2\n  y <- 3\nreturn y"), "if x > 2\n  y <- 3\nreturn y");
  // the choice that the step is in
  const last = "x <- 1\nif x > 2\n  y <- 34";
  assert.equal(left(last, "y", "x <- 14"), "x <- 1");
  // the only step
  assert.equal(left("x <- 12", "x", "2"), "");
  // the step went with all that was typed; its line was joined to the one before; it is there, and another one changed
  for (const now of ["x <- 1\nif x > 2\n  y <- 3", "x <- 1\nif x > 2\n  y <- 3return y", src.replace("1", "12"), src])
    assert.equal(left(src, "return", now), null);
  assert.equal(left(src, "return", `${src} + 1`), null);
});

test("a step can go to every place but into itself, and an else stays behind its choice", () => {
  const src = "a\nwhile b\n  c\nif d\n  e\nelse\n  f\ng",
    says = (k: number) => (k < 0 ? "" : src.split("\n")[k].trim()),
    gaps = (what: string | Kind, isNew = false) =>
      gapsFor(src, isNew ? (what as Kind) : row(src, what)).map((g) => `${says(g.in)}:${says(g.before)}`);
  const all = [":a", ":while b", ":if d", ":g", ":", "while b:c", "while b:", "if d:e", "if d:", "else:f", "else:"];
  assert.deepEqual(gaps("do", true), all);
  assert.deepEqual(gaps("a"), all);
  // a loop not into itself; an `if` takes its else along
  assert.deepEqual(
    gaps("while"),
    all.filter((g) => !g.startsWith("while")),
  );
  assert.deepEqual(gaps("if"), [":a", ":while b", ":if d", ":g", ":", "while b:c", "while b:"]);
  // an else only where a choice has none; an else if before one too
  assert.deepEqual(gaps("else"), [":else", ":g"]);
  assert.deepEqual(gaps("else", true), []);
  assert.deepEqual(gaps("elif", true), [":else"]);
  assert.deepEqual(gapsFor("", "set"), [{ in: -1, before: -1 }]);
});

test("a step is moved with all that is in it, at the level it comes to", () => {
  const src = "a\nwhile b\n    c\n\n    if d\n      e\n    else\n      f\ng",
    move = (words: string, to: string, before = "") => {
      const k = (w: string) => (w ? row(src, w) : -1),
        e = moveStep(src, k(words), { in: k(to), before: k(before) });
      return e && applied(src, e.changes);
    };
  assert.equal(move("a", ""), "while b\n    c\n\n    if d\n      e\n    else\n      f\ng\na");
  assert.equal(move("g", "", "a"), "g\na\nwhile b\n    c\n\n    if d\n      e\n    else\n      f");
  assert.equal(move("a", "while", "c"), "while b\n    a\n    c\n\n    if d\n      e\n    else\n      f\ng");
  assert.equal(move("c", "else"), "a\nwhile b\n\n    if d\n      e\n    else\n      f\n      c\ng");
  assert.equal(move("if", "", "g"), "a\nwhile b\n    c\n\nif d\n  e\nelse\n  f\ng");
  // into an empty loop, and out of one that is empty then
  assert.equal(applied("while a\nb", moveStep("while a\nb", 1, { in: 0, before: -1 })!.changes), "while a\n  b");
  assert.equal(applied("while a\n\tb", moveStep("while a\n\tb", 1, { in: -1, before: 0 })!.changes), "b\nwhile a");
  // where it is, or in itself: nothing
  for (const [words, to, before] of [
    ["a", "", "a"],
    ["a", "", "while"],
    ["g", ""],
    ["e", "if"],
    ["while", "if"],
  ])
    assert.equal(move(words, to, before), null, words);
});

test("a step goes past the lines where nobody writes: those that stay keep every character", () => {
  const src = "a\nb\nc\nd",
    changes = (others: number[]) => moveStep(src, 1, { in: -1, before: 3 }, others)!.changes;
  const [taken, round] = [changes([]), changes([2])];
  assert.deepEqual(taken, [
    { from: 6, to: 6, insert: "b\n" },
    { from: 2, to: 4, insert: "" },
  ]);
  assert.deepEqual(round, [
    { from: 4, to: 6, insert: "" },
    { from: 2, to: 2, insert: "c\n" },
  ]);
  assert.equal(applied(src, taken), applied(src, round));
  assert.deepEqual(changes([2, 5]), taken, "somebody in both: the step");
  assert.deepEqual(changes([0]), taken, "somebody somewhere else");
});

test("the arrow keys take a step past the next one, out of its loop, and into the one above", () => {
  const press = (src: string, words: string, key: string) => {
    const k = row(src, words),
      gap = gapBy(src, k, key),
      e = gap && moveStep(src, k, gap);
    return e && applied(src, e.changes);
  };
  const src = "a\nif b\n  c\n  d\nelse\n  e\nf";
  assert.equal(press(src, "a", "ArrowUp"), null);
  assert.equal(press(src, "a", "ArrowDown"), "if b\n  c\n  d\nelse\n  e\na\nf");
  assert.equal(press(src, "f", "ArrowUp"), "a\nf\nif b\n  c\n  d\nelse\n  e");
  assert.equal(press(src, "if", "ArrowUp"), "if b\n  c\n  d\nelse\n  e\na\nf");
  assert.equal(press(src, "d", "ArrowUp"), "a\nif b\n  d\n  c\nelse\n  e\nf");
  assert.equal(press(src, "d", "ArrowDown"), null);
  assert.equal(press(src, "c", "ArrowLeft"), "a\nif b\n  d\nelse\n  e\nc\nf");
  assert.equal(press(src, "a", "ArrowLeft"), null);
  assert.equal(press(src, "f", "ArrowRight"), "a\nif b\n  c\n  d\nelse\n  e\n  f");
  assert.equal(press(src, "d", "ArrowRight"), null, "no loop above it");
  assert.equal(press(src, "else", "ArrowDown"), null);
  assert.equal(press(src, "a", "x"), null);
});

test("letters typed in a step as somebody moves it, or before they undo that, come to it", () => {
  /** `was` and `now`, with `|` where the caret is; the text then. */
  const back = (was: string, now: string) => {
    const [a, b] = [was, now].map((t) => t.replace("|", "")),
      found = gathered(a, b, was.indexOf("|"), now.indexOf("|")),
      text = found && applied(b, found.changes);
    return found && found.caret >= 0 ? `${text!.slice(0, found.caret)}|${text!.slice(found.caret)}` : text;
  };
  // on their way as the step went down, up, or to another level: they stand beside the place that it left
  assert.equal(back("a\nc <- 1 + 12|\nb", "a\n + 12|b\nc <- 1"), "a\nb\nc <- 1 + 12|");
  assert.equal(back("a\nb\nc <- 1 + 12|", "c <- 1\na\nb + 12|"), "c <- 1 + 12|\na\nb");
  assert.equal(back("while a\n  c <- 1x|2\nb\n", "while a\nx|b\nc <- 12\n"), "while a\nb\nc <- 1x|2\n");
  assert.equal(back("a\nz| <- …\nb", "a\nz|b\n… <- …"), "a\nb\nz| <- …");
  // typed by somebody else since the move that is undone
  assert.equal(back("while a\n  b\n  c <- 1 + 2\nd", "while a\n  c <- 1\n  b\n + 2d"), "while a\n  c <- 1 + 2\n  b\nd");
  assert.equal(back("a\nc <- 3\n", "c <- 2\na\n3"), "c <- 3\na\n");
  // they went with it, or there are none: the caret goes to the step
  assert.equal(back("a\nc <- 1 + 12|\nb\nd", "a\n|b\nc <- 1\nd"), "a\nb\nc <- 1 + 12|\nd");
  assert.equal(back("a\nc <- 1|\nb", "a\n|b\nc <- 1"), "a\nb\nc <- 1|");
  // any other change: a line taken away, letters taken out, a line put in, the lines round it moved
  for (const now of ["a\n|b", "a\nc <- 1|\nb", "a\nz\nc <- 1|\nb", "b\na\nc <- 1 + 12|", "a\n + 12|b"])
    assert.equal(back("a\nc <- 1 + 12|\nb", now), null, now);
});
