// The Graph page's layout, shared: the graph, or a tree read from one note. It is kept in the address
// (?layout=tree&root=<path>), so a reload opens on it. `root` is the note chosen with Set as root (null: the one the
// tree starts from by itself, `treeRoot` in client/graphLinks.ts), and `back` the ones before it, which the key beside
// Filter goes back through.
// Pure; test/graphState.test.ts runs it.
import type { GraphLayout } from "@paperboatlab/ui/graph";

export type GraphState = { layout: GraphLayout; root: string | null; back: (string | null)[] };

export type GraphAction =
  | { type: "graph/layout"; layout: GraphLayout }
  /** Set as root: the tree from that note, also from the graph. */
  | { type: "graph/root"; root: string }
  | { type: "graph/back" }
  /** A file or folder renamed or moved: the roots in it follow. */
  | { type: "graph/moved"; from: string; to: string };

/** The page as the window opens, from the address. */
export const firstGraph = (kept: { layout?: string; root?: string } = {}): GraphState =>
  kept.layout === "tree"
    ? { layout: "tree", root: kept.root || null, back: [] }
    : { layout: "graph", root: null, back: [] };

/** What the address says of it. */
export const graphParams = (s: GraphState): { layout: string | null; root: string | null } =>
  s.layout === "tree" ? { layout: "tree", root: s.root } : { layout: null, root: null };

export function graphReducer(s: GraphState, a: GraphAction): GraphState {
  switch (a.type) {
    case "graph/layout":
      return a.layout === s.layout ? s : { ...s, layout: a.layout };
    case "graph/root":
      return a.root === s.root
        ? graphReducer(s, { type: "graph/layout", layout: "tree" })
        : { layout: "tree", root: a.root, back: [...s.back, s.root] };
    case "graph/back":
      return s.back.length ? { ...s, root: s.back.at(-1)!, back: s.back.slice(0, -1) } : s;
    case "graph/moved": {
      const now = (p: string | null) =>
        p === a.from || p?.startsWith(`${a.from}/`) ? a.to + p.slice(a.from.length) : p;
      return { ...s, root: now(s.root), back: s.back.map(now) };
    }
  }
}
