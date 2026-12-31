// Ctrl K's rows and the words they are found by (client/searchItems.ts, client/searchWords.ts): what people typed for
// 19 things to do, before they had seen Malachite's names, and the row each must find among the first three, 85 times
// of 100. A word nobody finds goes in here together with its fix. Bundled, then read as data.
import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import type { Command, SearchItem } from "@paperboatlab/ui";
import { build } from "esbuild";
import { MESSAGES } from "../shared/messages.ts";

const out = path.join(import.meta.dirname, "../node_modules/.cache/search-words-test.mjs");
await build({
  stdin: {
    contents: `
      export { firstSteps, indexRows, searchRows } from "@paperboatlab/ui";
      export { DEFAULT_EDITOR_SETTINGS } from "@paperboatlab/ui/editor";
      export { malachiteCommands } from "./client/commands.ts";
      export { FIRST, searchItems } from "./client/searchItems.ts";
      export { COMMAND_WORDS } from "./client/searchWords.ts";`,
    resolveDir: path.join(import.meta.dirname, ".."),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: out,
  // the kit ships TypeScript, which node doesn't strip under node_modules: bundled; every other package as it is
  plugins: [
    {
      name: "kit-inside",
      setup(b) {
        b.onResolve({ filter: /^[^./]/ }, (a) =>
          a.path.startsWith("@paperboatlab/ui") ? undefined : { external: true },
        );
      },
    },
  ],
  loader: { ".css": "empty", ".woff2": "empty", ".woff": "empty", ".ttf": "empty", ".webp": "empty", ".png": "empty" },
  jsx: "automatic",
  logLevel: "silent",
});
const m = await import(pathToFileURL(out).href);

const none = () => {};
const INSERTS = ["jl:Julia cell", "py:Python cell", "table:table", "algorithm:algorithm", "diagram:diagram"]
  .concat("callout:callout", "weblink:web link…", "webembed:web embed…")
  .map((x) => ({ id: x.split(":")[0], label: `Insert ${x.split(":")[1]}`, run: none }));
/** The window's commands: with a hub and a note with cells open, or with nothing. */
const commandsOf = (hub: boolean, more = {}): Command[] =>
  m.malachiteCommands({
    ws: hub ? { kind: "hub", root: "/lab", name: "Lab" } : null,
    ...{ current: hub ? "a.md" : null, preview: null, recent: [], own: false, setEditor: none, page: "notes" },
    note: hub ? { path: "a.md", sealed: false, cells: 2 } : null,
    undo: { files: false, undo: "Undo", redo: "Redo", canUndo: true, canRedo: false },
    ...{ editor: m.DEFAULT_EDITOR_SETTINGS, source: false, shown: () => true, focus: { on: false, onToggle: none } },
    ...{ files: "important", theme: "system", templates: null, missing: 0, hub, examples: [], inserts: INSERTS },
    runtimes: ["julia", "python"],
    on: new Proxy({}, { get: () => none }),
    ...more,
  });
const rowsOf = (commands: Command[]): SearchItem[] =>
  m.searchItems({ commands, shown: [], items: [], open: none, showViews: none });
const commands = commandsOf(true);
const rows = rowsOf(commands);
const index = m.indexRows(rows.map((r) => ({ ...r, name: r.label, can: !r.disabled })));
const found = (q: string): string[] => m.searchRows(index, q).map((f: { row: { name: string } }) => f.row.name);

const TYPED: [want: string, ...typed: string[]][] = [
  ["Insert Julia cell", "julia cell", "code block", "insert julia", "add code", "julia code", "julia"],
  ["Insert Python cell", "python cell", "insert python", "code snippet", "python block", "python", "pyton"],
  ["Insert table", "insert table", "table", "add grid", "rows columns", "grid", "spreadsheet"],
  ["Insert callout", "callout", "add callout", "tip", "warning", "success", "example", "danger", "abstract"],
  ["Insert algorithm", "algorithm", "pseudocode", "insert steps", "numbered steps", "while loop", "procedure"],
  ["Insert diagram", "diagram", "flowchart", "mermaid", "draw arrows", "draw", "arrows", "boxes arrows"],
  ["Run all cells", "run all", "evaluate notebook", "execute all cells", "calculate everything", "compute all"],
  ["Export note as HTML…", "export html", "share as webpage", "publish", "save as htm", "web page", "export"],
  ["New note", "new note", "new page", "create note", "blank note", "blank"],
  ["Find and replace…", "find replace", "replace all", "rename word", "search and repalce", "search", "replce"],
  ["Move to trash", "delete note", "trash", "remove", "delet file", "delete", "remove note", "bin"],
  ["Settings…", "settings", "preferences", "options", "config", "setup"],
  ["Bigger note text", "font size", "zoom in", "bigger text", "increase font", "zoom", "larger text"],
  ["Open in reader", "reading view", "presentation mode", "preview", "hide markdown", "present", "read mode"],
  ["Log", "history", "version history", "recent changes", "last week", "changes", "recent", "timeline"],
  ["Links", "backlinks", "linked mentions", "who links here", "references", "incoming links", "back links"],
  ["Rename…", "rename", "change title", "rename note", "new name", "title", "change name", "renam"],
  ["Undo", "undo", "go back", "revert change", "ctrl z"],
  ["Focus mode", "full screen", "focus mode", "zen mode", "hide panels"],
  ["Keyboard shortcuts", "shortcuts", "keyboard shortcuts", "hotkeys", "keybindings"],
  ["Theme: Dark", "dark mode", "theme", "night mode", "colors"],
];

test("what people typed finds its row among the first three, 85 times of 100", () => {
  const missed = TYPED.flatMap(([want, ...typed]) => {
    assert.ok(
      rows.some((r) => r.label === want),
      `no row is called ${want}`,
    );
    return typed.filter((q) => !found(q).slice(0, 3).includes(want));
  });
  const all = TYPED.reduce((n, [, ...typed]) => n + typed.length, 0);
  assert.ok(missed.length <= all * 0.15, `${missed.length} of ${all} not found: ${missed.join(", ")}`);
});

test("a name typed whole is the first row, and no two rows have one id", () => {
  for (const r of rows) assert.equal(found(r.label)[0], r.label);
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
});

test("a web embed is found as the picture it shows, not as a video", () => {
  for (const q of ["picture on the web", "online picture"]) assert.ok(found(q).includes("Insert web embed…"), q);
  for (const q of ["youtube", "video"]) assert.ok(!found(q).includes("Insert web embed…"), q);
});

test("a message that sends you to a menu names an item it has", () => {
  const labels = new Set([...commands, ...commandsOf(false)].map((c) => c.label)),
    named = MESSAGES.flatMap((x) =>
      [...`${x.meaning} ${x.fix}`.matchAll(/(?:File|Edit|View|Note|Help) › ([^.,;:()]*?…|[^.,;:()]*)/g)].map(
        (f) => f[1],
      ),
    );
  assert.ok(named.length > 2);
  assert.deepEqual(
    named.filter((n) => !labels.has(n.trim())),
    [],
  );
});

test("every command says what it does in one sentence and has other words", () => {
  for (const [id, { description, alias }] of Object.entries(
    m.COMMAND_WORDS as Record<string, { description: string; alias: string[] }>,
  )) {
    assert.ok(description.length <= 80, `${id}: ${description.length} letters`);
    assert.ok(alias.length >= 4 && alias.length <= 8 && alias.every((a) => a.length <= 24), id);
  }
  // the kit has the words of File, Focus mode, Editor keys, Show files, Switch app… and Keep open
  const kits = /^(file\.|editor\.keys\.|hub\.|view\.focus$|tab\.keep$)/;
  assert.deepEqual(
    commands.filter((c) => !c.quiet && !c.sub && !kits.test(c.id) && !(c.description && c.alias)).map((c) => c.id),
    [],
  );
});

test("what Ctrl K starts with: the ways to begin that can run now; what can't run says why", () => {
  assert.deepEqual(m.firstSteps(m.FIRST.hub, rows), ["file.new", "note.jl", "reader.open", "help.docs"]);
  assert.deepEqual(
    m.firstSteps(m.FIRST.hub, rowsOf(commandsOf(true, { note: null, current: null }))),
    ["file.new", "reader.open", "help.docs"],
    "no note open: no cell to insert",
  );
  assert.deepEqual(m.firstSteps(m.FIRST.none, rowsOf(commandsOf(false))), [
    "file.connect",
    "file.openFolder",
    "file.open",
    "help.docs",
  ]);
  const why = (list: Command[], id: string) => rowsOf(list).find((r) => r.id === id)?.why;
  assert.equal(why(commandsOf(false), "note.runall"), "open a note first");
  assert.equal(
    why(commandsOf(true, { note: { path: "a.md", sealed: false, cells: 0 } }), "note.runall"),
    "the note has no cells",
  );
  assert.equal(why(commandsOf(true, { note: { path: "a.md", sealed: true, cells: 2 } }), "note.seal"), "it is sealed");
  // no hub: the row to open one stands under what needs it
  assert.equal(rowsOf(commandsOf(false)).find((r) => r.id === "view.graph")?.first, "file.connect");
});
