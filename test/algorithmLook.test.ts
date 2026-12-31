// An algorithm block as it is drawn (shared/reader/algorithm.ts, malachite#718): its formulas and words, the text of a
// note staying text, a heading and nested lists, the number counted in the note, and a [[link]] in a step: drawn, and
// counted and rewritten as any link. The tests of the whole renderer need the build (dist/render.js).
import "./ownFolders.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { parse as parseNote } from "../server/note.ts";
import { rewriteLinks } from "../server/noteIndex.ts";
import { RENDER_JS, renderModule } from "../server/reader.ts";
import { algorithmHtml } from "../shared/reader/algorithm.ts";
import { wikiParts } from "../shared/wikilink.ts";

const built = fs.existsSync(RENDER_JS) ? false : "no dist/render.js (npm run build)";
const draw = (src: string, o: { number?: number; level?: number } = {}) =>
  algorithmHtml(src, {
    number: o.number ?? 1,
    level: o.level ?? 2,
    link: (x) => {
      const w = wikiParts(x);
      return w && `<a data-x="${w.target}|${w.part}">${w.label}</a>`;
    },
  });
/** The drawing as it reads: italics /x/, bold *x*, an index x_{1}, a power x^{2}, one line a row. */
const read = (src: string) =>
  draw(src)
    .replace(/<\/li>|<\/p>|<\/h\d>|<\/div>/g, "\n")
    .replace(/<i>(.*?)<\/i>/g, "/$1/")
    .replace(/<b>(.*?)<\/b>/g, "*$1*")
    .replace(/<sub>(.*?)<\/sub>/g, "_{$1}")
    .replace(/<sup>(.*?)<\/sup>/g, "^{$1}")
    .replace(/<span aria-hidden="true">▷ <\/span>/g, "▷ ")
    .replace(/<span class="algo-n">(\d+)<\/span>/g, "$1 ")
    .replace(/<[^>]+>/g, "")
    .split("\n")
    .filter(Boolean);
/** A step's words as drawn. */
const step = (line: string) => read(line).at(-1)!.replace(/^1 /, "");

test("a formula: signs, indexes, powers and Greek names, the names slanted", () => {
  assert.equal(step("x <- a <= b != c >= d"), "/x/ ← /a/ ≤ /b/ ≠ /c/ ≥ /d/");
  assert.equal(step("y <- x_(i+1)^2 - a_max * b_1"), "/y/ ← /x/_{/i/+1}^{2} − /a/_{max} · /b/_{1}");
  assert.equal(step("t <- alpha * Delta + inf, sqrt(x), ..."), "/t/ ← /α/ · /Δ/ + ∞, √(/x/), …");
  assert.equal(step("k <- k^-1 -> x"), "/k/ ← /k/^{−1} → /x/");
  assert.equal(step("n <- n mod 2 and not m"), "/n/ ← /n/ mod 2 and not /m/");
  assert.equal(step('u <- "the nearest node"'), "/u/ ← the nearest node");
  assert.equal(step("x <-"), "/x/ ← …");
});

test("words: the names the steps work with are drawn as in a formula, the article a stays a word", () => {
  const all = read(`Algorithm: Visit
Input: a graph G, a node s and the node's list a
Output: A tour of G, e.g. from s

for each v in the neighbours of s
  if a is not in the list of v
    a <- s + 1  // see https://example.org/a and a new node`);
  assert.equal(all[1], "*Input:* a graph G, a node /s/ and the node&#39;s list /a/".replace("&#39;", "'"));
  assert.equal(all[2], "*Output:* A tour of G, e.g. from /s/");
  assert.equal(all[3], "1 *for each* /v/ *in* the neighbours of /s/");
  assert.equal(all[4], "2 *if* /a/ is not in the list of /v/");
  assert.equal(all[5], "3 /a/ ← /s/ + 1▷ see https://example.org/a and a new node");
});

test("a remark of the title, the input or the output stands a space behind its words", () => {
  assert.deepEqual(read("Algorithm: Sum // of a list\nInput: x // the list\nOutput: s // what it comes to"), [
    "*Algorithm 1* Sum ▷ of a list",
    "*Input:* x ▷ the list",
    "*Output:* s ▷ what it comes to",
  ]);
});

test("the text of a note stays text, wherever it stands", () => {
  const out = draw(`Algorithm: <img src=x onerror=alert(1)>
Input: <script>alert(1)</script>
<b>bold</b> "<i>" // <script>
x <- "</span><script>"
if x < y && y > z
  y <- [[<b>|<i>]]`);
  assert.doesNotMatch(out, /<script|<img|<i>"|<b>bold/);
  assert.match(out, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(out, /&lt;script&gt;/);
  assert.match(out, /aria-label="Algorithm 1: &lt;img/);
});

test("a heading and nested lists, the lines numbered through, each with its line of the block", () => {
  const out = draw("Algorithm: Sum\r\n\r\nfor i from 1 to n\r\n\r\n  x <- x + i\r\n  y <- y\r\nreturn x", {
    number: 3,
    level: 4,
  });
  assert.match(out, /^<div class="algo" role="group" aria-label="Algorithm 3: Sum">/);
  assert.match(out, /<h4 class="algo-title" data-line="0"><b>Algorithm 3<\/b> Sum<\/h4>/);
  assert.deepEqual(
    [...out.matchAll(/data-line="(\d+)"><span class="algo-n">(\d+)/g)].map((m) => `${m[1]}:${m[2]}`),
    ["2:1", "4:2", "5:3", "6:4"],
  );
  assert.equal(out.match(/<ol/g)?.length, 2);
  assert.match(out, /<ol class="algo-steps" role="list"><li>.*<ol role="list"><li>.*<\/li><\/ol><\/li><li>/);
  // no title: the number alone; no steps: no list
  const bare = draw("");
  assert.match(bare, /<h2 class="algo-title" data-line="0"><b>Algorithm 1<\/b><\/h2>/);
  assert.doesNotMatch(bare, /<ol/);
});

test("a link in a step, a remark and the head is drawn by the page's own", () => {
  const out = draw(
    "Algorithm: [[Sort]]\nInput: see [[a/b#Part|that]]\nrun [[Solver]]\nx <- [[y]]  // [[#Ports]] [[#]]",
  );
  assert.deepEqual(
    [...out.matchAll(/data-x="([^"]*)"/g)].map((m) => m[1]),
    ["Sort|", "a/b|Part", "Solver|", "y|", "|Ports"],
  );
  assert.match(out, /\[\[#\]\]/);
});

test("a link in a step counts as the note's, and a rename rewrites it", () => {
  const note = `# A

\`\`\`algorithm
run [[solver]]  // \`[[not]]\` [[https://example.org]]
x <- [[solver|the other]]
\`\`\`

\`\`\`algorithm python
[[code]]
\`\`\`
`;
  assert.deepEqual(parseNote(note).links, ["solver"]);
  const r = rewriteLinks(note, new Map([["solver", "lab/solver"]]));
  assert.equal(r.count, 2);
  assert.equal(r.text, note.replace("run [[solver]]", "run [[lab/solver]]").replace("[[solver|", "[[lab/solver|"));
});

test("the renderer draws it in a note, a callout and an embed, numbered in the note", { skip: built }, async () => {
  const { renderer, renderNote } = await renderModule();
  const block = (title: string, more = "") => `\`\`\`algorithm\nAlgorithm: ${title}\n${more}\`\`\``;
  const notes: Record<string, string> = { "other.md": `# Other\n\n${block("Three")}\n` };
  const missed: string[] = [];
  const hub = {
    resolve: (l: string) => (l in notes || `${l}.md` in notes ? `${l.replace(/\.md$/, "")}.md` : null),
    file: (p: string) => (p in notes ? { size: notes[p].length, text: notes[p] } : undefined),
    miss: (m: { target: string }) => missed.push(m.target),
  };
  const md = `# A\n\n${block("One", "see [[other]] and [[gone]]\n")}\n\n## B\n\n> [!note]\n> \`\`\`algorithm\n> Algorithm: Two\n> \`\`\`\n\n\`\`\`algorithm python\nx\n\`\`\`\n`;
  const html = renderNote(hub, "a.md", md);
  assert.deepEqual(
    [...html.matchAll(/<(h\d) class="algo-title" data-line="0"><b>(Algorithm \d)<\/b> (\w+)/g)].map((m) => m.slice(1)),
    [
      ["h2", "Algorithm 1", "One"],
      ["h3", "Algorithm 2", "Two"],
    ],
  );
  assert.match(html, /<a class="wl" data-wl="other\.md">other<\/a>/);
  assert.match(html, /class="wl miss" data-wl="gone"/);
  assert.deepEqual(missed, ["gone"]);
  assert.match(html, /<code class="language-algorithm">x/); // with more words after it, it is code
  // the same renderer, the next note: from 1 again
  const again = renderer(hub, "a.md");
  assert.match(again(md), /Algorithm 1/);
  assert.match(again(md), /<b>Algorithm 1<\/b> One/);
  // an embedded note draws its own
  assert.match(renderNote(hub, "a.md", "![[other]]\n"), /<b>Algorithm 1<\/b> Three/);
});
