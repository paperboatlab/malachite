// How an embed in a note is drawn: a picture, a video or a sound; another kind of file (a flow, a note or its section,
// a CSV, a results file, a Modelica class, a 3D file); a cell's run card; a diagram, or the drawing surface for a new one; a card that creates a
// file not written yet. What it needs from the page comes in `EmbedEnv`.
import type { ReactNode } from "react";
import { folderOf } from "@paperboatlab/ui/hub";
import type { Toast } from "@paperboatlab/ui";
import type { DocStates } from "@paperboatlab/ui/editor";
import { isPbr } from "@paperboatlab/ui/workspace";
import { api, type Cell, type Item, type NoteData, type Run } from "./api.ts";
import { createPath, decoded, startable } from "./create.ts";
import { DiagramEmbed, DiagramSurface } from "./Diagram.tsx";
import { CsvEmbed, MeshEmbed, ModelicaEmbed, NoteEmbed } from "./EmbedCards.tsx";
import { extOf, isMesh, mediaOf, type RegistryApp } from "./files.tsx";
import { FlowCard } from "./FlowCard.tsx";
import { toast } from "./help.ts";
import { MediaEmbed, WebPicture } from "./Media.tsx";
import { ResultsEmbed } from "./ResultsEmbed.tsx";
import { RunCard, type CardActs, type CodeLook } from "./Note.tsx";
import { count } from "./viewFiles.ts";
import { isDiagram } from "../shared/diagram.ts";
import { twinOf } from "../shared/reader/pairs.ts";
import { isWebAddress, webWords } from "../shared/wikilink.ts";
import { isWebPicture, type Resolve } from "../shared/reader/embeds.ts";
import type { KeptDrawings } from "./keptDrawings.ts";
import type { SteadyKeys } from "./steadyKeys.ts";

const NOTHING = { shapes: [], arrows: [] };

/** a/b/../c → a/c */
const normalise = (p: string) =>
  p
    .split("/")
    .reduce<string[]>((o, s) => (s === ".." ? o.slice(0, -1) : s && s !== "." ? [...o, s] : o), [])
    .join("/");

export type EmbedEnv = {
  note: NoteData | null;
  current: string | null;
  items: Item[];
  /** An example: nothing in it changes. */
  ro: boolean;
  /** The note can't change (sealed, or an example). */
  fixed: boolean;
  locked: string | undefined;
  runs: Record<string, Run>;
  look: CodeLook;
  card: Pick<CardActs, "open" | "clear">;
  stopCell: (c: Cell) => void;
  resolve: Resolve;
  /** The apps installed beside this one. */
  apps: readonly RegistryApp[];
  appFor: (p: string) => RegistryApp | undefined;
  openApp: (app: string, p: string, copy: boolean) => unknown;
  open: (p: string) => void;
  onLink: (target: string, missing: boolean, embed?: boolean) => unknown;
  keepBackup: (p: string) => (text: string) => Promise<void>;
  show: (t: Omit<Toast, "id"> & { id?: number }) => number;
  fail: (e: unknown) => void;
  /** The window's keys for files, and its picture editor (Media.tsx `usePictureEditor`). */
  keys: SteadyKeys;
  /** The drawings not yet saved, and the window's kept histories. */
  drawings: KeptDrawings;
  states?: DocStates;
  editPicture: (path: string, src: string) => void;
};

/** The page's embed drawing, given what it needs. */
export function embedViews(env: EmbedEnv) {
  const {
    note,
    current,
    items,
    ro,
    fixed,
    locked,
    runs,
    look,
    card,
    stopCell,
    resolve,
    apps,
    appFor,
    openApp,
    open,
    onLink,
    keepBackup,
    show,
    fail,
    keys,
    drawings,
    states,
    editPicture,
  } = env;
  const mtimeOf = (p: string) => items.find((i) => i.path === p)?.mtime;
  /** A picture, a video or a sound, wherever a note embeds one and in the file view; `pair`: a picture with its
   *  light or dark twin is drawn as the pair (a note's embed; the file view shows the file); `inline`: inside a
   *  sentence, no caption. */
  const mediaFor = (path: string | null, alt: string, pair = false, inline = false) => {
    const twin = pair && path ? twinOf(path) : null,
      t = twin ? items.find((i) => i.path === twin) : undefined;
    return (
      <MediaEmbed
        path={path}
        alt={alt}
        version={path ? items.find((i) => i.path === path)?.mtime : undefined}
        twin={t && { path: t.path, version: t.mtime }}
        onEdit={ro ? undefined : editPicture}
        inline={inline}
      />
    );
  };
  /** A file of another kind a note embeds, drawn read-only: a flow (FlowCard), a note or its section, a CSV, a
   *  results file (ResultsEmbed), a Modelica class, a 3D file (EmbedCards); its app's Open when it is installed (Copy in an example), else it opens here. */
  const embedFor = (p: string, part?: string) => {
    const app = appFor(p),
      item = items.find((i) => i.path === p);
    const acts = {
      app,
      onApp: (copy: boolean) => {
        if (app) void openApp(app.name, p, copy);
      },
      open: (x: string) => open(x),
    };
    const t = extOf(p),
      common = { path: p, version: item?.mtime, size: item?.size, example: ro, acts };
    return t === "psf" || t === "pst" || t === "pss" ? (
      <FlowCard path={p} part={part} version={item?.mtime} size={item?.size} example={ro} acts={acts} />
    ) : t === "md" ? (
      <NoteEmbed {...common} part={part} resolve={resolve} />
    ) : t === "csv" ? (
      <CsvEmbed {...common} />
    ) : isPbr(p) ? (
      <ResultsEmbed
        path={p}
        part={part}
        version={item?.mtime}
        changed={mtimeOf}
        apps={apps}
        example={ro}
        open={open}
        openApp={openApp}
      />
    ) : isMesh(p) ? (
      <MeshEmbed {...common} />
    ) : (
      <ModelicaEmbed {...common} />
    );
  };
  /** An embed as the note names it: a wikilink's target resolved, a Markdown path from the note's folder. */
  const embedPath = (target: string, wiki: boolean) =>
    wiki
      ? resolve(target, current ?? "")
      : /^[a-z][\w+.-]*:/i.test(target)
        ? null
        : resolve(normalise(current ? `${folderOf(current)}/${decoded(target)}` : decoded(target)), current ?? "");
  /** An embed in a note, as Blocks draws it: a cell's run card, a flow card, a note's section, a diagram
   *  (Edit opens its surface), media; a file not written yet, a card that creates it; a draft (Blocks' new diagram),
   *  the drawing surface until Done writes it. */
  const renderEmbed = (
    e: {
      target: string;
      part?: string;
      alt: string;
      wiki: boolean;
      draft?: boolean;
      accept?: string | null;
      inline?: boolean;
      /** Only shown (a slide): nothing here changes the note or a file of the hub. */
      still?: boolean;
      set?: (a: { draft?: boolean; alt?: string }) => void;
      remove?: () => void;
    },
    run: (c: Cell) => void,
  ): ReactNode => {
    if (!note) return null;
    // in Blocks, a picture's caption (its alt text) is a field right under it
    const field = !!e.set && !e.wiki && !e.inline && !fixed;
    const captioned = (media: ReactNode) => (
      <div className="pm-media">
        {media}
        <input
          className="pm-caption"
          placeholder="Write a caption…"
          aria-label="Caption"
          value={e.alt}
          onChange={(ev) => e.set!({ alt: ev.target.value })}
        />
      </div>
    );
    // from the web: `![alt](…)` is a picture; `![[…]]` one where its address names a picture, else a link
    if (isWebAddress(e.target) && (!e.wiki || isWebPicture(e.target))) {
      const caption = field || e.inline ? undefined : e.alt;
      const picture = <WebPicture address={e.target.trim()} alt={e.alt} caption={caption} />;
      return field ? captioned(picture) : picture;
    }
    if (isWebAddress(e.target))
      return (
        <a className="wl" href={e.target} target="_blank" rel="noreferrer" title={e.target}>
          {webWords(e.target, e.alt)}
        </a>
      );
    if (e.draft && !e.target)
      return (
        <div className="embed-card pick">
          <b>
            {e.accept
              ? `Add ${e.accept === "image" ? "an image" : e.accept === "audio" ? "a sound" : "a video"}`
              : "Embed a note or a file"}
          </b>
          <small>pick one below{e.accept ? ", or drop a file here" : ""} · a click on an embed picks another</small>
        </div>
      );
    if (e.draft && current) {
      const dir = folderOf(current),
        p = normalise(dir ? `${dir}/${decoded(e.target)}` : decoded(e.target));
      // written since, by Save in the window's question: it is a drawing like any other now
      if (drawings.of(p) || !items.some((i) => i.path === p))
        return (
          <DiagramSurface
            diagram={drawings.of(p)?.d ?? NOTHING}
            saved={NOTHING}
            onUnsaved={(d) => drawings.put(p, d && { d, in: note.path })}
            states={states}
            path={p}
            done="Done"
            onCancel={() => {
              drawings.drop(p);
              states?.drop(p);
              e.remove?.();
              show(toast("malachite.msg.nothing-drawn"));
            }}
            onDone={(d) => {
              if (!d.shapes.length) {
                drawings.drop(p);
                e.remove?.();
                show(toast("malachite.msg.nothing-drawn"));
                return;
              }
              void drawings.save(p, d, undefined).then((end) => {
                if (!end) return;
                e.set?.({ draft: false });
                if (end.theirs) return;
                show(
                  toast("malachite.msg.diagram-saved", {
                    path: end.at,
                    shapes: count(d.shapes.length, "shape"),
                    arrows: count(d.arrows.length, "arrow"),
                  }),
                );
              }, fail);
            }}
          />
        );
    }
    const p = embedPath(e.target, e.wiki),
      c = p ? note.cells.find((x) => x.file === p) : undefined,
      to = p ? "" : createPath(e.target, e.wiki, note.path);
    const create =
      to && startable(to) && !ro && !e.still ? (
        <button type="button" className="embed-card miss" title={`Create ${to}`} onClick={() => onLink(to, true, true)}>
          <b>{e.target}</b>
          <small>not written yet · click to create {to}</small>
        </button>
      ) : null;
    // one component for a drawing's embed while its file is there and while it isn't: an open editor stays in it
    if (!c && isDiagram(p ?? e.target))
      return (
        <DiagramEmbed
          path={p}
          file={p ?? to}
          note={note.path}
          missing={create ?? mediaFor(null, e.alt || e.target, true, e.inline)}
          keys={keys}
          drawings={drawings}
          states={states}
          alt={e.alt}
          src={p ? api.raw(p, items.find((i) => i.path === p)?.mtime) : ""}
          readOnly={fixed || !!e.still}
          why={locked}
          load={(at) => api.text(at)}
          backup={(at, text) => keepBackup(at)(text)}
          save={(d, at, base) =>
            drawings.save(at, d, base).then(
              (end) => {
                if (end && !end.theirs) show(toast("malachite.msg.drawing-saved", { path: end.at }));
                return !!end;
              },
              (err) => {
                fail(err);
                return false;
              },
            )
          }
        />
      );
    if (create) return create;
    return c ? (
      <RunCard
        cell={c}
        runs={runs}
        saved={note.outputs}
        sealed={note.sealed}
        look={look}
        acts={{ ...card, run, stop: stopCell }}
        results={(f) => embedFor(f, "")}
      />
    ) : p && (/\.(ps[fst]|md|csv|pbr|mo)$/i.test(p) || isMesh(p)) ? (
      embedFor(p, e.part)
    ) : field && p && mediaOf(p) ? (
      captioned(mediaFor(p, "", true))
    ) : (
      mediaFor(p, e.alt || (p ? "" : e.target), true, e.inline)
    );
  };
  return { mediaFor, embedFor, embedPath, renderEmbed };
}
