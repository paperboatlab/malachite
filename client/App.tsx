// Malachite's page (agent-docs/rebrand/apps/malachite): the bar (the menu bar, the hub's workspace well, the
// keys, the window keys), the rail (Notes, Views, Graph, Log; the foot Search, Settings), and on Notes the
// hub's files, the note and its Links as cards that hide to slim bars. With no hub open, the Start page (the
// one file workflow, agent-docs/rebrand/apps/files: Malachite works in hubs only). The parts are the kit's
// (@paperboatlab/ui): the menus and the command registry, the workspace parts, the file tree, the editor and
// its languages, the plot, the canvas layout; Malachite brings the hub, its notes and cells. Files are the record.
import type { EditorView } from "@codemirror/view";
import {
  commandKey,
  DocsScope,
  download,
  type Example,
  readStored,
  type Theme,
  Toasts,
  useBarFit,
  useFocusMode,
  usePanelFit,
  usePanelWidth,
  useScale,
  useTheme,
  useEngineNotices,
  useToasts,
  writeStored,
} from "@paperboatlab/ui";
import { lastWindow, toAnotherApp } from "@paperboatlab/ui/hold-window";
import { editorOf, editorPatch, type EditorSettings, orderTabs } from "@paperboatlab/ui/editor";
import { DocsWindow, normalizeReaderMargin, READER_MARGINS } from "@paperboatlab/ui/reader";
import { type FileEntry, type FileTreeHandle, GoneBanner } from "@paperboatlab/ui/files";
import {
  baseName,
  fileClick,
  type LoadedSettings,
  Morph,
  type RecentEntry,
  useOpening,
  useSettings,
} from "@paperboatlab/ui/workspace";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { split } from "../shared/frontmatter.ts";
import { cellRuntimes } from "../shared/langs.ts";
import { separated } from "../shared/slides.ts";
import { linkResolver, walkOrder } from "../shared/reader/paths.ts";
import {
  api,
  listen,
  type Entry,
  type HubConf,
  type Item,
  type KnownHub,
  type Lang,
  type Links,
  type LogEvent,
  NoAnswer,
  type NoteData,
  patchItems,
  type Run,
  settingsIO,
  type Workspace,
} from "./api.ts";
import type { Mode } from "./commands.ts";
import { missingIn } from "./create.ts";
import { AboutDialog } from "./AboutDialog.tsx";
import { ClashDialog } from "./ClashDialog.tsx";
import { useFileActions } from "./fileActions.ts";
import { extOf, knowApps, ownerOf, type RegistryApp } from "./files.tsx";
import { FilesPanel } from "./FilesPanel.tsx";
import { useFileTree } from "./fileTree.tsx";
import { hasTocBlock, useHubContents } from "./tocLook.ts";
import { tocFixes } from "./tocFixes.ts";
import { type FilesOrder, hasToctree, NO_GHOSTS, ordered } from "./treeOrder.ts";
import { hubLinks } from "./Graph.tsx";
import { docsAt, docsWindow, HELP, news, toast } from "./help.ts";
import type { MessageId } from "../shared/messages.ts";
import { Disconnected } from "./Disconnected.tsx";
import { OtherPlace } from "./OtherPlace.tsx";
import type { AskedVersion } from "./Side.tsx";
import { HubBanners } from "./HubBanners.tsx";
import { HubDialogs } from "./HubDialogs.tsx";
import { opened, useHubFlow } from "./hubFlow.ts";
import { type PlainText, useHubLoad } from "./hubLoad.ts";
import { useHubNeeds } from "./hubNeeds.ts";
import { useHubPageActs } from "./hubPageActs.ts";
import { LinksPanel } from "./LinksPanel.tsx";
import type { ChangedPicture } from "./Media.tsx";
import type { CodeLook } from "./Note.tsx";
import { NoteBay } from "./NoteBay.tsx";
import type { SlidesKind } from "./SlidesExport.tsx";
import { useNoteEditing } from "./noteEditing.tsx";
import { mergeView } from "@paperboatlab/collab/merge/view";
import { noteSizeKeys } from "./noteSize.ts";
import { OpenDialogs } from "./OpenDialogs.tsx";
import { OtherPages } from "./OtherPages.tsx";
import { useServerEvents } from "./serverEvents.ts";
import { useSteadyKeys } from "./steadyKeys.ts";
import { toSvg } from "../shared/diagram.ts";
import { goneNotes, useGone } from "./useGone.ts";
import { SharedStates } from "./sharedStates.ts";
import { appBase, cellsSaid, guest, noCells, onCells, sharedHub } from "./guest.ts";
import { freshUrl, onBack, onLeft, showsHub, tell, waitForHub } from "./connection.ts";
import { StartPage } from "./StartPage.tsx";
import { PageProvider, useDialogs, useLayout, useTabs } from "./state/context.tsx";
import { useNoteHistory } from "./noteHistory.ts";
import { useTabActions } from "./tabActions.ts";
import { useAsked, useKeptDrawings } from "./keptDrawings.ts";
import { OwnLines } from "./ownLines.ts";
import type { TemplateShelf } from "./templateWords.ts";
import { TopBar } from "./TopBar.tsx";
import { useSharedHub, HubPeople } from "@paperboatlab/ui/workspace";
import { People } from "./People.tsx";
import { peopleRows } from "./peopleRows.ts";
import { useLive } from "./useLive.ts";
import { useDraft } from "./useDraft.ts";
import { FILES_W, LINKS_W, NOTE_MIN, ROW_FIXED } from "./widths.ts";
import { useViewFiles } from "./useViewFiles.ts";
import { asked, useWindowActions } from "./windowActions.ts";
import { useWindowCommands } from "./windowCommands.tsx";
import { WindowDialogs } from "./WindowDialogs.tsx";
import { WindowRail } from "./WindowRail.tsx";

/** A note is edited in Blocks; its Markdown, raw, only from Ctrl K › Edit source. */

const isBool = (v: unknown): v is boolean => typeof v === "boolean";

export function App({ settings }: { settings: LoadedSettings }) {
  return (
    <PageProvider kept={keptLayout}>
      <Window settings={settings} />
    </PageProvider>
  );
}

function Window({ settings: loaded }: { settings: LoadedSettings }) {
  // every app's settings ($PAPERBOAT_HOME/settings.json through the kit's schema), live: a change anywhere shows here
  const [shared, set] = useSettings(settingsIO, loaded);
  // Blocks, the one-mode editor in the making, only when Settings › Malachite › Preview asks for it
  const theme = shared.theme;
  const shown = useTheme(theme);
  useScale(shared.scale);
  // Settings › Editor: the note's editor, its cells and the other files
  // in malachite.toml (the kit's ConfigStore), so every Malachite window has them whatever its port; this browser's
  // copy (malachite.editor) paints the first frame and seeds a first file, which is how an older choice carries over
  const editor = useMemo(() => editorOf(shared), [shared]);
  const setEditor = useCallback(
    (next: EditorSettings) => {
      for (const [k, v] of Object.entries(editorPatch(next, editor))) set(k, v);
    },
    [editor, set],
  );
  const look: CodeLook = useMemo(() => ({ settings: editor, appTheme: shown }), [editor, shown]);
  const shownFiles = shared["malachite.files"],
    setShownFiles = (v: "important" | "all") => set("malachite.files", v); // Important files (the default) or All files
  const allFiles = shownFiles === "all";
  // Files' order (malachite#378): the hub's contents (index.md's toctree), or by name
  const filesOrder: FilesOrder = shared["malachite.files.order"] === "name" ? "name" : "contents",
    setFilesOrder = (v: FilesOrder) => set("malachite.files.order", v);
  const noteSize = noteSizeKeys(Number(shared["malachite.noteSize"]), (n) => set("malachite.noteSize", n)); // the note text's size (the status bar's − 100 % +, Ctrl = and Ctrl -)
  // Settings › Malachite › Margin (malachite#397): the note column's width, the same presets the reader draws
  // (Settings › Hub › Reader › Margin), as the bay's --note-doc-max
  const noteDocMax = READER_MARGINS.find((m) => m.value === normalizeReaderMargin(shared["malachite.margin"]))!.max;
  // a note's text always wraps, at the note text's size
  const prose = useMemo(
    () => ({
      ...editor,
      wrap: true,
      fontSize: editor.fontSize * noteSize.size,
      lineHeight: Math.round(editor.lineHeight * noteSize.size),
    }),
    [editor, noteSize.size],
  );
  // the window's dialogs (client/state/dialogs.ts)
  const { setAbout, setAsk, setNotHub, setSettings, unsaved, setUnsaved } = useDialogs();
  const askUnsaved = (path: string, run: () => void) => {
    const then = (answer: "save" | "drop") => {
      if (answer === "drop") allUnsaved.dropDraft(path);
      run();
    };
    setUnsaved({ path, then });
  };
  const [ws, setWs] = useState<Workspace | null | undefined>(undefined); // undefined: not asked yet; null: the Start page
  const [home, setHome] = useState<string>();
  const [recent, setRecent] = useState<RecentEntry[]>([]); // $PAPERBOAT_HOME/recent.json, every app's
  const [hub, setHub] = useState<HubConf | null>(null);
  // the kit's file tree: Files' head (Collapse all), its menu (Set icon…) and the file actions (a rename) reach it
  const treeView = useRef<FileTreeHandle>(null);
  const [hubs, setHubs] = useState<KnownHub[]>([]);
  const [restored, setRestored] = useState(0);
  const [registry, setApps] = useState<RegistryApp[]>([]);
  const apps = useMemo(() => registry.filter((a) => a.installed), [registry]); // installed beside Malachite: they open their own files
  const [tree, setTree] = useState<Entry[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  // the page shown, the rail's width and the panels hidden (client/state/layout.ts)
  const { page, setPage, wide, hideL, setHideL, hideR, setHideR } = useLayout();
  // Files and Links shown or hidden, kept as the other apps keep theirs: a page loaded again (a reload, Back through a
  // morph) has them as they were, so focus mode, kept too, still holds
  useEffect(() => {
    writeStored("malachite.panels", { l: hideL, r: hideR });
  }, [hideL, hideR]);
  // Focus mode (Ctrl Shift F, View › Focus mode; Ctrl Shift Enter is Run all cells): Files and Links collapse, the note stays; the same
  // key opens them again as they were
  const panelsHidden = useMemo(() => ({ l: hideL, r: hideR }), [hideL, hideR]);
  const setPanelsHidden = useCallback((h: Record<string, boolean>) => {
    setHideL(!!h.l);
    setHideR(!!h.r);
  }, []);
  const focusMode = useFocusMode({ hidden: panelsHidden, onHidden: setPanelsHidden, remember: "malachite.focus" });
  // Files and Links as laid out: those the window has no room for folded, one opened again lying over the note. Every
  // show or hide of either goes through it (Ctrl B, Ctrl Alt B, View, the Panels key, their hide keys and slim bars);
  // the fold is never stored, so a wider window gives back what the user had
  // their widths, dragged on the inner edge (the kit's Panel `onWidth`): kept in the browser, held to the window, and
  // what the fit counts
  const [filesW, setFilesW] = usePanelWidth("malachite.files", FILES_W, { mainMin: NOTE_MIN });
  const [linksW, setLinksW] = usePanelWidth("malachite.links", LINKS_W, { mainMin: NOTE_MIN });
  const fit = usePanelFit({
    hidden: panelsHidden,
    onHidden: setPanelsHidden,
    panels: { r: linksW, l: filesW },
    main: NOTE_MIN,
    fixed: ROW_FIXED,
    rail: wide ? 208 : 52,
  });
  const [trashVersion, setTrashVersion] = useState(0);
  // the open tabs, kept per hub, the shown one, the preview and the pinned (client/state/tabs.ts)
  const { tabs, current, preview, setPreview, pinned } = useTabs();
  const [revealed, setRevealed] = useState<{ path: string } | null>(null); // Reveal in Files: the kit's tree goes to it
  // the note read, with its path: only the shown file's shows and is acted on. Until the next one's answer comes none
  // does: the one before must not stand, be saved or be sealed under the new name
  const [noteOf, setNote] = useState<NoteData | null>(null);
  const note = noteOf?.path === current ? noteOf : null;
  const noteRef = useRef(note); // for the files event: a run card's file changed
  noteRef.current = note;
  // a text file that isn't a note, with the file it is the text of: until the shown file's own text comes none shows,
  // not the file before's (its editor would take that, and its first edit save it over this file)
  const [plainOf, setPlain] = useState<PlainText | null>(null);
  const plain = plainOf?.path === current ? plainOf.text : null;
  const [mode, setMode] = useState<Mode>("blocks");
  const [presenting, setPresenting] = useState(false);
  const [exporting, setExporting] = useState<SlidesKind | null>(null);
  // whether the note shown has a separator, so it can show as slides: asked of every text it has
  const [hasSeparator, setHasSeparator] = useState(false);
  // how many things are wrong on its slides, as NoteBay counts them: Export waits for none
  const [toLookAt, setToLookAt] = useState(0);
  // the runtimes the manifest has a session for (runtimes.list) that run cells: '/', the Note menu and Ctrl K insert a
  // cell and restart a session in each, no other
  const [installed, setInstalled] = useState<Lang[]>([]);
  const readRuntimes = useCallback(() => {
    api.runtimes().then(
      (p) => {
        const now = cellRuntimes(p.runtimes.map((r) => r.name));
        setInstalled((was) => (was.join() === now.join() ? was : now));
      },
      () => setInstalled([]),
    );
  }, []);
  // a shared hub's page only: whether cells run from here, which may change while it is open (guest.ts)
  const cells = useSyncExternalStore(onCells, cellsSaid);
  const [ctx, setCtx] = useState<{ x: number; y: number; at: number | null } | null>(null);
  const [front, setFrontState] = useState<{ path: string; text: string } | null>(null); // the front matter as typed: the properties table's
  const frontRef = useRef(front);
  const setFront = (f: { path: string; text: string } | null) => {
    frontRef.current = f;
    setFrontState(f);
  };
  const [links, setLinks] = useState<Links | null>(null);
  const [runs, setRuns] = useState<Record<string, Run>>({});
  const [running, setRunning] = useState<Record<string, boolean>>({});
  // Closing the last window ends the server, and what runs with it: the browser, or the Paperboat window, asks first
  // ("is still working", Keep open or Close anyway). Switching to another app ends nothing: it asks nothing.
  const working = Object.values(running).some(Boolean);
  useEffect(() => {
    if (!working || guest) return;
    const ask = (e: BeforeUnloadEvent) => {
      if (lastWindow() && !toAnotherApp()) e.preventDefault();
    };
    addEventListener("beforeunload", ask);
    return () => removeEventListener("beforeunload", ask);
  }, [working]);
  const [peekVersion, setPeekVersion] = useState(0);
  const [log, setLog] = useState<LogEvent[]>([]);
  const [examples, setExamples] = useState<Example[]>([]);
  // New note from a template: the installed templates (yours, in every hub), asked again as the window
  // comes back (a package installed from the Launcher brings some) and as the picker opens
  const [shelf, setShelf] = useState<TemplateShelf[]>([]);
  const loadShelf = useCallback(() => api.templates().then(setShelf, () => setShelf([])), []);
  const notes = useToasts();
  const opener = useOpening(); // a hub on its way: Start, the well and Open a hub say so
  const { toasts, show, dismiss, copy } = notes;
  // the host took the right to run while the page is open: it is said once, and what this window asked for and still
  // waits reads skipped at once (the server has dropped it, sessions.ts)
  useEffect(
    () =>
      onCells(() => {
        if (!noCells()) return;
        show(toast("malachite.msg.share-cells-off"));
        setRuns((m) =>
          Object.fromEntries(
            Object.entries(m).map(([hash, r]) => [
              hash,
              r.state === "queued" && asked.has(hash) ? { ...r, state: "skipped" } : r,
            ]),
          ),
        );
      }),
    [show],
  );
  // what the page only read isn't said while the window waits for its server: it is read again then (connection.ts)
  const fail: typeof notes.fail = useCallback(
    (e, title) => (e instanceof NoAnswer && e.again && e.read ? -1 : notes.fail(e, title)),
    [notes.fail],
  );
  const engine = useEngineNotices(listen, { show, dismiss, app: "malachite", makeMachine: api.makeMachine });
  // A version now, whatever the idle time left pending (the server says whether anything had): when a note that was
  // typed in is left for another, and on an explicit save. Never in the way: a hub that keeps no versions says nothing.
  const checkpoint = useCallback(() => void api.checkpointHistory().catch(() => {}), []);
  const typedIn = useRef(new Set<string>()); // the files typed in since their last version
  // the open files that are in the trash or deleted (useGone.ts): their text stays, and nothing is written to them
  const gone = useGone();
  const goneRef = useRef<ReturnType<typeof goneNotes>>(null!); // made below, with all that it takes
  // the lines this window saved, for another's Keep mine that takes one of them (ownLines.ts)
  const [ownLines] = useState(() => new OwnLines());
  const replacedRef = useRef<(path: string, version: string) => void>(() => {});
  // what is typed and not yet saved (useDraft.ts): saved 700 ms after the last key, on Ctrl S, and before what needs it
  const {
    liveText,
    liveFailed,
    liveEnded,
    liveLeft,
    moved: draftMoved,
    savedAgain,
    restoreBlocked,
    draft,
    dirty,
    others,
    saved,
    flush,
    typed,
    dropDraft,
    dropAll,
    unsavedFiles,
    textOf,
    saveAll,
    setAside,
    showDraft,
    fromDisk,
    onDisk,
    savingOf,
    clash,
    refused,
    clashed,
    unsent,
    resolve: answer,
    later,
    whyNot,
  } = useDraft({
    onMoved: (from, to) => movedToRef.current(from, to),
    gone,
    onGone: (p, had) => goneRef.current.went(p, had),
    session: (p) => sessions.get(p),
    locked: () => lockedRef.current,
    wrote: (p, was, now) => ownLines.wrote(p, was, now),
    onSaved: (p, text) => {
      if (extOf(p) !== "md") return;
      // The saved words are the note's from now, not from when it has been read again: an editor made in between (back
      // from the slides, or from Edit source) starts on them, else its next save would take them out of the file.
      if (text !== undefined) setNote((n) => (n?.path === p ? { ...n, text, body: split(text).body } : n));
      const was = onDisk(p);
      api.note(p).then(
        // saved again while it was on its way: what was read may be from before
        (n) => currentRef.current === p && onDisk(p) === was && setNote(n),
        () => {},
      ); // the note as saved (properties, cells)
    },
    onTyped: (path, text, first) => {
      typedIn.current.add(path);
      if (first) keep(path); // the first key in this file keeps a preview, even while another file's draft still saves
      if (path === currentRef.current && extOf(path) === "md") setHasSeparator(separated(text));
      if (extOf(path) === "md") {
        // the properties table follows the front matter: redrawn only when it changes
        const m = /^\uFEFF?---\r?\n[\s\S]*?\r?\n---(\r?\n|$)/.exec(text),
          f = m ? m[0] : "",
          o = frontRef.current;
        if (!o || o.path !== path || o.text !== f) setFront({ path, text: f });
      }
    },
    // another window's or program's changes, in other lines than what is typed: into the editor that shows the file
    onMerged: (path, mine, merged, step) => {
      if (step && path !== currentRef.current && sharedHub()) docStates.loaded(path, merged);
      if (extOf(path) !== "md") {
        if (path === currentRef.current && plainView.current) mergeView(plainView.current, merged, step);
      } else if (path === currentRef.current && noteRef.current?.path === path) {
        if (modeRef.current === "blocks") blocksApi.current?.merge(mine, merged, step);
        else if (modeRef.current === "source" && liveView.current) mergeView(liveView.current, merged, step);
        setHasSeparator(separated(merged));
        setFront(null); // the properties table reads the note again
      }
    },
    show,
    asking: !!unsaved,
  });
  // the drawings not yet saved, and with them all that is asked about before it would go
  const drawings = useKeptDrawings(
    (p, svg) => {
      reload();
      if (currentRef.current === p) setPlain({ path: p, text: svg });
    },
    (p, was, now) => ownLines.wrote(p, was, now),
  );
  const changed = drawings.question();
  const [picture, setPicture] = useState<ChangedPicture>(); // changed in its editor, not saved
  const allUnsaved = useAsked({
    texts: { unsavedFiles, textOf, saveAll, dropDraft, whyNot },
    drawings,
    picture,
    saved: (p) => show(toast("malachite.msg.drawing-saved", { path: p })),
    fail: (e) => fail(e),
  });
  // nothing is written into a file that is gone, a drawing's shown or not: it is asked about as Save as
  const notThere = (p: string) =>
    gone.has(p) || (drawings.of(p)?.base !== undefined && !items.some((i) => i.path === p));
  const { answerHub, answering, hubNeeds, installNeeds, needs, needsHub } = useHubNeeds({ fail, show });
  const currentRef = useRef(current);
  currentRef.current = current;
  // Every Links response shares one order, so initial loads, live events and Restore cannot replace a newer view.
  const linksRequest = useRef(0);
  const loadLinks = useCallback((p: string | null, onError?: (e: unknown) => void) => {
    if (p !== null && (extOf(p) !== "md" || currentRef.current !== p)) return;
    const request = ++linksRequest.current;
    if (p === null) {
      setLinks(null);
      return;
    }
    void api.links(p).then(
      (value) => {
        if (request === linksRequest.current && currentRef.current === p) setLinks(value);
      },
      (e) => {
        if (request === linksRequest.current && currentRef.current === p) onError?.(e);
      },
    );
  }, []);
  // each file's undo, kept while other files show: the shown, a pinned or an unsaved one never
  // dropped for room
  const [docStates] = useState(() => new SharedStates());
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const plainView = useRef<EditorView | null>(null);
  docStates.hold = (p) =>
    p === currentRef.current || pinned.has(p) || allUnsaved.unsavedFiles().includes(p) || drawings.held(p).length > 0;
  const sessionNote = useRef<Partial<Record<Lang, number>>>({});

  const wsId = ws?.hub ?? null;
  const wsRef = useRef(wsId);
  wsRef.current = wsId;
  // asked again in another hub, and where what a guest may run changes
  useEffect(() => readRuntimes(), [readRuntimes, mode, wsId, cells]);
  // an example opened where it is: the server says so, with its name, however the window was opened (with or
  // without ?example=, paperboat tells it), as does this window's URL for the hub it first opened.
  // Read-only: nothing on the page changes it (the server refuses anyway); its banner copies it
  const firstHub = useRef<string | null | undefined>(undefined);
  if (firstHub.current === undefined && ws !== undefined) firstHub.current = wsId;
  const example = ws?.example ?? (opened && ws && ws.hub === firstHub.current ? { id: opened.id } : undefined);
  // a note that isn't UTF-8 has � for some of its letters, and a change saves those: said as it first shows. Its bytes
  // are read too, for a copy of it should the file go (useGone.ts)
  const saidNotUtf8 = useRef(new Set<string>());
  useEffect(() => {
    if (!current || note?.path !== current || note.utf8 !== false) return;
    api.text(current).catch(() => {}); // gone already: what was read before stays
    const key = `${wsId}/${current}`;
    if (saidNotUtf8.current.has(key)) return;
    saidNotUtf8.current.add(key);
    show(toast("malachite.msg.note-not-utf8", { name: baseName(current) }));
  }, [current, note, wsId, show]);
  const exampleName = example && (opened?.id === example.id ? opened.name : (example.name ?? ws?.name ?? "It"));
  const locked = example ? `${exampleName} is an example: copy it to change it` : undefined;
  const ro = !!locked;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const {
    session,
    sessions,
    people,
    moved: liveMoved,
    rejoin,
  } = useLive({
    onMoved: (from, to) => movedToRef.current(from, to),
    gone: gone.has,
    hub: wsId,
    note: !ro && note?.path === current ? note : null,
    file: current,
    changed: (p, text) => {
      liveText(p, text);
      if (currentRef.current !== p) return;
      if (modeRef.current === "source" && liveView.current) mergeView(liveView.current, text, false);
      setHasSeparator(separated(text));
      setFront({ path: p, text: text.slice(0, text.length - split(text).body.length) });
    },
    failed: liveFailed,
    saved: (p) => {
      savedAgain(p);
      if (textOf(p) !== undefined) {
        dropDraft(p);
        const about = unsaved?.path ?? currentRef.current;
        // a question about other windows' files too stays
        if (unsaved && !unsaved.others && (unsaved.closing ? !allUnsaved.unsavedFiles().length : about === p))
          setUnsaved(null);
        if (currentRef.current === p) load(p, true);
      }
    },
    reload: (p, had) => {
      // what shows keeps the last of it, also before the file is asked for again
      const n = noteRef.current;
      if (had && n?.path === p) setNote({ ...n, text: had.text, body: split(had.text).body });
      load(p, true, had);
    },
    typed: (p) => ({ text: textOf(p), on: onDisk(p) }),
    settle: async () => {
      await saveAll();
      // a file that waits for an answer (changed on disk in the lines typed here) is alone until it has it
      while (unsavedFiles().some(clashed)) await new Promise((r) => setTimeout(r, 500));
    },
    ended: (p, text, file, sent, tooLarge) => {
      const shown = currentRef.current === p;
      if (tooLarge) show(toast("malachite.msg.live-too-large", { name: baseName(p) }));
      if (!liveEnded(p, text, file, sent, shown) && shown) load(p, true);
    },
    lost: wordsKept,
  });
  // A file renamed or moved, by this window or another (malachite#561): what shows and what is typed go on under its
  // new name, the editor as it was (`steady`). `movedTo` (fileActions.ts) does the tabs and the histories with it.
  const steady = useSteadyKeys();
  const movedToRef = useRef<(from: string, to: string) => void>(() => {});
  const moved = useCallback((from: string, to: string) => movedToRef.current(from, to), []);
  // a drawing not saved, as it is on screen: Save as and Download write that
  const drawn = (p: string) => {
    const kept = drawings.of(p);
    return kept && toSvg(kept.d);
  };
  const follow = (from: string, to: string) => {
    const at = (p: string) => (p === from || p.startsWith(`${from}/`) ? to + p.slice(from.length) : p);
    const named = <T extends { path: string }>(x: T | null) =>
      x && at(x.path) !== x.path ? { ...x, path: at(x.path) } : x;
    gone.moved(from, to); // first: nothing is written to a gone note under its new name either
    drawings.moved(from, to);
    draftMoved(from, to);
    ownLines.moved(from, to);
    liveMoved(from, to);
    steady.moved(from, to);
    setNote((n) => (extOf(at(n?.path ?? "")) === "md" ? named(n) : null)); // no note under its new name: read as a file
    setPlain(named);
    if (frontRef.current) setFront(named(frontRef.current));
    for (const p of [...typedIn.current])
      if (at(p) !== p) {
        typedIn.current.delete(p);
        typedIn.current.add(at(p));
      }
  };
  const changeTheme = (t: Theme) => set("theme", t);
  useEffect(() => writeStored("malachite.rail.wide", wide), [wide]);
  useEffect(() => {
    if (wsId) writeStored(`malachite.tabs:${wsId}`, tabs);
  }, [tabs]);
  useEffect(() => {
    if (wsId) writeStored(`malachite.tab:${wsId}`, current);
  }, [current]);
  useEffect(() => {
    if (wsId) writeStored(`malachite.preview:${wsId}`, preview);
  }, [preview]);
  // a preview is never pinned, and one closed, renamed or moved is gone (a renamed one comes back kept)
  useEffect(() => {
    if (preview && (pinned.has(preview) || !tabs.includes(preview))) setPreview(null);
  }, [preview, pinned, tabs]);
  useEffect(() => {
    if (wsId) writeStored(`malachite.pinned:${wsId}`, [...pinned]);
  }, [pinned]);
  const strip = useMemo(() => orderTabs(tabs, pinned), [tabs, pinned]);
  // a note that shows: what was typed in it, else its file, else what others have typed
  useEffect(() => {
    if (note)
      setHasSeparator(separated(session?.text ?? (draft.current?.path === note.path ? draft.current.text : note.text)));
  }, [note, session]);

  // The index is read whole and patched by file events, in one order: an answer to an older read is dropped, and what
  // changed while a read was on its way goes on top of its answer.
  const sinceRead = useRef<[Item[], string[]][] | null>(null);
  const reload = useCallback(() => {
    api.tree().then(setTree, fail);
    const since: [Item[], string[]][] = (sinceRead.current = []);
    api.index().then((all) => {
      if (sinceRead.current !== since) return;
      sinceRead.current = null;
      setItems(since.reduce((its, [updated, gone]) => patchItems(its, updated, gone), all));
    }, fail);
  }, [fail]);
  const patchIndex = useCallback((updated: Item[], gone: string[]) => {
    sinceRead.current?.push([updated, gone]);
    setItems((its) => patchItems(its, updated, gone));
  }, []);
  const loadRecent = useCallback(
    () =>
      api.recent().then(
        (r) => setRecent(r.recent),
        () => {},
      ),
    [],
  );
  // ── a switch of hubs ── nothing of the hub before may stay, so the page is loaded again; one with something not saved
  // waits for its own hub instead (Disconnected.tsx)
  const switching = useRef(false); // this window asked for the switch: its answer says what to open (hubFlow.ts)
  const [leaving, setLeaving] = useState<{ open?: string }>();
  const unsavedTexts = () => allUnsaved.unsavedFiles().map((path) => ({ path, text: allUnsaved.textOf(path) ?? "" }));
  const leave = useCallback(
    // once: what asked for the switch says which file to open, and a second word of the switch doesn't
    (open?: string) => (allUnsaved.unsavedFiles().length ? waitForHub() : setLeaving((was) => was ?? { open })),
    [allUnsaved.unsavedFiles],
  );
  useEffect(() => onLeft(() => void (switching.current || leave())), [leave]);
  // as an effect: by then nothing of the page's asks whether to leave it (useDraft)
  useEffect(() => {
    if (!leaving) return;
    const url = freshUrl();
    if (page === "notes") url.searchParams.delete("page");
    else url.searchParams.set("page", page);
    if (leaving.open) url.searchParams.set("open", leaving.open);
    location.replace(url);
  }, [leaving]);
  const loadWs = useCallback(
    () =>
      api.workspace().then((r) => {
        if (!showsHub(r.workspace)) return void (switching.current || leave());
        setWs(r.workspace);
        setHome(r.home);
        if (r.notHub) setNotHub(r.notHub);
        // what the hub has to say once it has opened (a line added to its .gitignore), as the catalogue words it
        for (const n of r.notices ?? []) show(news({ id: n.id as MessageId, title: n.title, detail: n.detail }));
      }, fail),
    [fail, show, leave],
  );
  useEffect(() => {
    loadWs();
    api.examples().then(setExamples, () => {});
  }, [loadWs]);
  // the apps installed beside Malachite: read when the page loads, and again when the window is back in front (an app may
  // have been installed or removed in a terminal meanwhile, malachite#354) and when a file another app owns is opened
  const lastApps = useRef("");
  const readApps = useCallback((fresh: boolean) => {
    api.apps(fresh).then(
      (all) => {
        const now = JSON.stringify(all);
        if (now === lastApps.current) return;
        lastApps.current = now;
        knowApps(all);
        setApps(all);
      },
      () => {
        lastApps.current = "";
        setApps([]);
      },
    );
  }, []);
  useEffect(() => {
    readApps(false);
    const back = () => {
      if (document.visibilityState === "hidden") return;
      readApps(true);
      readRuntimes(); // a runtime too may have come or gone meanwhile
    };
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", back);
    return () => {
      window.removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", back);
    };
  }, [readApps, readRuntimes]);
  useEffect(() => {
    if (current && ownerOf(current)) readApps(false); // the server keeps what it read for 10 s
  }, [current, readApps]);
  const { load, pending } = useHubLoad({
    live: (p) => sessions.has(p),
    blocksApi: () => blocksApi.current,
    currentRef,
    docStates,
    draft,
    dropAll: () => {
      dropAll();
      drawings.clear();
      ownLines.clear();
    },
    dropDraft,
    fail,
    gone,
    onBack: (p, at) => void goneRef.current.back(p, at),
    onMoved: (from, to) => movedToRef.current(from, to),
    onGone: (p, had) => goneRef.current.went(p, had),
    loadLinks,
    liveView: () => liveView.current,
    loadRecent,
    modeRef,
    needs,
    needsHub,
    noteRef,
    onDisk,
    open: (p, side, view, glance) => open(p, side, view, glance),
    plainView,
    savingOf,
    reload,
    setFront,
    setHub,
    setHubs,
    setItems,
    setLinks,
    setLog,
    setNote,
    setPlain,
    setRuns,
    setTree,
    show,
    showDraft,
    fromDisk,
    wsId,
  });

  useServerEvents({
    currentRef,
    dismiss,
    draft,
    engine,
    fail,
    load,
    loadLinks,
    loadShelf,
    loadWs,
    moved,
    noteRef,
    opener,
    patchIndex,
    there: (items) => {
      // by its name, or by the one it had, where a restore of one whose folder was renamed puts it
      for (const p of gone.paths())
        if (items.some((i) => i.path === p || i.path === gone.of(p)?.from)) void goneRef.current.back(p);
    },
    replaced: (p, version) => replacedRef.current(p, version),
    reload,
    saved,
    sessionNote,
    setLog,
    setPeekVersion,
    setRunning,
    setRuns,
    setTree,
    show,
  });
  useEffect(() => {
    if (page === "log") api.log().then(setLog, fail);
  }, [page, fail]);
  // the page hears only of what changes: which runtimes run a cell is asked when a hub shows, and after a loss
  const readRunning = useCallback(
    () =>
      api.running().then(
        // news that came while this was asked is newer
        ({ langs }) => setRunning((m) => ({ ...Object.fromEntries(langs.map((l) => [l, true])), ...m })),
        () => {}, // the key shows no mark until the next news
      ),
    [],
  );
  useEffect(() => {
    setRunning({});
    if (wsId) void readRunning();
  }, [wsId, readRunning]);
  // the server is back after a loss (malachite#558): what shows is read again, and what was typed meanwhile is saved
  useEffect(
    () =>
      onBack(() => {
        void loadWs();
        tell({ type: "views" });
        if (!guest) settingsIO.get().then((settings) => tell({ type: "settings", settings }), fail);
        setRunning({});
        setPeekVersion((v) => v + 1);
        if (page === "log") api.log().then(setLog, fail);
        if (!wsRef.current) return;
        void readRunning();
        api.hub().then(setHub, fail);
        reload();
        setRuns((m) =>
          Object.fromEntries(Object.entries(m).filter(([, r]) => r.state !== "running" && r.state !== "queued")),
        );
        load(currentRef.current, true);
        void saveAll();
      }),
    [loadWs, load, reload, saveAll, fail, page, readRunning],
  );

  const { closeTabs, glance, keep, open } = useTabActions({
    currentRef,
    editor,
    loadRecent,
    saveAll,
    setMode,
    strip,
    unsavedFiles,
    held: gone.has,
    ask: askUnsaved,
    drawings,
  });
  // words typed here are only in a version now: one toast a note, for the last such version
  const keptToasts = useRef(new Map<string, number>());
  const [versionsOf, setVersionsOf] = useState<AskedVersion | null>(null);
  const showVersions = (path: string, version?: string) => {
    fit.set("r", false);
    setVersionsOf({ path, version });
  };
  function wordsKept(path: string, version?: string) {
    const run = () => {
      open(path);
      showVersions(path, version);
    };
    const id = show({
      ...toast("malachite.msg.words-kept"),
      id: keptToasts.current.get(path),
      actions: [
        { label: "Dismiss", run() {} },
        { label: "Show them", primary: true, run },
      ],
    });
    keptToasts.current.set(path, id);
  }
  // another window's Keep mine took a line written here: one toast a file, with the way to the version that has it
  const replacedToasts = useRef(new Map<string, number>());
  // the versions already looked at: the host's window of a shared hub hears of one from both of its servers
  const lookedAt = useRef(new Set<string>());
  replacedRef.current = (path, version) => {
    const seen = `${version}\n${path}`;
    if (!ownLines.has(path) || lookedAt.current.has(seen)) return;
    lookedAt.current.add(seen);
    api.versionDiff(version, path).then(
      ({ before, after }) => {
        if (before === null || after === null || !ownLines.taken(path, before, after)) return;
        const id = show({
          ...toast("malachite.msg.words-replaced", { name: baseName(path) }),
          id: replacedToasts.current.get(path),
          actions: [
            { label: "Dismiss", run() {} },
            {
              label: "Show them",
              primary: true,
              run: () => {
                open(path);
                showVersions(path, version);
              },
            },
          ],
        });
        replacedToasts.current.set(path, id);
      },
      () => {},
    );
  };
  useEffect(() => {
    const pg = new URLSearchParams(location.search).get("page");
    if (pg === "graph" || pg === "views" || pg === "log") setPage(pg);
  }, []);
  // another note shows: the one that was typed in gets its version, once what was typed in it is saved (hubLoad.ts)
  const left = useRef(current);
  useEffect(() => {
    const was = left.current;
    left.current = current;
    if (was && was !== current && typedIn.current.delete(was))
      void (savingOf(was) ?? Promise.resolve()).then(checkpoint);
  }, [current, savingOf, checkpoint]);
  // Ctrl S, wherever the key is heard (the editor's own key, the window's Save): the save comes first, then the version
  useEffect(() => {
    const save = (e: KeyboardEvent) => {
      if (e.repeat || !commandKey(e) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "s") return;
      setTimeout(() => {
        const p = currentRef.current;
        void flush.current().then(() => {
          if (p) typedIn.current.delete(p);
          checkpoint();
        });
      }, 0);
    };
    addEventListener("keydown", save, true);
    return () => removeEventListener("keydown", save, true);
  }, [flush, checkpoint]);

  // links resolve by path and name only: the same function while only what is in files changes (a save), so a
  // note's rendering stays as it is
  const pathList = useMemo(() => items.map((i) => i.path).join("\n"), [items]);
  const resolve = useMemo(() => linkResolver(pathList ? pathList.split("\n").sort(walkOrder) : []), [pathList]);
  const allLinks = useMemo(() => hubLinks(items, resolve), [items, resolve]);
  /** The open note's links to files not written yet that Create can start (Note › Create all missing). */
  const missing = useMemo(() => (note ? missingIn(note.body, note.path, resolve) : []), [note, resolve]);

  // the hub's files as the kit's tree rows: in Important files, no minor one but the open file (and its folders),
  // which says it is hidden there. Never the hub's own .paperboat: it is not a file of the user's, and its file may
  // be open (the hub's settings) without the folder ever showing (malachite#476)
  const sharedView = useSharedHub(appBase ? "malachite" : undefined, current);
  const shownPath = revealed?.path ?? current;
  // whether the hub has a file at this path, one that Files leaves out too: Export… says when it replaces
  const hubHas = useCallback(
    (path: string) => {
      const look = (es: Entry[]): boolean =>
        es.some((e) => e.path === path || (path.startsWith(`${e.path}/`) && look(e.children ?? [])));
      return look(tree);
    },
    [tree],
  );
  const entries = useMemo(() => {
    const out: FileEntry[] = [];
    const present = peopleRows(people);
    const conflict = new Set(hub?.conflicts ?? []); // a sync client's copy: marked so it gets looked at
    const walk = (es: Entry[], depth: number) => {
      for (const e of es) {
        const hidden = !allFiles && e.minor;
        if (hidden && (e.path === ".paperboat" || (shownPath !== e.path && !shownPath?.startsWith(`${e.path}/`))))
          continue;
        const badge = conflict.has(e.path) ? "conflict" : hidden && e.kind === "file" ? "hidden" : undefined;
        const at = out.push({
          path: e.path,
          name: e.name,
          depth,
          kind: e.kind === "dir" ? "folder" : "file",
          people: sharedView ? sharedView.files[e.path] : present.filter((p) => p.path === e.path).map((p) => p.disc),
          ...(badge ? { badge } : {}),
          ...(e.icon ? { icon: e.icon } : {}),
          // the Open picker says these (the kit's OpenFile)
          ...(e.kind === "file" ? { modifiedAt: e.mtime, size: e.size } : {}),
        });
        if (e.children) walk(e.children, depth + 1);
        if (e.children?.length && out.length === at) out.pop(); // a folder of minor files only (views/): hidden with them
      }
    };
    walk(tree, 0);
    return out;
  }, [tree, hub?.conflicts, allFiles, shownPath, people, sharedView]);
  // Rename…'s prompt for a note a toctree lists (tocFixes, set once the fixes are made below)
  const renamedRef = useRef<(from: string, to: string) => void>(() => {});
  const shownItems = useMemo(() => (allFiles ? items : items.filter((i) => !i.minor)), [items, allFiles]);
  // the hub's contents, while Files follows them, the Graph shows (its tree starts at their start note) or the open
  // note has a toctree (its Contents card checks them)
  const contents = useHubContents(items, filesOrder === "contents" || page === "graph" || hasTocBlock(note?.text));
  // the tree's rows in Files' order, with a ghost row for each toctree line to no note (treeOrder.ts)
  const treeRows = useMemo(() => ordered(entries, contents, filesOrder), [entries, contents, filesOrder]);
  const {
    actions,
    fileSteps,
    filesIn,
    fromTemplate,
    inFiles,
    made,
    movedTo,
    nameFromTemplate,
    newNote,
    own,
    prune,
    refuse,
    slideStep,
    step,
    tabItems,
    undoWords,
  } = useFileActions({
    treeView,
    allLinks,
    apps,
    closeTabs,
    copy,
    currentRef,
    dirty,
    docStates,
    entries,
    fail,
    follow,
    glance,
    items,
    keep,
    load,
    loadShelf,
    locked,
    open,
    openApp: (app: string, p: string, copy: boolean) => openApp(app, p, copy),
    reload,
    renamed: (from: string, to: string) => renamedRef.current(from, to),
    setRevealed,
    setTrashVersion,
    show,
    dismiss,
    showFiles: () => fit.set("l", false),
    strip,
    tree,
    ws,
    wsId,
    others,
    saveAll,
    unsavedFiles,
    slides: mode === "slides",
  });
  movedToRef.current = movedTo;
  goneRef.current = goneNotes({
    gone,
    current: () => currentRef.current,
    note: () => noteRef.current,
    setNote,
    setPlain,
    textOf,
    drawn,
    onDisk,
    liveLeft,
    saveAll,
    dropDraft: allUnsaved.dropDraft,
    load,
    rejoin,
    moved: movedTo,
    open: (p) => open(p),
    closeTabs,
    ask: askUnsaved,
    forget: (p) => {
      docStates.drop(p);
      if (currentRef.current !== p) return;
      setNote(null);
      setPlain(null);
      load(p, true);
    },
    setAsk,
    fail,
  });
  useEffect(() => {
    for (const p of gone.paths()) if (p !== current && !strip.includes(p)) gone.back(p); // its tab is closed
  }, [strip, current]);
  useEffect(() => setRevealed(null), [current]);

  const {
    appFor,
    card,
    createFiles,
    onLink,
    openApp,
    openSwitcher,
    runAll,
    runCell,
    settle,
    showFiles,
    stopCell,
    switchTo,
    openOther,
  } = useWindowActions({
    sharedView,
    apps,
    clashed,
    draft,
    fail,
    fit,
    flush,
    glance,
    hub,
    keep,
    load,
    locked,
    open,
    prune,
    recent,
    reload,
    setRuns,
    shared,
    show,
    step,
    ws,
    saveAll,
  });
  // Only deliberate file picks follow the preference. Links and tab navigation stay in this hub.
  const pickFile = (path: string, keep = false) => {
    if (!gone.has(path)) return picked(path, keep);
    void goneRef.current.pick(path, () => picked(path, keep)); // another file may have the name by now
  };
  const picked = (path: string, keep: boolean) => {
    const target = fileClick(path, { apps: registry, self: "malachite", click: shared.otherFiles ?? "preview" });
    const url = sharedView?.destination(path);
    if (url)
      void settle().then((ok) => {
        if (ok) location.assign(url);
      }, fail);
    else if (appBase && path.toLowerCase().endsWith(".psf"))
      window.open(
        appBase.slice(0, -"malachite".length) + "simplicial/?open=" + encodeURIComponent(path),
        "_blank",
        "noopener",
      );
    else if (!guest && target.go === "app") void openApp(target.app.name, path, false);
    else if (keep) open(path);
    else glance(path);
  };
  // the contents' fixes: a ghost row's menu, a drag in contents order, the rename prompts (tocFixes.ts)
  const titles = useMemo(() => new Map(items.filter((i) => i.type === "md").map((i) => [i.path, i.title])), [items]);
  const filePaths = useMemo(() => new Set(items.map((i) => i.path)), [items]);
  const noteHistory = useNoteHistory(
    wsId,
    note?.path === current || (plain !== null && current && extOf(current) !== "svg") ? current : null,
    mode === "slides" && !!note,
    filePaths,
    (p, slides) => open(p, false, slides ? "slides" : "blocks"),
  );
  const fixes = tocFixes({
    contents,
    createFiles,
    draft,
    fail,
    flush,
    locked,
    move: actions.move,
    open,
    reload,
    resolve,
    setAsk,
    show,
    titles,
  });
  renamedRef.current = fixes.renamed;
  const {
    blockRun,
    blocksApi,
    codePalette,
    dropBlocks,
    embedCreatable,
    embedCreate,
    embedTargets,
    fileKeys,
    followLink,
    keepBackup,
    linkLook,
    liveView,
    mediaFor,
    mermaidToDrawing,
    noteExt,
    noteKeys,
    noteMenu,
    pictureDialog,
    renderEmbed,
    embedPath,
    setProps,
    toc,
  } = useNoteEditing({
    apps,
    appFor,
    card,
    clashed,
    createFiles,
    current,
    currentRef,
    draft,
    fail,
    flush,
    glance,
    items,
    keys: steady,
    drawings,
    states: docStates,
    locked,
    lockedRef,
    look,
    contents,
    fixes,
    mode,
    note,
    onLink,
    onPicture: setPicture,
    open,
    openApp,
    reload,
    resolve,
    ro,
    runCell,
    runs,
    runtimes: installed,
    show,
    stopCell,
  });

  // About asks the server for the hub format and Paperboat's version as it opens
  const openAbout = () => {
    setAbout({});
    api.about().then(
      (r) => setAbout((a) => a && r),
      () => {},
    );
  };

  const {
    closeFile,
    closeHub,
    copyExample,
    copyTo,
    goBack,
    offer,
    leaveHub,
    newHub,
    offerExample,
    onRecent,
    openExample,
    openFile,
    openFolder,
    openPath,
    pickFolder,
    recentItems,
    saveAs,
  } = useHubFlow({
    closeTabs,
    current,
    drawn,
    draft,
    dropDraft: allUnsaved.dropDraft,
    example,
    exampleName,
    examples,
    fail,
    flush,
    home,
    hubs,
    loadRecent,
    locked,
    note,
    open,
    opener,
    pending,
    recent,
    reload,
    setExamples,
    setWs,
    show,
    ws,
    wsRef,
    saveAll: allUnsaved.saveAll,
    savingOf,
    setAside,
    unsavedFiles: allUnsaved.unsavedFiles,
    held: notThere,
    switching,
    leave,
  });

  const {
    commands: registered,
    searchItems: listed,
    shot,
  } = useWindowCommands({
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
    glance: pickFile,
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
    runAll,
    runtimes: installed,
    setEditor,
    setMode,
    setPresenting,
    setExporting,
    separated: hasSeparator,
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
  });
  // The Save command makes a version too, as Ctrl S does: after the save it asks for one. The menu bar and Settings
  // read `commands`; Ctrl K's search has the same command among its items.
  const saveWithVersion = useCallback(
    (run: () => void) => {
      run();
      const p = currentRef.current;
      void flush.current().then(() => {
        if (p) typedIn.current.delete(p);
        checkpoint();
      });
    },
    [flush, checkpoint],
  );
  const commands = useMemo(
    () => registered.map((c) => (c.id === "file.save" ? { ...c, run: () => saveWithVersion(c.run) } : c)),
    [registered, saveWithVersion],
  );
  const searchItems = useCallback(
    () => listed().map((i) => (i.id === "file.save" ? { ...i, run: () => saveWithVersion(i.run) } : i)),
    [listed, saveWithVersion],
  );
  const { collapseAll, describe, fileTree } = useFileTree({
    tree: treeView,
    actions,
    contentsOrder: treeRows.ghosts !== NO_GHOSTS,
    current,
    entries: treeRows.entries,
    fixes,
    ghosts: treeRows.ghosts,
    fail,
    fileSteps,
    filesIn,
    pickFile,
    hub: hub ? { id: hub.id, name: hub.name } : null,
    items,
    own,
    refuse,
    reload,
    revealed,
    ro,
  });
  const t = current ? extOf(current) : "";
  const liveProps = useMemo(
    () => (note ? split(front?.path === note.path ? front.text : note.text).props : {}),
    [note, front],
  );
  const nRunning = Object.values(running).filter(Boolean).length;
  // the Hub page of Settings: what each of its keys does
  const { hubPageActs } = useHubPageActs({ copyTo, fail, hub, installNeeds, loadWs, setHub, setHubs, show });
  // in a window too narrow for the bar's keys: icons only (the kit's useBarFit; New note's name its .bar-label)
  const bar = useBarFit();
  const mdCount = items.filter((i) => i.type === "md").length;
  useViewFiles(ws === undefined ? undefined : wsId, show, (e) => fail(e));

  return (
    <DocsScope docs={docsAt()}>
      {/* the kit's own toasts link Learn more to Malachite's docs */}
      <div
        className={`win frame${ws ? "" : " start"}`}
        data-save-notice={
          (sharedHub() &&
            toasts.some(
              (t) =>
                t.msg === "malachite.msg.save-failed" ||
                t.msg === "malachite.msg.restore-unsaved" ||
                t.msg === "malachite.msg.saved-again",
            )) ||
          undefined
        }
      >
        <Morph app="malachite" label="Malachite" before={settle} />
        <TopBar
          people={
            sharedView ? (
              <HubPeople hub={sharedView} open={(path) => pickFile(path, true)} />
            ) : (
              <People people={people} open={open} />
            )
          }
          {...{
            bar,
            closeHub,
            commands,
            fit,
            fromTemplate,
            home,
            hubs,
            leaveHub,
            nRunning,
            newNote,
            notes,
            openFolder,
            opener,
            peekVersion,
            recentItems,
            ro,
            shelf,
            showFiles,
            ws,
          }}
        />

        {ws && <WindowRail {...{ mdCount, nRunning }} />}

        {!ws && <StartPage {...{ home, newHub, onRecent, openFile, openFolder, opener, recent, ws }} />}
        {ws && (
          <main className="pages">
            <HubBanners
              {...{ copyTo, example, exampleName, examples, fail, home, hubNeeds, installNeeds, needs, ro, show }}
            />
            {page === "notes" && (
              <div className="notes-page" data-help={HELP.notes}>
                <FilesPanel
                  {...{
                    actions,
                    allFiles,
                    collapseAll,
                    contentsStart: hasToctree(contents) ? contents.start.path : null,
                    fail,
                    fileTree,
                    filesOrder,
                    fit,
                    hub,
                    newNote,
                    reload,
                    ro,
                    setFilesOrder,
                    setShownFiles,
                    show,
                    shownItems,
                    trashVersion,
                    width: filesW,
                    onWidth: setFilesW,
                  }}
                />

                <NoteBay
                  {...{
                    others,
                    actions,
                    apps,
                    editorKey: steady.of,
                    drawings,
                    blockRun,
                    blocksApi,
                    closeTabs,
                    codePalette,
                    ctx,
                    dirty,
                    docStates,
                    draft,
                    dropBlocks,
                    embedCreatable,
                    embedCreate,
                    embedTargets,
                    fail,
                    fileKeys,
                    followLink,
                    glance,
                    hub,
                    installed,
                    items,
                    keep,
                    keepBackup,
                    linkLook,
                    links,
                    toc,
                    session,
                    editing: people
                      .filter((p) => p.note === current && p.state !== "lost")
                      .map((p) => p.name)
                      .join(", "),
                    liveProps,
                    liveView,
                    locked,
                    look,
                    made,
                    mediaFor,
                    mermaidToDrawing,
                    mode,
                    newNote,
                    note,
                    noteExt,
                    noteKeys,
                    noteMenu,
                    noteDocMax,
                    noteHistory,
                    noteSize,
                    openApp,
                    own,
                    plain,
                    plainView,
                    prose,
                    renderEmbed,
                    embedPath,
                    restored,
                    ro,
                    showVersions,
                    runs,
                    setCtx,
                    setMode,
                    presenting,
                    setPresenting,
                    exporting,
                    setExporting,
                    flush,
                    hubHas,
                    onToLookAt: setToLookAt,
                    setProps,
                    show,
                    slides: hasSeparator,
                    slideStep,
                    stopCell,
                    strip,
                    t,
                    tabItems,
                    typed,
                    notSaved:
                      !!current &&
                      (clashed(current) ||
                        unsent.has(current) ||
                        !!gone.of(current)?.said ||
                        drawings.held(current).length > 0),
                    kept: current ? gone.of(current)?.bytes : undefined,
                    gone: current && gone.of(current)?.said && (
                      <GoneBanner
                        className="file-strip"
                        onRestore={
                          gone.of(current)!.trash &&
                          (() => void goneRef.current.restore(current, gone.of(current)!.trash!))
                        }
                        onSaveAs={goneRef.current.copies(current) ? () => goneRef.current.saveAs(current) : undefined}
                        onDownload={
                          goneRef.current.copies(current)
                            ? () => download(baseName(current), goneRef.current.file(current))
                            : undefined
                        }
                        why={gone.of(current)!.why}
                      />
                    ),
                    unsaved,
                  }}
                />

                <LinksPanel
                  {...{
                    allLinks,
                    current,
                    dropDraft,
                    fromDisk,
                    saveAll,
                    unsavedFiles,
                    restoreBlocked,
                    fail,
                    fit,
                    glance,
                    items,
                    isCurrent: (p) => currentRef.current === p,
                    loadLinks,
                    links,
                    onLink,
                    reload,
                    setFront,
                    setNote,
                    setRestored,
                    t,
                    width: linksW,
                    onWidth: setLinksW,
                    versionsOf,
                  }}
                />
              </div>
            )}
            {page !== "notes" && (
              <OtherPages
                {...{ allLinks, copy, current, fail, glance, items, log, mdCount, ro, show, step, wsId }}
                start={contents?.start?.path}
              />
            )}
          </main>
        )}

        <WindowDialogs
          {...{
            appFor,
            apps,
            commands,
            editor,
            example,
            examples,
            hub,
            hubPageActs,
            offer,
            needsOffer: needs.offer,
            fromPaperboat: { openOther, openExample, offerExample, installed: setExamples, show, fail },
            locked,
            open,
            openApp,
            sharedView,
            searchItems,
            set,
            setEditor,
            shared,
            switchTo,
            ws,
          }}
        />
        {clash && (
          <ClashDialog
            path={clash}
            refused={refused}
            later={later}
            answer={(pick) => void answer(clash, pick, api.keepVersion).catch(fail)}
          />
        )}
        {changed && (
          <ClashDialog
            drawing
            path={changed.path}
            refused={changed.refused}
            later={drawings.later}
            answer={(pick) => void drawings.answer(pick).catch(fail)}
          />
        )}
        {/* before the others: Make a package asks for its folder over itself */}
        <HubDialogs {...{ answerHub, answering, apps, fail, home, hub, loadShelf, pickFolder, setHubs, show }} />
        <OpenDialogs
          {...{
            saveAll: allUnsaved.saveAll,
            unsavedFiles: allUnsaved.unsavedFiles,
            held: notThere,
            saveElsewhere: (p: string, then: () => void) => goneRef.current.saveAs(p, then),
            copyExample,
            current,
            describe,
            entries,
            hubs,
            nameFromTemplate,
            open,
            openFolder,
            openPath,
            saveAs,
            shelf,
            ws,
          }}
        />
        <AboutDialog />
        {shot.element}
        {pictureDialog}
        <DocsWindow docs={docsWindow} shortcuts={() => setSettings("shortcuts")} />
        <Toasts toasts={toasts} onDismiss={dismiss} />
        <Disconnected live={!!session} unsaved={unsavedTexts} />
        {ws && (
          <OtherPlace
            own={ws}
            unsaved={unsavedTexts}
            asking={!!unsaved}
            onBack={goBack}
            onDiscard={() => {
              for (const path of allUnsaved.unsavedFiles()) allUnsaved.dropDraft(path);
              setLeaving({});
            }}
          />
        )}
      </div>
    </DocsScope>
  );
}

/** The rail's width and the panels as the window kept them (client/state/layout.ts). */
const keptLayout = () => ({
  wide: readStored("malachite.rail.wide", isBool),
  panels: readStored("malachite.panels", isPanels),
});

const isPanels = (v: unknown): v is { l: boolean; r: boolean } =>
  !!v &&
  typeof v === "object" &&
  typeof (v as { l?: unknown }).l === "boolean" &&
  typeof (v as { r?: unknown }).r === "boolean";
