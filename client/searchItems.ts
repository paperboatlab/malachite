// Ctrl K's rows (the kit's Search): the window's commands, then the hub's notes, files, diagrams and tags. Each command
// has the words it is found by (searchWords.ts). Pure; test/searchWords.test.ts runs it.
import {
  type Command,
  EXAMPLES_TO_INSTALL,
  EXAMPLES_TO_INSTALL_LABEL,
  isEnabled,
  type SearchItem,
} from "@paperboatlab/ui";
import { folderOf } from "@paperboatlab/ui/hub";
import { baseName } from "@paperboatlab/ui/workspace";
import type { Item } from "./api.ts";
import { MENUS } from "./commands.ts";
import { COMMAND_WORDS } from "./searchWords.ts";
import { count } from "./viewFiles.ts";

// the ways to begin, in the order Ctrl K shows them before anything is typed; with no hub open, the ways to one
const FIRST = ["file.new", "note.jl", "reader.open", "help.docs"];
const NO_HUB = ["file.connect", "file.openFolder", "file.open", "help.docs"];
/** What Ctrl K starts with: of the ways to begin, those that can run now (no note open: no cell to insert). */
export const firstSteps = (hub: boolean, items: SearchItem[]): string[] =>
  (hub ? FIRST : NO_HUB).filter((id) => items.some((it) => it.id === id && !it.disabled));

// what a row is says its heading: "Insert Julia cell" goes in the note, the guide and what is about the app are Help
const heading = (c: Command) =>
  c.group === EXAMPLES_TO_INSTALL
    ? EXAMPLES_TO_INSTALL_LABEL
    : c.menu === "help"
      ? "Help"
      : c.label.startsWith("Insert ")
        ? "Insert"
        : "Commands";

const commandRow = (c: Command): SearchItem => ({
  id: c.id,
  label: c.label,
  alias: c.alias,
  description: c.description,
  group: heading(c),
  icon: c.icon ?? "command",
  menu: MENUS.find((m) => m.id === c.menu)?.label,
  shortcut: c.shortcut,
  disabled: !isEnabled(c),
  why: c.why,
  first: c.first,
  run: c.run,
  ...(c.meta ? { detail: c.meta } : {}),
});

/** A menu inside a menu (View › Theme): each of its choices is a row with the menu's name before it. */
const choiceRows = (c: Command): SearchItem[] =>
  (c.sub ?? []).flatMap((e) =>
    typeof e === "object" && "run" in e
      ? [
          commandRow({
            ...COMMAND_WORDS[e.id],
            id: e.id,
            label: `${c.label}: ${e.label}`,
            menu: c.menu,
            group: c.group,
            run: e.run,
          }),
        ]
      : [],
  );

/** Everything Ctrl K lists: the commands, and of the hub the notes, the files, what its diagrams say and its tags. */
export function searchItems(o: {
  commands: Command[];
  /** The notes and files Files shows, and all of them (a diagram's words are its own file's). */
  shown: Item[];
  items: Item[];
  open: (path: string) => void;
  showViews: () => void;
}): SearchItem[] {
  const notes = o.shown.filter((i) => i.type === "md");
  return [
    ...o.commands.filter((c) => !c.quiet && !c.sub).map(commandRow),
    ...o.commands.filter((c) => c.id === "view.theme").flatMap(choiceRows),
    ...notes.map(
      (i): SearchItem => ({
        id: `n:${i.path}`,
        label: i.title,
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
        run: o.showViews,
      }),
    ),
  ];
}
