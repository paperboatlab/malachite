// Which lines a window wrote into a file, so that another's Keep mine that takes one is told (client/ownLines.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { OwnLines } from "../client/ownLines.ts";

const NOTE = "# Tank\n\nalpha line\n\nbeta line\n";

test("a line written here that a Keep mine took is this window's; one it only read isn't", () => {
  const own = new OwnLines();
  assert.equal(own.has("a.md"), false);
  const mine = NOTE.replace("beta line", "beta line mine");
  own.wrote("a.md", NOTE, mine);
  assert.equal(own.has("a.md"), true);
  assert.equal(own.taken("a.md", mine, mine.replace("beta line mine", "beta line theirs")), true);
  assert.equal(own.taken("a.md", mine, mine.replace("alpha line", "alpha theirs")), false, "not written here");
  assert.equal(own.taken("a.md", mine, mine), false);
  assert.equal(own.taken("b.md", mine, NOTE), false, "another file");
  // moved within the file, or indented: still there
  assert.equal(own.taken("a.md", mine, "beta line mine\n# Tank\n\n  alpha line\n"), false);
  // gone before that Keep mine: not its doing
  assert.equal(own.taken("a.md", NOTE, NOTE.replace("alpha line", "alpha theirs")), false);
});

test("a line changed here again is the new one; blank lines and brackets count for nothing", () => {
  const own = new OwnLines();
  own.wrote("m.py", "", "def f():\n    x = [\n    ]\n\n");
  own.wrote("m.py", "def f():\n    x = [\n    ]\n\n", "def g():\n    x = [\n    ]\n\n");
  assert.equal(own.taken("m.py", "def f():\n", ""), false, "the old line isn't this window's any more");
  assert.equal(own.taken("m.py", "def g():\n    ]\n", "    pass\n"), true);
  assert.equal(own.taken("m.py", "    ]\n\n", ""), false);
});

test("a rename takes the lines along, another hub forgets them", () => {
  const own = new OwnLines();
  own.wrote("data/a.md", "", "one\n");
  own.moved("data", "runs");
  assert.equal(own.has("data/a.md"), false);
  assert.equal(own.taken("runs/a.md", "one\n", "two\n"), true);
  own.clear();
  assert.equal(own.has("runs/a.md"), false);
});
