// What the Graph page (GraphPage.tsx) and the Links card's local graph draw: the kit's note graph over the hub's links.
// Every node shows its file type (icon and colour, as the file tree); the open note has the ring.
import { type GraphLayout, NoteGraph, type GraphNode } from "@paperboatlab/ui/graph";
import { fileIconFor } from "@paperboatlab/ui/files";
import { baseName } from "@paperboatlab/ui/workspace";
import { useMemo } from "react";
import type { Item } from "./api.ts";
import { type Link, hubLinks, viewGraph } from "./graphLinks.ts";
import type { View } from "./viewFiles.ts";

export { type Link, hubLinks };

/** The notes one link from `from`, either way, and the links among them: the local graph. */
export function around(from: string, links: Link[]) {
  const seen = new Set([from]);
  for (const l of links) {
    if (l.from === from) seen.add(l.to);
    if (l.to === from) seen.add(l.from);
  }
  return { nodes: [...seen], links: links.filter((l) => seen.has(l.from) && seen.has(l.to)) };
}

/** What the graph calls a file: a note by its title, any other by its name. */
export const graphName = (path: string, item: Item | undefined) => (item?.type === "md" ? item.title : baseName(path));

/** The whole hub (every note, and every file a note links to), or with `local` the open note's neighbours. With a
 *  `view` whose filter is set, only the notes it matches and the links among them (`local` ignores it).
 *  `layout` and `root`: the graph, or the tree from that note. */
export function HubGraph({
  focus,
  links,
  items,
  local = false,
  view,
  hub,
  layout,
  root,
  onOpen,
  onMenu,
}: {
  focus: string | null;
  links: Link[];
  items: Item[];
  local?: boolean;
  view?: View;
  hub?: string;
  layout?: GraphLayout;
  root?: string;
  onOpen: (p: string) => void;
  onMenu?: (p: string, at: { x: number; y: number }) => void;
}) {
  const { nodes, edges } = useMemo(() => {
    const byPath = new Map(items.map((i) => [i.path, i]));
    const g = local && focus ? around(focus, links) : viewGraph(items, links, local ? undefined : view);
    const nodes: GraphNode[] = g.nodes.map((p) => {
      const it = byPath.get(p);
      const { icon, tone } = fileIconFor(baseName(p), "file"); // as the file tree draws it
      return { id: p, label: graphName(p, it), icon, tone, missing: !it };
    });
    return { nodes, edges: g.links.map((l) => ({ source: l.from, target: l.to, count: l.count, back: l.back })) };
  }, [focus, links, items, local, view]);
  return (
    <NoteGraph
      nodes={nodes}
      links={edges}
      focus={focus ?? undefined}
      compact={local}
      keep={hub}
      layout={layout}
      root={root}
      onOpen={onOpen}
      onMenu={onMenu}
      ariaLabel={local ? "Local graph" : "Hub graph"}
    />
  );
}
