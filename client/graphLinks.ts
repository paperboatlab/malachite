// The hub's links as the graph's edges: what the Graph page and the Links card's local graph draw.
import type { Item } from "../shared/types.ts";
import { mdResolver } from "../shared/reader/paths.ts";
import { isFiltered, itemsOf, type View } from "./viewFiles.ts";

/** One edge for a pair: `count` links, both ways added; `back`: `to` links to `from` as well. */
export type Link = { from: string; to: string; count?: number; back?: true };

/** How many notes link to `p`, as the Backlinks card counts them. */
export const backlinksOf = (links: Link[], p: string) =>
  links.filter((l) => l.to === p || (l.back && l.from === p)).length;

/** Every resolved link in the hub, as weighted undirected edges: `[[ ]]` links as `resolve` finds them from their note,
 *  Markdown links and images by their path from the note's folder (exactly, or that path's note). A note that names a
 *  file twice (`[[x]]` and `[t](x.md)`) adds both occurrences to its pair. */
export function hubLinks(items: Item[], resolve: (l: string, from: string) => string | null): Link[] {
  const out: Link[] = [],
    has = new Set(items.map((i) => i.path)),
    md = mdResolver((p) => has.has(p)),
    seen = new Map<string, number>();
  const add = (from: string, to: string | null) => {
    if (!to || to === from) return;
    const key = from < to ? `${from}\n${to}` : `${to}\n${from}`,
      at = seen.get(key);
    if (at !== undefined) {
      const l = out[at]!;
      l.count = (l.count ?? 1) + 1;
      if (l.from !== from) l.back = true;
    } else {
      seen.set(key, out.length);
      out.push({ from, to });
    }
  };
  for (const it of items) {
    for (const l of it.linkOccurrences ?? it.links) add(it.path, resolve(l, it.path));
    for (const l of it.mdLinkOccurrences ?? it.mdLinks ?? []) add(it.path, md(l, it.path));
  }
  return out;
}

/** The note a tree of the graph starts from: the one `asked` for, or else the hub's `start` note; null when neither is
 *  drawn (the kit then takes the one whose links lead to the most files). */
export function treeRoot(nodes: string[], asked: string | null, start = "index.md"): string | null {
  return [asked, start].find((p) => p && nodes.includes(p)) ?? null;
}

/** What the Graph page draws: with no filter set, the whole hub (every note, and every file a note links to); with
 *  the view's filter, only the notes it matches (`itemsOf`, the board's own function) and the links among them. */
export function viewGraph(items: Item[], links: Link[], view: View | undefined): { nodes: string[]; links: Link[] } {
  if (!view || !isFiltered(view)) {
    const notes = items.filter((i) => i.type === "md").map((i) => i.path);
    return { nodes: [...new Set([...notes, ...links.map((l) => l.to)])], links };
  }
  const shown = new Set(itemsOf(items, view).map((i) => i.path));
  return { nodes: [...shown], links: links.filter((l) => shown.has(l.from) && shown.has(l.to)) };
}
