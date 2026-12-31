// The window's commands, for the menu bar, Ctrl K and the shortcuts (commands.ts registers them): their actions on
// the hub and the note, Ctrl K's items and its footer for an example, and Screenshot and annotate.
import { redo, undo } from "@codemirror/commands";
import { openSearchPanel } from "@codemirror/search";
import type { EditorView } from "@codemirror/view";
import {
  type Command,
  download,
  type Example,
  hubsWindow,
  type MenuEntry,
  type SearchItem,
  type Theme,
  type usePanelFit,
  useShortcuts,
  type useToasts,
} from "@paperboatlab/ui";
import { useScreenshot } from "@paperboatlab/ui/annotate";
import type { EditorSettings } from "@paperboatlab/ui/editor";
import type { FileHistory } from "@paperboatlab/ui/files";
import { baseName, hasShell, shell } from "@paperboatlab/ui/workspace";
import { type Dispatch, type RefObject, type SetStateAction, useEffect } from "react";
import { pageId } from "../shared/reader/book.ts";
import type { Lang } from "../shared/langs.ts";
import { api, type HubConf, type Item, type NoteData, type Workspace } from "./api.ts";
import { malachiteCommands, type Mode } from "./commands.ts";
import type { BlockApi } from "./editor/BlockEditor.tsx";
import type { FileActions } from "./fileMenu.ts";
import { paperPdf } from "./notePdf.ts";
import { guest, guestCommands } from "./guest.ts";
import { f1Key, HELP, openDocs, toast } from "./help.ts";
import type { SlidesKind } from "./SlidesExport.tsx";
import { screenshotSave } from "./screenshot.ts";
import { searchItems } from "./searchItems.ts";
import { useDialogs, useLayout, useTabs, useViews } from "./state/context.tsx";
import { NO_TEMPLATES, type TemplateShelf } from "./templateWords.ts";
import { count, DEFAULT } from "./viewFiles.ts";

export type WindowCommandsOf = {
  actions: FileActions;
  allFiles: boolean;
  blocksApi: RefObject<BlockApi | null>;
  changeTheme: (t: Theme) => void;
  closeFile: () => void | "" | null;
  closeHub: () => void;
  createFiles: (paths: string[], openIt: boolean) => Promise<string[]>;
  editor: EditorSettings;
  examples: Example[];
  fail: (e: unknown, title?: string) => number;
  fileSteps: FileHistory;
  fit: ReturnType<typeof usePanelFit>;
  flush: RefObject<() => Promise<void>>;
  focusMode: { on: boolean; toggle: () => void; leave: () => void };
  fromTemplate: () => void;
  glance: (p: string) => void;
  hub: HubConf | null;
  inFiles: boolean;
  items: Item[];
  keep: (p: string | null) => void;
  liveView: RefObject<EditorView | null>;
  locked: string | undefined;
  missing: string[];
  mode: Mode;
  newNote: (dir?: string, type?: string) => void;
  note: NoteData | null;
  noteMenu: (at?: number | null) => MenuEntry[];
  noteSize: { size: number; bigger: () => void; smaller: () => void; usual: () => void };
  offerExample: (e: Pick<Example, "id" | "name" | "package" | "version" | "index">) => void;
  openAbout: () => void;
  openExample: (id: string) => Promise<number | void | undefined>;
  openFile: () => void;
  openFolder: () => void;
  openSwitcher: () => void;
  /** A folder the shell picks, else one typed, starting at `at` (hubFlow.ts). */
  pickFolder: (title: string, at?: string) => Promise<string | null>;
  own: (p?: string | null) => boolean;
  recentItems: MenuEntry[];
  ro: boolean;
  runtimes: Lang[];
  runAll: () => Promise<void>;
  setEditor: (next: EditorSettings) => void;
  setMode: Dispatch<SetStateAction<Mode>>;
  /** The slides, one at a time on the whole screen (Present.tsx). */
  setPresenting: (on: boolean) => void;
  /** The Export the slides window, open on a kind of file (SlidesExport.tsx). */
  setExporting: (kind: SlidesKind | null) => void;
  /** The note shown has a separator, so it can show as slides. */
  separated: boolean;
  /** How many things are wrong on its slides. */
  toLookAt: number;
  setShownFiles: (v: "important" | "all") => void;
  setTrashVersion: Dispatch<SetStateAction<number>>;
  shelf: TemplateShelf[];
  show: ReturnType<typeof useToasts>["show"];
  showFiles: () => void;
  shownItems: Item[];
  theme: Theme;
  undoWords: { files: boolean; undo: string; redo: string; can?: { undo: boolean; redo: boolean } };
  ws: Workspace | null | undefined;
};

export function useWindowCommands(o: WindowCommandsOf) {
  const {
    actions,
    allFiles,
    blocksApi,
    changeTheme,
    closeFile,
    closeHub,
    createFiles,
    editor,
    examples,
    fail,
    fileSteps,
    fit,
    flush,
    focusMode,
    fromTemplate,
    glance,
    hub,
    inFiles,
    items,
    keep,
    liveView,
    locked,
    missing,
    mode,
    newNote,
    note,
    noteMenu,
    noteSize,
    offerExample,
    openAbout,
    openExample,
    openFile,
    openFolder,
    openSwitcher,
    pickFolder,
    own,
    recentItems,
    ro,
    runtimes,
    runAll,
    setEditor,
    setMode,
    setPresenting,
    setExporting,
    separated,
    toLookAt,
    setShownFiles,
    setTrashVersion,
    shelf,
    show,
    showFiles,
    shownItems,
    theme,
    undoWords,
    ws,
  } = o;
  const { current, preview } = useTabs();
  const { page, setPage, setHideL } = useLayout();
  const { pick } = useViews();
  const { setSettings, setSearch, setTrashOpen, setDlg, setAsk, setMaking } = useDialogs();
  // Screenshot and annotate (the kit's): Save puts the files into the hub's screenshots/, over the ones
  // there (they go to the trash); none in an example
  const shot = useScreenshot({
    app: "malachite",
    folder: hub?.name,
    save: ws && !ro ? screenshotSave(api.upload) : null,
    // the hub's files, minor ones too: the name offered is free, and one that is there asks before it is replaced
    existing: () => items.map((i) => i.path),
    notify: show,
  });

  // ── the commands: the menu bar, the command search (Ctrl K) and the shortcuts read this one list (commands.ts) ──
  const editing = () => !ro && !!note && !note.sealed && mode === "source" && !!liveView.current;
  const all: Command[] = malachiteCommands({
    ws: ws ?? null,
    current,
    preview,
    recent: recentItems,
    locked,
    own: own(current),
    note: note ? { path: note.path, sealed: !!note.sealed, cells: note.cells.length } : null,
    undo: inFiles
      ? {
          files: true,
          undo: undoWords.undo,
          redo: undoWords.redo,
          canUndo: undoWords.can?.undo ?? fileSteps.canUndo,
          canRedo: undoWords.can?.redo ?? fileSteps.canRedo,
        }
      : {
          files: false,
          undo: undoWords.undo,
          redo: undoWords.redo,
          canUndo: () => (mode === "blocks" ? !!blocksApi.current?.canUndo() : editing()),
          canRedo: () => (mode === "blocks" ? !!blocksApi.current?.canRedo() : editing()),
        },
    editor,
    setEditor,
    page,
    source: mode === "source",
    slides: mode === "slides",
    separated,
    toLookAt,
    shown: (side) => fit.shown(side),
    focus: { on: focusMode.on, onToggle: focusMode.toggle },
    files: allFiles ? "all" : "important",
    theme,
    templates: shelf.some((t) => t.notes.length) ? null : NO_TEMPLATES,
    missing: missing.length,
    hub: !!hub,
    examples,
    inserts: noteMenu(),
    runtimes,
    on: {
      // Malachite reader in its own window (the Launcher makes it a Paperboat window; a browser, a tab), at the note
      // shown, else at the start of the contents
      reader: () =>
        window.open(
          `/reader/${current?.endsWith(".md") ? `?page=${encodeURIComponent(pageId(current))}` : ""}`,
          "Malachite reader",
        ),
      // the hub as a site: to a folder asked for (outside the hub), starting at that of its last export on this machine;
      // the toast opens it as a static server shows it (/site/) or shows the folder
      exportSite: async () => {
        try {
          const last = (await api.siteFolder()).folder ?? undefined;
          const folder = await pickFolder("Export the hub as a site to a folder", last);
          if (!folder) return;
          const id = show({ ...toast("malachite.msg.site-exporting"), state: "working" });
          const r = await api.exportSite(folder).catch((e: Error) => {
            show({ id, ...toast("malachite.msg.site-export-failed", { error: e.message }), state: "failed" });
            return null;
          });
          if (!r) return;
          show({
            id,
            ...toast("malachite.msg.site-exported", { pages: count(r.pages, "page"), folder: r.shown }),
            actions: [
              { label: "Open in browser", primary: true, run: () => window.open("/site/", "_blank", "noreferrer") },
              ...(hasShell() ? [{ label: "Show folder", run: () => void api.revealSite().catch(fail) }] : []),
            ],
          });
        } catch (e) {
          fail(e, "Couldn't export the hub as a site");
        }
      },
      // the note shown as one page with everything inside (a report): saved where the shell asks, else downloaded
      noteHtml: async () => {
        if (!current?.toLowerCase().endsWith(".md")) return;
        try {
          await flush.current(); // the note as typed
          const sh = guest ? null : shell(), // a path is the sharing computer's: others download it
            name = `${baseName(current).replace(/\.md$/i, "")}.html`;
          if (sh) {
            const to = await sh.pickSave(name, ["html"], "Export note as HTML");
            if (!to) return;
            const r = await api.noteHtml(current, to);
            show(toast("malachite.msg.note-html-saved", { note: baseName(current), path: r.shown ?? to }));
          } else {
            const r = await api.noteHtml(current);
            download(r.name, new Blob([r.html ?? ""], { type: "text/html" }));
          }
        } catch (e) {
          fail(e, "Couldn't export the note as HTML");
        }
      },
      // the same page on paper: a Paperboat window's PDF saved where the shell asks, else downloaded; a browser prints
      notePdf: async () => {
        if (!current?.toLowerCase().endsWith(".md")) return;
        try {
          const note = baseName(current).replace(/\.md$/i, ""),
            sh = guest ? null : shell(), // a path is the sharing computer's: others download it
            save: { to?: string } = {};
          const pdf = await paperPdf(note, async (made) => {
            await flush.current(); // the note as typed
            if (made && sh) {
              const to = await sh.pickSave(`${note}.pdf`, ["pdf"], "Export note as PDF");
              if (!to) return null;
              save.to = to;
            }
            return (await api.noteHtml(current)).html!;
          });
          if (!pdf) return;
          const file = new Blob([pdf as BlobPart], { type: "application/pdf" });
          if (save.to) {
            const r = await api.exportFile(save.to, file);
            show(toast("malachite.msg.note-pdf-saved", { note: baseName(current), path: r.shown }));
          } else download(`${note}.pdf`, file);
        } catch (e) {
          fail(e, "Couldn't export the note as PDF");
        }
      },
      newNote: () => newNote(),
      connect: hubsWindow(ws?.root),
      openFile,
      openFolder,
      save: () => {
        flush.current();
      },
      saveAs: () => setDlg("save"),
      closeFile,
      closeHub,
      settings: (pg) => setSettings(pg),
      undoFiles: () => {
        void fileSteps.undo();
      },
      redoFiles: () => {
        void fileSteps.redo();
      },
      undo: () => {
        if (mode === "blocks") blocksApi.current?.undo();
        else {
          const v = liveView.current;
          if (v) undo(v);
        }
      },
      redo: () => {
        if (mode === "blocks") blocksApi.current?.redo();
        else {
          const v = liveView.current;
          if (v) redo(v);
        }
      },
      rename: () => current && actions.rename(current),
      copyLink: () => current && actions.copy(`[[${baseName(current).replace(/\.md$/, "")}]]`, "Link"),
      copyPath: () => current && actions.copy(current, "Path"),
      trash: () => current && actions.trash(current),
      find: () => {
        if (mode === "blocks") blocksApi.current?.find();
        else {
          const v = liveView.current;
          if (v) {
            openSearchPanel(v);
          }
        }
      },
      search: () => setSearch((o) => !o),
      page: setPage,
      toggle: fit.toggle,
      setFiles: setShownFiles,
      source: () => setMode((m) => (m === "source" ? "blocks" : "source")),
      slides: () => setMode((m) => (m === "slides" ? "blocks" : "slides")),
      present: () => {
        setMode("slides");
        setPresenting(true);
      },
      slidesPdf: () => {
        setMode("slides");
        setExporting("pdf");
      },
      bigger: noteSize.bigger,
      smaller: noteSize.smaller,
      usual: noteSize.usual,
      setTheme: changeTheme,
      fromTemplate,
      createMissing: () => {
        createFiles(missing, false);
      },
      runAll: () => {
        runAll();
      },
      seal: () => note && actions.seal(note.path),
      graph: () => note && actions.graph(note.path),
      restart: (l) => {
        api.restart(l).catch(fail);
      },
      makePackage: () =>
        hub && !ro
          ? setMaking({})
          : show(toast("malachite.msg.make-package-unavailable", { why: locked ?? "open a hub first" })),
      runtimes: () => {
        api.manageRuntimes().catch(fail);
      },
      showTrash: () => {
        setPage("notes");
        setHideL(false);
        setTrashOpen(true);
      },
      emptyTrash: () =>
        setAsk({
          help: HELP["empty-trash"],
          title: "Empty the trash?",
          note: "Everything in it leaves the hub for good; it can't be restored.",
          danger: true,
          ok: "Empty trash",
          run: () => api.emptyTrash().then(() => setTrashVersion((n) => n + 1), fail),
        }),
      docs: openDocs,
      issue: () => {
        window.open("https://github.com/paperboatlab/malachite/issues/new", "_blank", "noopener");
      },
      keys: () => setSettings("shortcuts"),
      about: () => openAbout(),
      keep,
      openExample: (id) => {
        void openExample(id);
      },
      offerExample,
      files: showFiles,
      switchApp: openSwitcher,
    },
  });
  const commands = guestCommands([...all, ...shot.commands]); // from another computer: what it may do
  useShortcuts(commands);
  // F1: the docs window at the page of the panel, page or dialog with the focus (its help id); elsewhere, shown or hidden
  useEffect(() => {
    const on = f1Key();
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);
  // what Search offers: built when it opens (every note and file: not on every redraw)
  const listed = (): SearchItem[] =>
    searchItems({
      commands,
      shown: shownItems,
      items,
      open: glance,
      // All notes with the tag as its filter, unsaved: no view's file changes
      showViews: (tag) => {
        pick(null, { ...DEFAULT, filter: { tags: tag } });
        setPage("views");
      },
    });

  /** Our picker's preview of a note: its title, when it changed, its size. */
  return { commands, searchItems: listed, shot };
}
