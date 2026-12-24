// The Graph page: the hub's notes and files with their links, as a graph or as a tree read from one note, following the
// current view as the Views page does.
import { Key, Menu, Panel, Segmented } from "@paperboatlab/ui";
import { firstRoot } from "@paperboatlab/ui/graph";
import { useMemo, useState } from "react";
import type { Item } from "./api.ts";
import { graphName, HubGraph } from "./Graph.tsx";
import { type Link, treeRoot, viewGraph } from "./graphLinks.ts";
import { HELP } from "./help.ts";
import { linkText } from "./linkText.ts";
import { useGraph, useLayout, useViews } from "./state/context.tsx";
import { useViewEdit } from "./useViewEdit.ts";
import { count } from "./viewFiles.ts";
import { LostView, ViewFilters, ViewMenu } from "./ViewFilters.tsx";

export function GraphPage({
  allLinks,
  copy,
  current,
  fail,
  glance,
  items,
  mdCount,
  ro,
  start,
  wsId,
}: {
  allLinks: Link[];
  copy: (text: string, what: string) => void;
  current: string | null;
  fail: (e: unknown) => void;
  glance: (p: string) => void;
  items: Item[];
  mdCount: number;
  ro: boolean;
  /** The hub's start note (its reader's), once it is known. */
  start?: string;
  wsId: string | null;
}) {
  const { setPage } = useLayout();
  const { view, lost, isFiltered, isWhole, back, showWhole, goBack } = useViews();
  const { setFilter } = useViewEdit({ readOnly: ro, fail });
  const graph = useGraph(),
    tree = graph.layout === "tree";
  // a file right-clicked: its menu, where the pointer was
  const [menu, setMenu] = useState<{ path: string; x: number; y: number } | null>(null);
  // the current view: the notes its filter matches and the links among them
  const drawn = useMemo(() => viewGraph(items, allLinks, view), [items, allLinks, view]);
  const notes = isFiltered ? drawn.nodes.length : mdCount;

  // where the tree starts, and where it started before
  const wanted = tree || !!menu,
    before = graph.back.at(-1);
  const [root, earlier] = useMemo(() => {
    const from = (asked: string | null) =>
      treeRoot(drawn.nodes, asked, start) ??
      firstRoot(
        drawn.nodes,
        drawn.links.map((l) => ({ source: l.from, target: l.to, back: l.back })),
      );
    return wanted ? [from(graph.root), before === undefined ? undefined : from(before)] : [];
  }, [wanted, drawn, start, graph.root, before]);

  const open = (p: string) => {
    glance(p);
    setPage("notes");
  };
  return (
    <Panel
      help={HELP.graph}
      name="Graph"
      showName={false}
      className="graphpage"
      count={<GraphCount name={view.name} notes={notes} links={drawn.links.length} />}
      tools={
        <>
          {(isFiltered || (isWhole && back !== undefined)) && (
            <Key size="sm" aria-pressed={isWhole} onClick={isWhole ? goBack : showWhole}>
              Whole hub
            </Key>
          )}
          <ViewMenu />
        </>
      }
    >
      <LostView lost={lost} />
      <div className="vbar">
        <ViewFilters items={items} view={view} setFilter={setFilter} />
        {tree && earlier && earlier !== root && (
          <Key size="sm" className="earlier" onClick={graph.goBack}>
            <span dir="auto">
              ←{" "}
              {graphName(
                earlier,
                items.find((i) => i.path === earlier),
              )}
            </span>
          </Key>
        )}
        <Segmented
          size="sm"
          label="Layout"
          value={graph.layout}
          onChange={graph.setLayout}
          options={[
            { value: "graph", label: "Graph" },
            { value: "tree", label: "Tree" },
          ]}
        />
      </div>
      <div className="gbody">
        {isFiltered && drawn.nodes.length === 0 ? (
          <p className="empty-state">No note matches this view.</p>
        ) : (
          <HubGraph
            focus={current}
            links={allLinks}
            items={items}
            view={view}
            hub={wsId ?? undefined}
            layout={graph.layout}
            root={root}
            onOpen={open}
            onMenu={(path, at) => setMenu({ path, ...at })}
          />
        )}
      </div>
      {menu && (
        <div className="ctxmenu" style={{ left: menu.x, top: menu.y }}>
          <Menu
            label="File"
            onClose={() => setMenu(null)}
            items={[
              { id: "open", label: "Open", run: () => open(menu.path) },
              ...(tree && menu.path === root
                ? []
                : [
                    {
                      id: "root",
                      label: "Set as root",
                      // the graph's own root: only the layout changes, with nothing to go back to
                      run: () => (menu.path === root ? graph.setLayout("tree") : graph.setRoot(menu.path)),
                    },
                  ]),
              { id: "copy", label: "Copy link", icon: "copy", run: () => copy(linkText(items, menu.path), "Link") },
            ]}
          />
        </div>
      )}
    </Panel>
  );
}

/** The Graph's head: the view it follows, in the kit's head title (`.panel-head b`, as the Views page's name; long names are cut short, the whole name in the tooltip), then its counts. */
function GraphCount({ name, notes, links }: { name: string; notes: number; links: number }) {
  return (
    <span className="gcount">
      <b className="gname" title={name} dir="auto">
        {name}
      </b>
      <span className="gnum">
        {" · "}
        {count(notes, "note")}
        {" · "}
        {count(links, "link")}
      </span>
    </span>
  );
}
