// Ctrl K's rows (the kit's Search): the window's commands, then the hub's notes, files, diagrams and tags. Each command
// has the words it is found by (searchWords.ts). Pure; test/searchWords.test.ts runs it.
import { type Command, commandItems, type SearchItem } from "@paperboatlab/ui";
import { folderOf } from "@paperboatlab/ui/hub";
import { baseName } from "@paperboatlab/ui/workspace";
import type { Item } from "./api.ts";
import { MENUS } from "./commands.ts";
import { count } from "./viewFiles.ts";

/** What Ctrl K shows before anything is typed (the kit's firstSteps): the ways to begin, in this order; with no hub open,
 *  the ways to one. */
export const FIRST = {
  hub: ["file.new", "note.jl", "reader.open", "help.docs"],
  none: ["file.connect", "file.openFolder", "file.open", "help.docs"],
};
/** `FIRST.hub` on this computer: with no Julia, its cell is the Python one. */
export const hubSteps = (rows: readonly SearchItem[]) =>
  FIRST.hub.map((id) => (id === "note.jl" && !rows.some((r) => r.id === id) ? "note.py" : id));

/** Everything Ctrl K lists: the commands, and of the hub the notes, the files, what its diagrams say and its tags. */
export function searchItems(o: {
  commands: Command[];
  /** The notes and files Files shows, and all of them (a diagram's words are its own file's). */
  shown: Item[];
  items: Item[];
  open: (path: string) => void;
  /** The Views page with this tag's notes. */
  showViews: (tag: string) => void;
}): SearchItem[] {
  const notes = o.shown.filter((i) => i.type === "md");
  return [
    ...commandItems(o.commands, MENUS, {
      label: (c, of) => of && `${of.label}: ${c.label}`, // "Dark" says little without its menu
      group: (c) => (c.label.startsWith("Insert ") ? "Insert" : undefined), // it goes in the note
    }),
    ...notes.map(
      (i): SearchItem => ({
        id: `n:${i.path}`,
        label: i.title,
        alias: [baseName(i.path)], // found by its file's name too
        detail: i.path,
        group: "Notes",
        icon: "markdown",
        run: () => o.open(i.path),
      }),
    ),
    ...o.shown
      .filter((i) => i.type !== "md")
      .map(
        (i): SearchItem => ({
          id: `f:${i.path}`,
          label: baseName(i.path),
          detail: folderOf(i.path),
          group: "Files",
          icon: "file",
          run: () => o.open(i.path),
        }),
      ),
    // a note's diagrams' labels: "Retune" finds the note whose diagram says it
    ...o.shown
      .filter((i) => i.diagrams)
      .flatMap((i) =>
        [...new Set(i.diagrams!.flatMap((d) => o.items.find((x) => x.path === d)?.labels ?? []))].map(
          (l): SearchItem => ({
            id: `d:${i.path}:${l}`,
            label: l,
            detail: `${i.title} · in its diagram`,
            group: "Diagrams",
            icon: "markdown",
            run: () => o.open(i.path),
          }),
        ),
      ),
    ...[...new Set(o.shown.flatMap((i) => i.tags))].sort().map(
      (t): SearchItem => ({
        id: `t:${t}`,
        label: `#${t}`,
        detail: count(o.shown.filter((i) => i.tags.includes(t)).length, "note"),
        group: "Tags",
        icon: "tag",
        run: () => o.showViews(t),
      }),
    ),
  ];
}
