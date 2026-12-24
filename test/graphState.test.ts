// The Graph page's layout and the tree's root (client/state/graph.ts), kept in the address, and the two things the page
// asks beside it: where the tree starts (client/graphLinks.ts) and a file's link (client/linkText.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "../client/api.ts";
import { treeRoot } from "../client/graphLinks.ts";
import { linkText } from "../client/linkText.ts";
import { firstGraph, type GraphAction, graphParams, graphReducer, type GraphState } from "../client/state/graph.ts";
import { firstPage, pageReducer } from "../client/state/page.ts";

const after = (s: GraphState, ...actions: GraphAction[]) => actions.reduce(graphReducer, s);

test("Set as root shows the tree from that note, and the key goes back through the roots before it", () => {
  const graph = firstGraph();
  assert.deepEqual(graph, { layout: "graph", root: null, back: [] });
  const twice = after(graph, { type: "graph/root", root: "a.md" }, { type: "graph/root", root: "b/c.md" });
  assert.deepEqual(twice, { layout: "tree", root: "b/c.md", back: [null, "a.md"] });
  assert.deepEqual(after(twice, { type: "graph/back" }), { layout: "tree", root: "a.md", back: [null] });
  assert.deepEqual(after(twice, { type: "graph/back" }, { type: "graph/back" }).root, null, "where it began");
  assert.equal(after(graph, { type: "graph/back" }), graph, "nothing to go back to");

  // the root itself, from the graph: only the layout changes
  const flat = after(twice, { type: "graph/layout", layout: "graph" });
  assert.deepEqual(after(flat, { type: "graph/root", root: "b/c.md" }), twice);
});

test("the address keeps the layout and the root, and only a tree has one", () => {
  const s = after(firstGraph(), { type: "graph/root", root: "a.md" });
  assert.deepEqual(graphParams(s), { layout: "tree", root: "a.md" });
  assert.deepEqual(firstGraph({ layout: "tree", root: "a.md" }), { ...s, back: [] });
  assert.deepEqual(graphParams(firstGraph({ layout: "tree" })), { layout: "tree", root: null });
  assert.deepEqual(graphParams(after(s, { type: "graph/layout", layout: "graph" })), { layout: null, root: null });
  assert.deepEqual(firstGraph({ layout: "spiral", root: "a.md" }), firstGraph(), "a layout there isn't is the graph");
  assert.equal(firstPage({ graph: { layout: "tree" } }).graph.layout, "tree");
});

test("a root renamed, or in a folder that moves, stays the root", () => {
  const s = after(firstGraph(), { type: "graph/root", root: "lab/a.md" }, { type: "graph/root", root: "lab.md" });
  const page = pageReducer({ ...firstPage(), graph: s }, { type: "graph/moved", from: "lab", to: "old/lab" });
  assert.deepEqual([page.graph.root, page.graph.back], ["lab.md", [null, "old/lab/a.md"]]);
});

test("the tree starts at the note asked for, else at the hub's start note, if it is drawn", () => {
  const nodes = ["index.md", "a.md", "guide/start.md"];
  assert.equal(treeRoot(nodes, "a.md"), "a.md");
  assert.equal(treeRoot(nodes, null), "index.md");
  assert.equal(treeRoot(nodes, "gone.md", "guide/start.md"), "guide/start.md");
  assert.equal(treeRoot(["a.md"], null), null, "neither: the graph's own choice");
});

test("a link is the file's name, or its path where another file has that name", () => {
  const items = ["a.md", "lab/run.md", "old/Run.md", "lab/data.csv"].map((path) => ({ path }) as Item);
  assert.equal(linkText(items, "a.md"), "[[a]]");
  assert.equal(linkText(items, "lab/run.md"), "[[lab/run]]");
  assert.equal(linkText(items, "lab/data.csv"), "[[data.csv]]");
});
