// The notes page's middle: the tabs, the open file's path, the note in Blocks or its source (or another kind of file), and the note's foot.
import type { LiveSession } from "./liveSession.ts";
import type { Extension } from "@codemirror/state";
import { EditorView, type KeyBinding } from "@codemirror/view";
import {
  AppMark,
  CursorIndicator,
  type CursorRect,
  describe,
  type HeldKeys,
  Icon,
  Key,
  Notch,
  type MenuEntry,
  type useToasts,
} from "@paperboatlab/ui";
import {
  cursorIndicatorPropsOf,
  type DocStates,
  Editor,
  type EditorPalette,
  EditorTabs,
  markdown,
  paletteOf,
  type ThemeSpec,
  useCursorMode,
} from "@paperboatlab/ui/editor";
import { fileIconFor } from "@paperboatlab/ui/files";
import { folderOf } from "@paperboatlab/ui/hub";
import { baseName, shell } from "@paperboatlab/ui/workspace";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type JSX,
  type ReactNode,
  type RefObject,
  type SetStateAction,
} from "react";
import { diagramPath, linkPath } from "../shared/diagram.ts";
import { LANGS } from "../shared/langs.ts";
import { SLIDE_WIDTHS, type SlideProblem } from "../shared/slides.ts";
import { isWebAddress } from "../shared/wikilink.ts";
import { type Cell, type HubConf, type Item, type Links, type NoteData, type Props, type Run } from "./api.ts";
import type { Mode } from "./commands.ts";
import { DiagramFile } from "./Diagram.tsx";
import type { KeptDrawings } from "./keptDrawings.ts";
import { type BlockApi, BlockEditor, type Dropped, type EmbedTarget } from "./editor/BlockEditor.tsx";
import type { TocLook } from "./editor/toctreeBlock.ts";
import { typeHeld } from "./fileActions.ts";
import type { FileActions } from "./fileMenu.ts";
import type { RegistryApp } from "./files.tsx";
import { FileView } from "./FileView.tsx";
import { guest } from "./guest.ts";
import { HELP, toast } from "./help.ts";
import { type CodeLook, NoteCell, PropsEditor } from "./Note.tsx";
import { NOTE_SIZES } from "./noteSize.ts";
import { PointerMenu } from "./PointerMenu.tsx";
import { useDialogs, useTabs } from "./state/context.tsx";
import type { Draft } from "./useDraft.ts";
import { useNoteCheck } from "./slideCheck.ts";
import { themeOf } from "../shared/slidePage.ts";
import { Slides } from "./Slides.tsx";
import { Present } from "./Present.tsx";
import { SlideSettingsWindow } from "./SlideSettings.tsx";
import { exportSlides } from "./slidesExportRun.ts";
import { SlidesExport, type SlidesKind } from "./SlidesExport.tsx";
import { SlidesKey, WithProblems } from "./SlidesKey.tsx";
import { makesPdf } from "./notePdf.ts";
import { usePrinting } from "./usePrinting.ts";
import { type SlideStep, useSlideSettings } from "./useSlideSettings.ts";
import { count, statuses, valuesIn } from "./viewFiles.ts";

/** The fence languages a cell runs in, as the server reads them (its short names too). */
const CELL_LANGS = Object.keys(LANGS);
/** No slide stands on the page: none shows as slides. */
const NO_SLIDE = { n: 0, of: 0 };

export type NoteBayProps = {
  actions: FileActions;
  apps: RegistryApp[];
  blockRun: (c: Cell) => Promise<void>;
  blocksApi: RefObject<BlockApi | null>;
  closeTabs: (paths: string[]) => void;
  codePalette: EditorPalette;
  ctx: { x: number; y: number; at: number | null } | null;
  dirty: boolean;
  others: ReadonlySet<string>;
  docStates: DocStates;
  /** The key of a file's editor: the same while it is renamed or moved (steadyKeys.ts). */
  editorKey: (path: string) => number;
  /** The drawings not yet saved: their tabs are marked, and the open drawing file shows its own. */
  drawings: KeptDrawings;
  draft: RefObject<Draft | null>;
  dropBlocks: (files: File[]) => Promise<Dropped[]>;
  embedCreatable: (name: string) => boolean;
  embedCreate: (name: string) => Promise<string | null>;
  embedTargets: (e: { wiki: boolean; target: string; accept: string | null }) => Promise<EmbedTarget[]>;
  fail: (e: unknown, title?: string) => number;
  fileKeys: KeyBinding[];
  followLink: (t: string, _part: string, wiki?: boolean) => void;
  glance: (p: string) => void;
  hub: HubConf | null;
  installed: string[];
  items: Item[];
  keep: (p: string | null) => void;
  keepBackup: (p: string) => (text: string) => Promise<void>;
  linkLook: (t: string, wiki: boolean) => string | undefined;
  links: Links | null;
  toc: TocLook;
  session?: LiveSession;
  editing: string;
  liveProps: Props;
  liveView: RefObject<EditorView | null>;
  locked: string | undefined;
  look: CodeLook;
  made: RefObject<{ path: string; release: HeldKeys } | null>;
  mediaFor: (path: string | null, alt: string) => JSX.Element;
  mermaidToDrawing: (src: string) => Promise<string | null>;
  mode: Mode;
  newNote: (dir?: string, type?: string) => void;
  note: NoteData | null;
  noteExt: Extension[];
  noteKeys: KeyBinding[];
  noteMenu: (at?: number | null) => MenuEntry[];
  /** The shown file waits for the answer about another's change. */
  notSaved: boolean;
  /** The line over a file that is in the trash or deleted (the kit's GoneBanner). */
  gone: ReactNode;
  /** The bytes such a file had, one that is no text. */
  kept?: Blob;
  /** The note column's width (Settings › Malachite › Margin, client/App.tsx): 580px, 760px or 100%. */
  noteDocMax: string;
  noteHistory: { back: (() => void) | undefined; forward: (() => void) | undefined };
  noteSize: { size: number; bigger: () => void; smaller: () => void; usual: () => void };
  openApp: (app: string, p: string, copy: boolean) => Promise<number | void>;
  own: (p?: string | null) => boolean;
  plain: string | null;
  plainView: RefObject<EditorView | null>;
  prose: {
    wrap: boolean;
    fontSize: number;
    lineHeight: number;
    theme: string;
    font: "mono" | "system" | "serif";
    tabSize: number;
    autocomplete: boolean;
    brackets: boolean;
    lint: boolean;
    keymap: "standard" | "vim" | "helix";
    previewTabs: boolean;
    themes?: Record<string, ThemeSpec>;
  };
  renderEmbed: (
    e: {
      target: string;
      part?: string;
      alt: string;
      wiki: boolean;
      draft?: boolean;
      accept?: string | null;
      inline?: boolean;
      still?: boolean;
      set?: (a: { draft?: boolean; alt?: string }) => void;
      remove?: () => void;
    },
    run: (c: Cell) => void,
  ) => ReactNode;
  /** The hub's file an embed's target is; null: none. */
  embedPath: (target: string, wiki: boolean) => string | null;
  restored: number;
  ro: boolean;
  runs: Record<string, Run>;
  setCtx: Dispatch<SetStateAction<{ x: number; y: number; at: number | null } | null>>;
  setMode: Dispatch<SetStateAction<Mode>>;
  /** The slides show one at a time, on the whole screen. */
  presenting: boolean;
  setPresenting: (on: boolean) => void;
  /** The Export the slides window, open on a kind of file; null: shut. */
  exporting: SlidesKind | null;
  setExporting: (kind: SlidesKind | null) => void;
  /** The note as typed, written. */
  flush: RefObject<() => Promise<void>>;
  /** The hub has a file at this path. */
  hubHas: (path: string) => boolean;
  /** Told how many things are wrong on the note's slides. */
  onToLookAt: (n: number) => void;
  setProps: (next: Props) => void;
  show: ReturnType<typeof useToasts>["show"];
  /** The note shown has a separator, so it can show as slides. */
  slides: boolean;
  showVersions: (path: string) => void;
  /** Records a step of the shown note's slides. */
  slideStep: SlideStep;
  stopCell: (c: Cell) => void;
  strip: string[];
  t: string;
  tabItems: (p: string) => MenuEntry[];
  typed: (path: string, text: string) => void;
};

export function NoteBay(o: NoteBayProps) {
  const {
    actions,
    apps,
    blockRun,
    blocksApi,
    closeTabs,
    codePalette,
    ctx,
    dirty,
    others,
    docStates,
    editorKey,
    drawings,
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
    editing,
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
    notSaved,
    gone,
    kept,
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
    onToLookAt,
    setProps,
    show,
    slides,
    slideStep,
    stopCell,
    strip,
    t,
    tabItems,
    typed,
  } = o;
  const { current, preview, pinned, setPinned } = useTabs();
  // the note shown now: a property's text is also taken as its field goes, and must not reach another note
  const shownNote = useRef(note?.path);
  shownNote.current = note?.path;
  const [lines, setLines] = useState(0);
  const icon = fileIconFor(current ?? "", "file").icon;
  const typeLabel = note ? "Markdown" : t.toUpperCase();
  const words = note?.body.split(/\s+/).filter(Boolean).length ?? 0;
  const info = note ? `${count(words, "word")} · ${count(note.cells.length, "cell")}` : `${lines} LOC`;
  const counts = `${count(links?.backlinks.length ?? 0, "backlink")} · ${count(links?.links.length ?? 0, "link")}`;
  const status = session?.status();
  // on the computer that shares the hub what is typed is safe while the share is out of reach: only another's typing locks
  const sourceLock = session && (editing || (guest && (status?.away || !status?.joined)));
  const sourceModal = mode === "source" && !!note && prose.keymap !== "standard";
  const cursorMode = useCursorMode(sourceModal ? prose.keymap : "standard");
  // CodeMirror forbids coordsAtPos synchronously inside ViewPlugin.update (cursorModeBridge catches it and emits
  // anchor: null), so measure the caret on the next animation frame when modal mode is focused.
  const [sourceAnchor, setSourceAnchor] = useState<CursorRect | null>(null);
  const measureSourceCaret = useMemo(() => {
    let raf = 0;
    return (v: EditorView | null) => {
      if (raf) cancelAnimationFrame(raf);
      if (!v) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (!v.hasFocus) {
          setSourceAnchor(null);
          return;
        }
        try {
          const c = v.coordsAtPos(v.state.selection.main.head);
          const sr = v.scrollDOM.getBoundingClientRect();
          const off =
            !c ||
            (sr.width > 0 &&
              sr.height > 0 &&
              (c.bottom < sr.top || c.top > sr.bottom || c.right < sr.left || c.left > sr.right));
          setSourceAnchor(off ? null : { top: c.top, bottom: c.bottom, left: c.left, right: c.right });
        } catch {
          setSourceAnchor(null);
        }
      });
    };
  }, []);
  useEffect(() => {
    if (!sourceModal || !cursorMode.snapshot.focused) {
      setSourceAnchor(null);
      return;
    }
    if (!cursorMode.snapshot.anchor) measureSourceCaret(liveView.current);
  }, [sourceModal, cursorMode.snapshot, liveView, measureSourceCaret]);
  const sourceExt = useMemo(
    () => [
      ...noteExt,
      cursorMode.extension,
      ...(sourceModal
        ? [
            EditorView.updateListener.of((u) => {
              if (u.docChanged || u.selectionSet || u.focusChanged || u.geometryChanged || u.viewportChanged)
                measureSourceCaret(u.view);
            }),
          ]
        : []),
    ],
    [noteExt, cursorMode.extension, sourceModal, measureSourceCaret],
  );
  const sourceCursorSnapshot =
    cursorMode.snapshot.anchor || !sourceAnchor
      ? cursorMode.snapshot
      : { ...cursorMode.snapshot, anchor: sourceAnchor };
  const { unsaved, setAsk } = useDialogs();
  const printing = usePrinting();
  const inSlides = mode === "slides" && !!note;
  const [onSlide, setOnSlide] = useState(NO_SLIDE); // the slide in the middle of the page, and how many
  const goTo = useRef<number | undefined>(undefined); // the block a double click on a slide asked for
  // what is wrong with the slides, counted by the view that shows (in Edit source: as last counted); the one picked
  const [problems, setProblems] = useState<SlideProblem[]>([]);
  const [found, setFound] = useState<SlideProblem | null>(null);
  const [editorMade, setEditorMade] = useState(0);
  const report = useCallback(
    (next: SlideProblem[]) => setProblems((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next)),
    [],
  );
  const pathOf = useRef(embedPath);
  pathOf.current = embedPath;
  const there = useCallback(
    (target: string, wiki: boolean) => isWebAddress(target) || !!pathOf.current(target, wiki),
    [items, current],
  );
  useEffect(() => setProblems([]), [current]);
  useEffect(() => onToLookAt(problems.length), [problems.length]);
  useEffect(() => setFound(null), [current, mode]);
  // what holds for all of the slides (Slide settings…), and the slides' own theme: their background's
  const slideSettings = useSlideSettings(slides ? note?.path : undefined, fail, slideStep);
  const { background, ratio } = slideSettings.settings;
  const slideTheme = themeOf(background);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => setSettingsOpen(false), [current, mode]);
  // Present and Export end with the note they show and with the slides
  useEffect(() => {
    setPresenting(false);
    setExporting(null);
  }, [current]);
  useEffect(() => {
    if (mode === "slides") return;
    setPresenting(false);
    setExporting(null);
    // the next Present from the note starts at the first slide, not at one that was last seen
    setOnSlide(NO_SLIDE);
  }, [mode]);
  useNoteCheck(
    blocksApi,
    slides,
    editorMade,
    there,
    report,
    SLIDE_WIDTHS[ratio],
    slideSettings.settings.arranged ?? [],
    slideSettings.settings.text,
  );
  // the code on a slide in the slide's theme (kept: an editor colours again for a new one)
  const paper = useMemo(
    () => paletteOf(look.settings.theme, slideTheme, look.settings.themes),
    [look.settings.theme, look.settings.themes, slideTheme],
  );
  const linked = {
    targets: () => embedTargets({ wiki: true, target: "", accept: null }),
    creatable: embedCreatable,
    create: embedCreate,
    look: linkLook,
    follow: followLink,
  };
  /** How a snippet draws its cell under its code, its code's colours as `codeLook` says. */
  const cellsIn = (of: NoteData, codeLook: CodeLook) => ({
    langs: CELL_LANGS,
    names: installed,
    convert: mermaidToDrawing,
    render: (lang: string, code: string) => (
      <NoteCell lang={lang} code={code} note={of} runs={runs} look={codeLook} onStop={stopCell} onRun={blockRun} />
    ),
  });
  // the note as the slides show it, and a block of it as the note view draws it: for the page of slides, and for the
  // one in Slide settings
  const slideText = !note
    ? ""
    : (session?.text ?? (draft.current?.path === note.path ? draft.current.text : note.text));
  // blocks are moved and resized by hand but in a sealed note and in an example
  const stays = note?.sealed ? "This note is sealed: its slides stay as they are." : locked;
  const drawSlide = (markdown: string, label: string) => (
    <BlockEditor
      text={markdown}
      readOnly
      ariaLabel={label}
      onChange={() => {}}
      palette={paper}
      links={linked}
      toc={toc}
      embeds={{ render: (e) => renderEmbed({ ...e, set: undefined, remove: undefined, still: true }, blockRun) }}
      cells={cellsIn(note!, { ...look, appTheme: slideTheme })}
    />
  );
  return (
    <div className="bay">
      <section
        className="panel note"
        aria-label="Note"
        data-help={HELP.note}
        data-focus
        style={{ "--note-scale": noteSize.size, "--note-doc-max": noteDocMax } as React.CSSProperties}
      >
        <EditorTabs
          label="Open notes"
          current={current}
          onShow={glance}
          onClose={(p) => closeTabs([p])}
          menu={tabItems}
          onKeep={keep}
          onUnpin={(p) => setPinned((s) => new Set([...s].filter((x) => x !== p)))}
          tabs={strip.map((p) => ({
            id: p,
            label: baseName(p).replace(/\.md$/, ""),
            pinned: pinned.has(p),
            dirty: (p === current && dirty) || others.has(p) || drawings.held(p).length > 0,
            preview: p === preview,
          }))}
        />
        {current && (
          <div className="crumb">
            <span>
              {hub?.name} /{" "}
              {current
                .split("/")
                .slice(0, -1)
                .map((d) => `${d} / `)
                .join("")}
              <b>{baseName(current)}</b>
            </span>
            <span className="row-end">
              {(note || plain !== null) && (
                <span title={locked ?? status?.why}>
                  {ro
                    ? "read-only"
                    : mode === "source" && sourceLock
                      ? editing
                        ? "Read-only · " + editing + " editing"
                        : "read-only"
                      : status && !note?.sealed
                        ? status.away
                          ? "not sent"
                          : status.head === "saving"
                            ? "saving…"
                            : status.head
                        : // a question about other windows' files says nothing of this one's
                          (unsaved && !unsaved.others) || notSaved
                          ? "not saved"
                          : dirty
                            ? "saving…"
                            : note?.sealed
                              ? "sealed"
                              : "saved"}
                </span>
              )}
              {note && !gone && (
                <SlidesKey
                  shown={mode === "slides"}
                  there={slides}
                  problems={slides ? problems : []}
                  onToggle={() => setMode(mode === "slides" ? "blocks" : "slides")}
                  onGo={(p) => {
                    if (mode === "slides") return setFound({ ...p });
                    if (mode === "blocks") return blocksApi.current?.goTo(p.at);
                    goTo.current = p.at;
                    setMode("blocks");
                  }}
                />
              )}
              {note && !note.sealed && !ro && !gone && (
                <Key
                  size="sm"
                  icon="lock"
                  onClick={() => actions.seal(note.path)}
                  title="Seal: freeze the body and record its hash"
                >
                  Seal…
                </Key>
              )}
            </span>
          </div>
        )}
        {note?.sealed && note.intact === false && (
          <div className="nudge" role="status">
            <Icon name="warning" />
            <span>
              <b>This note changed after it was sealed.</b>
              {note.versions && (
                <>
                  {" "}
                  See what changed in{" "}
                  <button type="button" className="wl" onClick={() => showVersions(note.path)}>
                    Versions
                  </button>
                  .
                </>
              )}
            </span>
          </div>
        )}
        {gone}
        <div className="body">
          {!current && (
            <div className="empty">
              <AppMark app="malachite" size={72} idle label="" />
              {ro ? (
                <p>Open a note from the example.</p>
              ) : (
                <>
                  <p>Open a note from the hub, or make one.</p>
                  <Key kind="primary" icon="new-file" onClick={() => newNote("")}>
                    New note
                  </Key>
                </>
              )}
            </div>
          )}
          {note && mode === "blocks" && (
            <div
              className="edit blocks"
              onContextMenu={(e) => {
                // the note's own words (not a card, a cell or a picture in it): the Note menu, the caret where it was opened
                const t = e.target as HTMLElement;
                // (a sealed note or an example: the menu all the same, its inserts greyed with why, as 0.1.7's)
                const fixedNote = note.sealed || ro;
                if (!t.closest(".pm-doc") || (!fixedNote && t.closest('[contenteditable="false"]'))) return;
                e.preventDefault();
                if (!fixedNote) blocksApi.current?.caretAt(e.clientX, e.clientY);
                setCtx({ x: e.clientX, y: e.clientY, at: null });
              }}
            >
              {ctx && <PointerMenu at={ctx} label="Note" entries={noteMenu(null)} onClose={() => setCtx(null)} />}
              <div className="livecol">
                <PropsEditor
                  key={note.path}
                  props={liveProps}
                  sealed={note.sealed || ro}
                  onChange={(next) => shownNote.current === note.path && setProps(next)}
                  choices={(k) => {
                    const used = valuesIn(
                      items.filter((i) => i.type === "md"),
                      k,
                    );
                    return k === "status" ? statuses(used) : used;
                  }}
                  ask={(title, value, ok, run) =>
                    setAsk({
                      help: HELP["property-value"],
                      title,
                      label: "Value",
                      value,
                      ok,
                      run: (v) => v.trim() && run(v.trim()),
                    })
                  }
                />
                <BlockEditor
                  key={`${editorKey(note.path)}:${note.sealed}:${restored}`}
                  session={session}
                  path={note.path}
                  states={docStates}
                  onReady={(a) => {
                    blocksApi.current = a;
                    setEditorMade((n) => n + 1);
                    if (goTo.current !== undefined) a.goTo(goTo.current);
                    goTo.current = undefined;
                    if (made.current?.path === note.path) {
                      const { release } = made.current;
                      made.current = null;
                      // a dialog opened meanwhile keeps the keys
                      if (release.taken) return;
                      a.start();
                      release();
                    }
                  }}
                  say={(id, values) => show(toast(id, values))}
                  palette={codePalette}
                  text={draft.current?.path === note.path ? draft.current.text : note.text}
                  readOnly={note.sealed || ro}
                  ariaLabel={`${note.title}, the note`}
                  onChange={(text) => typed(note.path, text)}
                  links={linked}
                  toc={toc}
                  embeds={{
                    render: (e) => renderEmbed(e, blockRun),
                    targets: embedTargets,
                    creatable: embedCreatable,
                    create: embedCreate,
                    upload: dropBlocks,
                    newDiagram: () => {
                      const p = diagramPath(note.path, (x) => items.some((i) => i.path === x)),
                        dir = folderOf(note.path);
                      return linkPath(dir ? p.slice(dir.length + 1) : p);
                    },
                  }}
                  cells={cellsIn(note, look)}
                />
              </div>
            </div>
          )}
          {inSlides && (
            <Slides
              key={note.path}
              text={slideText}
              settings={slideSettings.settings}
              draw={drawSlide}
              onOpen={(at) => {
                goTo.current = at;
                setMode("blocks");
              }}
              onShown={(n, of) => setOnSlide((was) => (was.n === n && was.of === of ? was : { n, of }))}
              there={there}
              onChecked={report}
              go={found}
              onArrange={stays ? undefined : slideSettings.arrange}
              onArrangeByItself={slideSettings.byItself}
              fixed={stays}
            />
          )}
          {note &&
            mode === "source" &&
            (() => {
              const text = session?.text ?? (draft.current?.path === note.path ? draft.current.text : note.text);
              const editor = (
                <Editor
                  key={`${editorKey(note.path)}:${note.sealed}:${mode}:${restored}`}
                  path={`${note.path}#source`}
                  states={docStates}
                  value={text}
                  language={markdown}
                  settings={prose}
                  appTheme={look.appTheme}
                  readOnly={note.sealed || ro || !!sourceLock}
                  ariaLabel={`${note.title}, Markdown`}
                  keys={noteKeys}
                  onChange={(text) => {
                    if (session) {
                      if (sourceLock || session.text === text) return;
                      session.source(text);
                      if (!session.pending && !session.status().off) return;
                    }
                    typed(note.path, text);
                  }}
                  extra={sourceExt}
                  onView={(v) => {
                    liveView.current = v;
                  }}
                />
              );
              return (
                <div
                  className={`edit ${mode}`}
                  onContextMenu={(e) => {
                    if ((e.target as HTMLElement).closest(".cm-editor")) {
                      e.preventDefault();
                      setCtx({
                        x: e.clientX,
                        y: e.clientY,
                        at: liveView.current?.posAtCoords({ x: e.clientX, y: e.clientY }) ?? null,
                      });
                    }
                  }}
                >
                  {editor}
                  {printing && <pre className="on-paper">{text}</pre>}
                  {sourceModal && <CursorIndicator {...cursorIndicatorPropsOf(sourceCursorSnapshot)} />}
                  {ctx && <PointerMenu at={ctx} label="Note" entries={noteMenu(ctx.at)} onClose={() => setCtx(null)} />}
                </div>
              );
            })()}
          {current && t === "svg" && (
            <DiagramFile
              key={editorKey(current)}
              states={docStates}
              drawings={drawings}
              path={current}
              text={plain}
              readOnly={ro || own(current)}
              backup={keepBackup(current)}
              save={(d, base) =>
                drawings.save(current, d, base).then(
                  (end) => {
                    if (end && !end.theirs) show(toast("malachite.msg.drawing-saved", { path: end.at }));
                    return !!end;
                  },
                  (e) => {
                    fail(e);
                    return false;
                  },
                )
              }
              plain={
                <FileView
                  path={current}
                  text={null}
                  look={look}
                  keys={fileKeys}
                  onChange={() => {}}
                  media={mediaFor}
                  apps={apps}
                  onApp={() => {}}
                />
              }
            />
          )}
          {current && t !== "md" && t !== "svg" && (
            <FileView
              states={docStates}
              editorKey={editorKey(current)}
              onLines={setLines}
              onView={(v) => {
                plainView.current = v;
                if (!v || made.current?.path !== current) return;
                const { release } = made.current;
                made.current = null;
                if (!release.taken) typeHeld(v, release, prose.keymap === "standard");
              }}
              path={current}
              text={plain !== null && draft.current?.path === current ? draft.current.text : plain}
              look={look}
              readOnly={ro || own(current)}
              keys={fileKeys}
              onChange={(text) => typed(current, text)}
              media={mediaFor}
              kept={kept}
              apps={apps}
              onApp={(app, copy) => openApp(app, current, copy)}
              example={ro}
              version={items.find((i) => i.path === current)?.mtime}
              changed={(p) => items.find((i) => i.path === p)?.mtime}
            />
          )}
        </div>
        {current && (note?.path === current || (plain !== null && t !== "svg")) && (
          <Notch
            edge="bottom"
            drops={inSlides ? ["words"] : ["links"]}
            label="Note controls"
            shortcut={null}
            peek={
              inSlides
                ? { icon: "a-board", text: String(onSlide.n), unit: `of ${onSlide.of}` }
                : { icon, text: String(note ? words : lines), unit: note ? (words === 1 ? "word" : "words") : "LOC" }
            }
          >
            <div className="efoot">
              <Key
                size="sm"
                kind="quiet"
                className="note-back"
                round
                icon="arrow-right"
                label="Back"
                title="Back"
                disabled={!noteHistory.back}
                onClick={noteHistory.back}
              />
              {inSlides ? (
                <>
                  <Key size="sm" kind="quiet" disabled={!onSlide.of} onClick={() => setPresenting(true)}>
                    Present
                  </Key>
                  <WithProblems
                    problems={problems}
                    heading="Before it can be exported"
                    onGo={(p) => setFound({ ...p })}
                  >
                    <Key
                      size="sm"
                      kind="quiet"
                      aria-disabled={!onSlide.of || problems.length > 0}
                      onClick={() => onSlide.of && !problems.length && setExporting("pdf")}
                    >
                      Export…
                    </Key>
                  </WithProblems>
                  <Key
                    size="sm"
                    kind="quiet"
                    aria-label="Slide settings…"
                    title="Slide settings…"
                    onClick={() => setSettingsOpen(true)}
                  >
                    <span className="slide-key-icon">
                      <Icon name="settings-gear" />
                    </span>
                    <span className="slide-key-words">Slide settings…</span>
                  </Key>
                  {onSlide.of > 0 && (
                    <span className="slide-count">
                      {onSlide.n} of {onSlide.of}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span
                    className="note-info"
                    data-notch-fit
                    title={note ? `Markdown · ${info} · ${counts}` : `${typeLabel} · ${count(lines, "line")} of code`}
                  >
                    <Icon name={icon} label={typeLabel} /> {info}
                    {note && <span className="note-links"> · {counts}</span>}
                  </span>
                  {note && mode === "source" && (
                    <Key
                      size="sm"
                      kind="quiet"
                      onClick={() => setMode("blocks")}
                      title={`Back to the note (${describe("Ctrl K")} › Back to the note)`}
                    >
                      Back to the note
                    </Key>
                  )}

                  {note && (
                    <span className="note-size" role="group" aria-label="Note text size">
                      <Key
                        size="sm"
                        kind="quiet"
                        onClick={noteSize.smaller}
                        disabled={noteSize.size === NOTE_SIZES[0]}
                        title={`Smaller note text (${describe("Ctrl -")})`}
                        aria-label="Smaller note text"
                      >
                        −
                      </Key>
                      <button
                        type="button"
                        className="note-size-now"
                        onClick={noteSize.usual}
                        title={`Note text at its usual size (${describe("Ctrl 0")})`}
                      >
                        {Math.round(noteSize.size * 100)} %
                      </button>
                      <Key
                        size="sm"
                        kind="quiet"
                        onClick={noteSize.bigger}
                        disabled={noteSize.size === NOTE_SIZES.at(-1)}
                        title={`Bigger note text (${describe("Ctrl =")})`}
                        aria-label="Bigger note text"
                      >
                        +
                      </Key>
                    </span>
                  )}
                </>
              )}
              <Key
                size="sm"
                kind="quiet"
                round
                icon="arrow-right"
                label="Forward"
                title="Forward"
                disabled={!noteHistory.forward}
                onClick={noteHistory.forward}
              />
            </div>
          </Notch>
        )}
        {inSlides && presenting && (
          <Present
            text={slideText}
            settings={slideSettings.settings}
            draw={drawSlide}
            from={onSlide.n}
            onClose={(n) => {
              setPresenting(false);
              // the slides stand where the talk ended
              document.querySelector(`.slides > .slide[data-slide="${n}"]`)?.scrollIntoView({ block: "nearest" });
            }}
          />
        )}
        {inSlides && exporting && note && (
          <SlidesExport
            kind={exporting}
            note={baseName(note.path).replace(/\.md$/i, "")}
            folder={folderOf(note.path)}
            slides={onSlide.of}
            downloads={!!guest || (!!locked && !shell())}
            saves={!guest && !!locked && !!shell()}
            prints={!makesPdf()}
            taken={hubHas}
            problems={problems}
            onClose={() => setExporting(null)}
            onExport={(kind, name, path) => {
              setExporting(null);
              // its own press: a PDF is asked of the window before anything is waited for
              exportSlides({
                note: note.path,
                kind,
                name,
                path,
                sh: !guest && locked ? shell() : undefined,
                replace: !!path && hubHas(path),
                flush: () => flush.current(),
                palette: paper,
              }).then(
                (at) =>
                  at &&
                  show(
                    toast(kind === "pdf" ? "malachite.msg.slides-pdf-saved" : "malachite.msg.slides-html-saved", {
                      note: baseName(note.path),
                      path: at,
                    }),
                  ),
                (e) => fail(e, "Couldn't export the slides"),
              );
            }}
          />
        )}
        {inSlides && settingsOpen && (
          <SlideSettingsWindow
            text={slideText}
            at={onSlide.n}
            draw={drawSlide}
            settings={slideSettings.settings}
            locked={note.sealed ? "This note is sealed: its slides keep these settings." : locked}
            onChange={slideSettings.set}
            onDone={slideSettings.done}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </section>
    </div>
  );
}
