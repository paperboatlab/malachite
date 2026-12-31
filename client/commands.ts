// Malachite's command registry: the menu bar, Ctrl K, the shortcuts and Settings › Shortcuts read it, and `npm run docs:export` writes it to docs/export/ (keys.json, commands.json) from the same list. Pure: the
// page gives what is open and what each command does (`CommandsOf`); the export gives a window with no hub open.
import {
  THEMES,
  exampleCommands,
  focusCommand,
  oneRowPerId,
  searchCommand,
  F1_DOES,
  type Command,
  type CommandMenu,
  type Example,
  type MenuEntry,
  type Theme,
} from "@paperboatlab/ui";
import { editorKeyCommands, keepCommand, type EditorSettings } from "@paperboatlab/ui/editor";
import { fileMenu, hubCommands, type Workspace } from "@paperboatlab/ui/workspace";
import { type Lang, RUNTIMES } from "../shared/langs.ts";
import { COMMAND_WORDS } from "./searchWords.ts";

export type Page = "notes" | "views" | "graph" | "log";
/** The note's mode: Blocks, or Source (its Markdown in the kit's editor). */
/** How the shown note stands: its blocks, its Markdown, or slides. */
export type Mode = "blocks" | "source" | "slides";
/** The menu bar: File, Edit, View, Malachite's own Note, Help. */
export const MENUS: CommandMenu[] = [
  { id: "file", label: "File" },
  { id: "edit", label: "Edit" },
  { id: "view", label: "View" },
  { id: "note", label: "Note" },
  { id: "help", label: "Help" },
];
/** Why a command on the hub's own .paperboat/ is off. */
export const OWN =
  "the hub's own (.paperboat/: its id and settings), read-only here: change the settings in Settings › Hub";
/** What the commands need, in the docs' words. */
const HUB = "a hub is open",
  NOTE = "a note is open",
  FILE = "a file is open";

/** What the page has open, and what each command does. */
export type CommandsOf = {
  ws: Workspace | null;
  current: string | null;
  preview: string | null;
  recent: MenuEntry[];
  /** The note shown: sealed, how many cells, its path; null when none. */
  note: { path: string; sealed: boolean; cells: number } | null;
  /** Why what would change the hub is off (an example), else undefined. */
  locked?: string;
  /** The shown file is the hub's own (.paperboat/). */
  own: boolean;
  /** Files' undo while the tree had the focus last ("Undo move of fit.jl"), else the note's. */
  undo: {
    files: boolean;
    undo: string;
    redo: string;
    canUndo: boolean | (() => boolean);
    canRedo: boolean | (() => boolean);
  };
  editor: EditorSettings;
  setEditor: (e: EditorSettings) => void;
  page: Page;
  source: boolean;
  /** The note shows as slides; `separated`: it has a separator, so it can. */
  slides: boolean;
  separated: boolean;
  /** How many things are wrong on its slides: none is exported meanwhile. */
  toLookAt: number;
  shown: (side: "l" | "r") => boolean;
  focus: { on: boolean; onToggle: () => void };
  files: "important" | "all";
  theme: Theme;
  templates: string | null;
  missing: number;
  hub: boolean;
  examples: Example[];
  /** The Note menu's inserts (cells, a table, a diagram), as the note's right click has them. */
  inserts: MenuEntry[];
  /** The runtimes the computer has that run cells: a Restart for each. */
  runtimes: Lang[];
  on: {
    newNote: () => void;
    /** The Hubs window; undefined where no Launcher can draw it. */
    connect?: () => void;
    openFile: () => void;
    openFolder: () => void;
    save: () => void;
    saveAs: () => void;
    closeFile: () => void;
    closeHub: () => void;
    settings: (page: string) => void;
    undoFiles: () => void;
    redoFiles: () => void;
    undo: () => void;
    redo: () => void;
    rename: () => void;
    copyLink: () => void;
    copyPath: () => void;
    trash: () => void;
    find: () => void;
    search: () => void;
    page: (p: Page) => void;
    toggle: (side: "l" | "r") => void;
    setFiles: (v: "important" | "all") => void;
    source: () => void;
    slides: () => void;
    present: () => void;
    bigger: () => void;
    smaller: () => void;
    usual: () => void;
    setTheme: (t: Theme) => void;
    fromTemplate: () => void;
    createMissing: () => void;
    runAll: () => void;
    seal: () => void;
    graph: () => void;
    restart: (lang: Lang) => void;
    makePackage: () => void;
    runtimes: () => void;
    showTrash: () => void;
    emptyTrash: () => void;
    docs: () => void;
    issue: () => void;
    keys: () => void;
    about: () => void;
    keep: (p: string) => void;
    reader: () => void;
    exportSite: () => void;
    noteHtml: () => void;
    notePdf: () => void;
    slidesPdf: () => void;
    openExample: (id: string) => void;
    offerExample: (e: Example) => void;
    files: () => void;
    switchApp: () => void;
  };
};

/** Every command of the window, as the menu bar, Ctrl K and the docs list them. */
export function malachiteCommands(c: CommandsOf): Command[] {
  const noHub: Partial<Command> = c.ws ? {} : { enabled: false, why: "no hub open", first: "file.connect" };
  const needNote = (why?: string): Partial<Command> =>
    c.note && !why ? {} : { enabled: false, why: c.note ? why : "open a note first" };
  const noChange: Partial<Command> = c.locked ? { enabled: false, why: c.locked } : {}; // an example: what would change it, greyed with why
  const onFile: Partial<Command> = c.current
    ? c.own
      ? { enabled: false, why: OWN }
      : noChange
    : { enabled: false, why: "no file open" };
  const anyFile: Partial<Command> = c.current ? {} : { enabled: false, why: "no file open" };
  const sealed = c.note?.sealed ? "it is sealed" : undefined;
  return oneRowPerId<Command>(
    [
      ...fileMenu({
        noun: "note",
        workspace: c.ws,
        file: !!c.ws && !!c.current,
        hubs: true,
        hubOnly: true,
        recent: c.recent,
        onNew: () => (c.ws ? c.on.newNote() : (c.on.connect ?? c.on.openFolder)()),
        onOpenFile: c.on.openFile,
        onOpenFolder: c.on.openFolder,
        onConnect: c.on.connect,
        onSave: c.on.save,
        onSaveAs: c.on.saveAs,
        onCloseFile: c.on.closeFile,
        onCloseWorkspace: c.on.closeHub,
        onSettings: () => c.on.settings("general"),
      }).map((x) => (c.locked && ["file.new", "file.save", "file.saveAs"].includes(x.id) ? { ...x, ...noChange } : x)),
      // the note's own history (Blocks'), or its source's (CodeMirror's); Files' steps while the tree had the focus last
      c.undo.files
        ? {
            id: "edit.undo",
            label: c.undo.undo,
            menu: "edit",
            group: "undo",
            shortcut: "Ctrl Z",
            enabled: c.undo.canUndo,
            why: "nothing to undo in Files",
            run: c.on.undoFiles,
          }
        : {
            id: "edit.undo",
            label: c.undo.undo,
            menu: "edit",
            group: "undo",
            shortcut: "Ctrl Z",
            enabled: c.undo.canUndo,
            why: "nothing to undo here",
            run: c.on.undo,
          },
      c.undo.files
        ? {
            id: "edit.redo",
            label: c.undo.redo,
            menu: "edit",
            group: "undo",
            shortcut: "Ctrl Shift Z",
            enabled: c.undo.canRedo,
            why: "nothing to redo in Files",
            run: c.on.redoFiles,
          }
        : {
            id: "edit.redo",
            label: c.undo.redo,
            menu: "edit",
            group: "undo",
            shortcut: "Ctrl Shift Z",
            enabled: c.undo.canRedo,
            why: "nothing to redo here",
            run: c.on.redo,
          },
      { id: "edit.rename", label: "Rename…", menu: "edit", group: "file", when: FILE, ...onFile, run: c.on.rename },
      { id: "edit.link", label: "Copy link", menu: "edit", group: "file", when: FILE, ...anyFile, run: c.on.copyLink },
      { id: "edit.path", label: "Copy path", menu: "edit", group: "file", when: FILE, ...anyFile, run: c.on.copyPath },
      { id: "edit.trash", label: "Move to trash", menu: "edit", group: "file", when: FILE, ...onFile, run: c.on.trash },
      ...editorKeyCommands(c.editor, c.setEditor), // Editor keys: Standard, Vim, Helix (Settings › Editor › Keys)
      // Ctrl F: find (and replace) in the note, or in its source; a command of the window's, so a read-only note (which
      // takes no focus) and a click outside the note still find
      {
        id: "edit.find",
        label: "Find and replace…",
        menu: "edit",
        group: "find",
        shortcut: "Ctrl F",
        chord: { key: "f", ctrl: true },
        when: NOTE,
        ...needNote(c.slides ? "the note shows as slides" : undefined),
        run: c.on.find,
      },
      ...(["notes", "views", "graph", "log"] as Page[]).map(
        (p, i): Command => ({
          id: `view.${p}`,
          label: `${p[0].toUpperCase()}${p.slice(1)}`,
          menu: "view",
          group: "pages",
          shortcut: `Alt ${i + 1}`,
          checked: !!c.ws && c.page === p,
          when: HUB,
          ...noHub,
          run: () => c.on.page(p),
        }),
      ),
      {
        id: "view.files",
        label: "Files",
        menu: "view",
        group: "panels",
        shortcut: "Ctrl B",
        chord: { key: "b", ctrl: true },
        checked: !!c.ws && c.shown("l"),
        when: HUB,
        ...noHub,
        run: () => c.on.toggle("l"),
      },
      {
        id: "view.links",
        label: "Links",
        menu: "view",
        group: "panels",
        shortcut: "Ctrl Alt B",
        chord: { key: "b", ctrl: true, alt: true },
        checked: !!c.ws && c.shown("r"),
        when: HUB,
        ...noHub,
        run: () => c.on.toggle("r"),
      },
      { ...focusCommand({ on: !!c.ws && c.focus.on, onToggle: c.focus.onToggle }), when: HUB, ...noHub },
      // the one toggle (Important files is what a hub shows): the Files head's ⋯ has the same
      {
        id: "view.allFiles",
        label: "All files",
        menu: "view",
        group: "files",
        checked: !!c.ws && c.files === "all",
        when: HUB,
        ...noHub,
        run: () => c.on.setFiles(c.files === "all" ? "important" : "all"),
      },
      // the note as slides, and back
      {
        id: "view.slides",
        label: "Slides",
        menu: "view",
        group: "note",
        checked: c.slides,
        when: NOTE,
        ...needNote(c.separated || c.slides ? undefined : "no separator yet: type --- where the next slide begins"),
        run: c.on.slides,
      },
      {
        id: "view.present",
        label: "Present",
        menu: "view",
        group: "note",
        when: NOTE,
        ...needNote(c.separated ? undefined : "no separator yet: type --- where the next slide begins"),
        run: c.on.present,
      },
      // the note's Markdown, raw (CodeMirror), and back: the one way to the source
      {
        id: "view.source",
        label: c.source ? "Back to the note" : "Edit source",
        menu: "view",
        group: "note",
        checked: c.source,
        when: NOTE,
        ...needNote(),
        run: c.on.source,
      },
      {
        id: "view.bigger",
        label: "Bigger note text",
        menu: "view",
        group: "size",
        shortcut: "Ctrl =",
        chord: { key: "=", ctrl: true },
        ...(c.slides ? { enabled: false, why: "the slides keep their size" } : {}),
        run: c.on.bigger,
      },
      {
        id: "view.bigger+",
        label: "Bigger note text",
        menu: "keys",
        group: "size",
        chord: { key: "+", ctrl: true, shift: true },
        quiet: true,
        ...(c.slides ? { enabled: false, why: "the slides keep their size" } : {}),
        run: c.on.bigger,
      }, // Ctrl + (a shifted =)
      {
        id: "view.smaller",
        label: "Smaller note text",
        menu: "view",
        group: "size",
        shortcut: "Ctrl -",
        chord: { key: "-", ctrl: true },
        ...(c.slides ? { enabled: false, why: "the slides keep their size" } : {}),
        run: c.on.smaller,
      },
      {
        id: "view.usual",
        label: "Note text at its usual size",
        menu: "view",
        group: "size",
        shortcut: "Ctrl 0",
        chord: { key: "0", ctrl: true },
        ...(c.slides ? { enabled: false, why: "the slides keep their size" } : {}),
        run: c.on.usual,
      },
      {
        id: "view.theme",
        label: "Theme",
        menu: "view",
        group: "theme",
        run: () => {},
        sub: THEMES.map(
          (t): MenuEntry => ({
            id: `theme.${t}`,
            label: t[0].toUpperCase() + t.slice(1),
            checked: c.theme === t,
            run: () => c.on.setTheme(t),
          }),
        ),
      },
      {
        id: "note.fromTemplate",
        label: "New note from a template…",
        icon: "new-file",
        menu: "note",
        group: "new",
        when: "a hub is open and a template is installed",
        ...(!c.ws ? noHub : c.locked ? noChange : c.templates === null ? {} : { enabled: false, why: c.templates }),
        run: c.on.fromTemplate,
      },
      ...c.inserts.flatMap((m): Command[] =>
        typeof m === "object" && "run" in m
          ? [
              {
                id: `note.${m.id}`,
                label: m.label,
                menu: "note",
                group: "cells",
                when: NOTE,
                ...needNote(m.disabled ? (m.why ?? "not here") : undefined),
                run: m.run,
              },
            ]
          : [],
      ),
      // drafting: every file the note links that isn't written yet; an example never offers it
      ...(c.locked
        ? []
        : [
            {
              id: "note.createmissing",
              label: "Create all missing",
              icon: "new-file",
              menu: "note",
              group: "note",
              when: "the note links files not written yet",
              ...needNote(c.missing ? undefined : "every note it links is there"),
              meta: c.missing ? String(c.missing) : undefined,
              run: c.on.createMissing,
            } as Command,
          ]),
      {
        id: "note.runall",
        label: "Run all cells",
        icon: "play",
        menu: "note",
        group: "run",
        shortcut: "Ctrl Shift Enter",
        chord: { key: "enter", ctrl: true, shift: true },
        when: "a note with cells is open",
        ...needNote(sealed ?? (c.note?.cells ? undefined : "the note has no cells")),
        run: c.on.runAll,
      },
      {
        id: "note.seal",
        label: "Seal…",
        icon: "lock",
        menu: "note",
        group: "note",
        when: "a note that isn't sealed is open",
        ...needNote(sealed),
        ...noChange,
        run: c.on.seal,
      },
      {
        id: "note.graph",
        label: "Show in graph",
        menu: "note",
        group: "note",
        when: NOTE,
        ...needNote(),
        run: c.on.graph,
      },
      ...c.runtimes.map(
        (lang): Command => ({
          id: `note.restart.${RUNTIMES[lang].short}`,
          label: `Restart the ${RUNTIMES[lang].name} session`,
          menu: "note",
          group: "sessions",
          when: HUB,
          ...noHub,
          run: () => c.on.restart(lang),
        }),
      ),
      {
        id: "note.makePackage",
        label: "Make a package…",
        menu: "note",
        group: "sessions",
        icon: "package",
        when: "a hub of yours is open",
        run: c.on.makePackage,
      },
      {
        id: "note.runtimes",
        label: "Manage runtimes…",
        menu: "note",
        group: "sessions",
        icon: "a-runtimes",
        run: c.on.runtimes,
      },
      {
        id: "note.trash",
        label: "Show the trash",
        menu: "note",
        group: "trash",
        when: HUB,
        ...noHub,
        run: c.on.showTrash,
      },
      {
        id: "note.empty",
        label: "Empty the trash…",
        menu: "note",
        group: "trash",
        when: HUB,
        ...noHub,
        ...noChange,
        run: c.on.emptyTrash,
      },
      searchCommand(c.on.search), // Search…, the first entry of Help
      // F1 is the kit's helpAtFocus (windowCommands.tsx): the docs window at the page of what has the focus
      {
        id: "help.docs",
        label: "Malachite docs",
        menu: "help",
        group: "docs",
        shortcut: "F1",
        keyDoes: F1_DOES,
        run: c.on.docs,
      },
      {
        id: "help.issue",
        label: "Report an issue…",
        menu: "help",
        group: "docs",
        icon: "link-external",
        run: c.on.issue,
      },
      {
        id: "help.keys",
        label: "Keyboard shortcuts",
        menu: "help",
        group: "keys",
        icon: "keys",
        shortcut: "Ctrl /",
        chord: { key: "/", ctrl: true },
        run: c.on.keys,
      },
      { id: "help.about", label: "About Malachite", menu: "help", group: "about", run: c.on.about },
      keepCommand({ current: c.current, preview: c.preview }, c.on.keep), // Keep open: Ctrl K only, as the examples
      // Malachite reader, on this hub at the note shown: Ctrl K only (no menu of the bar is "reader"), as Keep open
      {
        id: "reader.open",
        label: "Open in reader",
        menu: "reader",
        group: "reader",
        icon: "link-external",
        when: HUB,
        ...noHub,
        run: c.on.reader,
      },
      // the hub as a folder of pages any static server shows: Ctrl K only, beside Open in reader
      {
        id: "reader.export",
        label: "Export hub as a site…",
        menu: "reader",
        group: "reader",
        icon: "desktop-download",
        when: HUB,
        ...noHub,
        run: c.on.exportSite,
      },
      // the note shown as one self-contained page (a report): Ctrl K only, beside the site export
      {
        id: "reader.noteHtml",
        label: "Export note as HTML…",
        menu: "reader",
        group: "reader",
        icon: "desktop-download",
        when: NOTE,
        ...needNote(),
        run: c.on.noteHtml,
      },
      // the same page on paper: in a Paperboat window a PDF, saved as the HTML is; in a browser its print
      {
        id: "reader.notePdf",
        label: "Export note as PDF…",
        menu: "reader",
        group: "reader",
        icon: "desktop-download",
        when: NOTE,
        ...needNote(),
        run: c.on.notePdf,
      },
      // the Export the slides window, on PDF: the slides show behind it, as what goes in the file
      {
        id: "reader.slidesPdf",
        label: "Export slides as PDF…",
        menu: "reader",
        group: "reader",
        icon: "desktop-download",
        when: NOTE,
        ...needNote(
          !c.separated
            ? "no separator yet: type --- where the next slide begins"
            : c.toLookAt
              ? `${c.toLookAt} to look at first`
              : undefined,
        ),
        run: c.on.slidesPdf,
      },
      ...exampleCommands(c.examples, c.on.openExample, c.on.offerExample), // Ctrl K only: "examples" is no menu of the bar
      ...hubCommands({ onFiles: c.on.files, onSwitch: c.on.switchApp }).map((x) => ({
        ...x,
        ...(c.ws ? {} : noHub),
        when: HUB,
      })),
    ],
    COMMAND_WORDS,
  );
}

/** The keys the note answers that no menu holds: the Shortcuts page lists them with the menus'. */
export const EDITOR_KEYS: Command[] = ([["note.runCell", "Run the cell at the caret", "Ctrl Enter"]] as const).map(
  ([id, label, shortcut]) => ({ id, label, menu: "note", group: "keys", shortcut, where: "editor", run: () => {} }),
);
