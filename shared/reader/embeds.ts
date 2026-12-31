// Every embed's static form: what `![[file]]` shows in a page made without the browser's cards (Malachite reader, the
// site export), from what the hub gives (`ReaderHub`). A cell is its code and its saved output, with no Run; a picture,
// a video or a sound is the file; a flow is the kit's FlowPreview as SVG; a CSV its plot as SVG under its lines' names
// (else its first rows); a results file its plot, read before (resultsStill.ts); a Modelica file what it declares; a 3D
// file its place, which the page's script draws in; a note or its section its text; a quick diagram its .diagram.svg.
// Nothing here trusts the file: every name and text is escaped, and a runtime's HTML output shows as its text
// (ARCHITECTURE.md rule 10). The page's own cards (EmbedCards.tsx, FlowCard.tsx, Note.tsx) draw the same with their keys.
import { formatBytes, ICONS, type IconName } from "@paperboatlab/ui";
import { fileIconFor, MESH_EXTS, mediaOf } from "@paperboatlab/ui/files";
import { PbrError } from "@paperboatlab/ui/pbr";
import { besideMesh } from "@paperboatlab/ui/stage/beside";
import { isWebAddress, titleWords, unescaped } from "../wikilink.ts";
import { expandKey } from "@paperboatlab/ui/reader";
import { flowPreviewSvg } from "@paperboatlab/ui/flowpreview";
import { graphProblem, parseFlow, parsePss, type FlowFile, type FlowFileGraph } from "@paperboatlab/ui/flowfile";
import { baseName } from "@paperboatlab/ui/workspace";
import { endState, madeBy, type ResultsFacts, type ResultsState, sourceState } from "@paperboatlab/ui/results";
import { cardState, FIGURE, runResults } from "../cells.ts";
import { split } from "../frontmatter.ts";
import type { Cell, Output, Run, StationInfo } from "../types.ts";
import { headings, modelica, section } from "./content.ts";
import { csvRows, plotOf } from "./csv.ts";
import { findPart, trail, type SubsystemFile } from "./flow.ts";
import { pairOf } from "./pairs.ts";
import type { Guides } from "./guides.ts";
import { highlight, highlightLang } from "./highlight.ts";
import { csvPlotHtml } from "./plotSvg.ts";
import { csvBox, RESULTS_BOX } from "../plotBox.ts";
import { ranTime } from "./ranTime.ts";

/** `[[x]]` to a hub path, from the note `from`; null when there is none. */
export type Resolve = (link: string, from?: string) => string | null;

/** What the still form of a file shows (resultsStill.ts): `svg`, its plot as the page takes it (two drawings, with its
 *  title and names as text: plotNarrow.ts), or why there is none (`why`), or, when it has no view of the name asked
 *  for, the names of those it has (`views`). */
export type StillResults = {
  facts?: ResultsFacts;
  /** The run never came to its end, as the file itself says. */
  stopped?: boolean;
  /** `stale` or `missing`: the file it was made of, now. */
  source?: string;
  svg?: string;
  /** Its title, over the picture and over the live plot. */
  title?: string;
  why?: string;
  views?: string[];
  /** For a page whose plots are live (`ReaderHub.live`): the drawn file cut down to what a plot reads, or, when that is
   *  too much to read, its size in bytes. */
  data?: Uint8Array | number;
};

/** What a page knows of the hub beside the note it draws. Only `resolve` is needed: an embed whose file it can't
 *  read is named, not drawn. */
export type ReaderHub = {
  resolve: Resolve;
  /** A file: its size, and its text when it is text of 1 MB or less; undefined when the hub has no such file. */
  file?: (path: string) => { size: number; text?: string } | undefined;
  /** What a station package (.pst) holds (server/station.ts). */
  station?: (path: string) => StationInfo | undefined;
  /** The note's cells and run cards (server/note.ts) and their saved outputs (`.paperboat/out/`), by hash. */
  cells?: readonly Cell[];
  outputs?: Readonly<Record<string, Run>>;
  /** Where a file's bytes are, for a picture, a video or a sound: the server's /api/raw unless given. */
  src?: (path: string) => string;
  /** A file's bytes, or null, for a page that takes its files along (an export): the files a mesh names beside itself
   *  are found in them and go along too. */
  bytes?: (path: string) => Uint8Array | null;
  /** The size a picture is drawn at (never wider than the column), written on its `<img>` so that the page holds its
   *  place before the picture has come: its size in pixels, or less for a screenshot taken at a higher density
   *  (reader.toml's `shots_scale`). Undefined when none is read from the file; 0 by 0 for a drawing with only a
   *  viewBox, and its `<img>` says so instead (class `unsized`: app.css gives it the column). */
  size?: (path: string) => { width: number; height: number } | undefined;
  /** Where a link to a hub file goes (the export's page); none unless given: the page opens `data-wl` itself. */
  href?: (path: string) => string | undefined;
  /** A note's title (its front matter title, else its first heading): the words of a `toctree` block's list; none given
   *  (the editor's embedded notes), the block stays the code it is in Markdown. */
  title?: (path: string) => string | undefined;
  /** A block on a slide: how wide its card is there, in its own px. A still plot and a flow are then drawn that wide,
   *  as the window draws them on a slide. */
  card?: number;
  /** A results file (.pbr) as its still form shows it, at the view `part` names (resultsStill.ts); none given, it is
   *  named. */
  results?: (path: string, part: string) => StillResults | undefined;
  /** A page whose plots are live (a note exported as HTML): takes along `data`, what the plot of `path` is drawn from
   *  (its size in bytes when too much to read), or says why the plot stays a still picture. */
  live?: (path: string, data: Uint8Array | number) => string | undefined;
  /** As `live`, for a JulixPlot figure a cell drew: what the page calls its file, or why it stays a picture. */
  figure?: (file: string) => { name?: string; why?: string };
  /** Whether the reader leaves this hub path out (reader.toml's `hidden`): no link to it, no line of a toctree list. */
  hidden?: (path: string) => boolean;
  /** The app that opens a file of another kind (`Simplicial`), installed or not. */
  owner?: (path: string) => string | undefined;
  /** Where a link into another guide (`pb:`) goes in this build (guides.ts): the address given, else `next/` of an
   *  unreleased build; none otherwise (the link is its text). */
  guides?: Guides;
  /** The guide this hub is (`paperboat` for the platform's): a `pb:` link into it is a link to its page here. */
  own?: string;
  /** The hub is the platform guide (reader.toml `platform = true`): its `reference messages` blocks draw the kit's
   *  messages too, as the page every app's `kit.msg.*` help id lands on. */
  platform?: boolean;
  /** Told of each link or embed in the note `from` that names no file of the hub (`kind` "link" or "embed"), of
   *  each embed whose card says its file has no such heading, flow part or results view ("part"), of each link into
   *  another guide (`pb:`, "guide"), and of each `reference` block whose file can't be drawn (no kind, no file,
   *  another schema: "reference"); `why` says what is wrong, of the last two kinds and "part": the site export's
   *  `--check`. */
  miss?: (m: {
    from: string;
    target: string;
    kind: "link" | "embed" | "part" | "guide" | "reference";
    why?: string;
  }) => void;
  /** Told of each help id a `reference messages` block gives a section (its heading's id): the export's help.json. */
  help?: (id: string) => void;
};

/** Told why, by a card that says its file has no part of the name the embed gives. */
type Lacks = (why: string) => void;

/** What an embed reads: as the page's cards, a bigger file is named, never read into the note. */
export const EMBED_MAX = 1 << 20;

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const rawSrc = (p: string) => `/api/raw?path=${encodeURIComponent(p)}`;

/** A registered icon as markup (the kit's <Icon>, for HTML made outside React). */
export const icon = (name: IconName, cls = "") => {
  const [box, body, line] = ICONS[name] as readonly [string, string, true?];
  return `<svg class="pb-icon${line ? " line" : ""}${cls ? ` ${cls}` : ""}" viewBox="${box}" width="16" height="16" aria-hidden="true">${body}</svg>`;
};

/** Where a link to a note leads, in the words the note wrote, said on hover (client/reader/linkTips.ts); `titled`: the
 *  link's own words are the note's title instead (the heading ids keep the written ones: book.ts). */
export type LinkTip = { words: string; titled?: boolean };
const tipAttrs = (t: LinkTip | undefined) => (t ? ` data-tip="${esc(t.words)}"${t.titled ? " data-titled" : ""}` : "");

/** A link to a hub file: `data-wl` for the page, `href` where the hub gives one, at `heading` when one is given (the
 *  file stays in `data-wl`, which the editor opens as a path). */
export const fileLink = (hub: ReaderHub, p: string, text: string, cls = "wl", heading?: string, tip?: LinkTip) => {
  const h = hub.href?.(heading ? `${p}#${heading}` : p);
  // a file the hub hides is no page and no link: its words alone, without its path (an embed's head keeps its place)
  if (hub.hidden?.(p.split("#")[0])) return cls === "rpath" ? `<span class="rpath">${text}</span>` : text;
  return `<a class="${cls}" data-wl="${esc(p)}"${h ? ` href="${esc(h)}"` : ""}${tipAttrs(tip)}>${text}</a>`;
};

/** A link to a web address (`words` already HTML), opened outside the hub. */
export const webLink = (address: string, words: string) =>
  `<a href="${esc(address)}" target="_blank" rel="noreferrer">${words}</a>`;

/** A web address that names a picture (its path ends as a picture's name does): what `![[…]]` draws from the web. */
export const isWebPicture = (address: string) => {
  if (!isWebAddress(address)) return false;
  try {
    return mediaOf(new URL(address.trim()).pathname) === "image";
  } catch {
    return false;
  }
};
/** What a web picture's card says when it can't be loaded (offline, not there, or the page's content policy). */
export const NOT_LOADED = "The picture could not be loaded";
/** A picture from the web, drawn as a hub picture is. The reader's own browser loads it, with no referrer: a private
 *  or shared hub's address stays its own. `linked`: in a link to its address, which a page with no script keeps round
 *  it (client/webPictures.ts takes it off once loaded); not inside a link, which holds no other. */
export function webPicture(address: string, alt: string, cls: string, linked = true) {
  const label = alt && alt !== address ? ` data-label="${esc(alt)}"` : "";
  const img =
    `<img${cls ? ` class="${cls}"` : ""} data-web="${NOT_LOADED}"${label} referrerpolicy="no-referrer"` +
    ` src="${esc(address)}" alt="${esc(alt || address)}">`;
  return linked ? `<a class="web-embed" href="${esc(address)}" target="_blank" rel="noreferrer">${img}</a>` : img;
}

/** The card an embed sits in, as the page's Frame: the file, a crumb, what it is, the body. */
function frame(
  hub: ReaderHub,
  o: { path: string; kind: string; title?: string; crumb?: string[]; tag?: string; state?: string; bad?: boolean },
  body: string,
) {
  const name = o.crumb?.length ? `${o.path}#${o.crumb.at(-1)}` : o.path;
  // a note's head is a link to it, by its title: where it leads on hover, as any link to a note
  const tip = hub.title && /\.md$/i.test(o.path) ? { words: o.path.replace(/\.md$/i, "") } : undefined;
  return (
    `<div class="cell runcard embedcard static ${o.kind}${o.bad ? " bad" : ""}" role="group" aria-label="Embed ${esc(name)}">` +
    `<div class="chd">${icon(fileIconFor(o.path, "file").icon, "rd-glyph")}${fileLink(hub, o.path, esc(o.title ?? o.path), "rpath", undefined, tip)}` +
    (o.crumb ?? [])
      .map((c) => `<span class="fcrumb"><span aria-hidden="true">›</span><b>${esc(c)}</b></span>`)
      .join("") +
    (o.tag ? `<span class="tag">${esc(o.tag)}</span>` : "") +
    (o.state ?? "") +
    `</div>${body}</div>`
  );
}
const nudge = (html: string) => `<div class="nudge" role="status">${icon("warning")}<span>${html}</span></div>`;
const tooBig = (p: string, size: number) =>
  nudge(`<b>${esc(p)}</b> is ${formatBytes(size)}; an embed reads files up to 1 MB. Open it to read it.`);
/** The text of `p`, or the nudge that says why there is none. */
function textOf(hub: ReaderHub, p: string): { text: string } | { why: string } {
  const f = hub.file?.(p);
  if (!f) return { why: nudge(`Can't show <b>${esc(p)}</b>: it can't be read.`) };
  if (f.size > EMBED_MAX) return { why: tooBig(p, f.size) };
  if (f.text === undefined) return { why: nudge(`Can't show <b>${esc(p)}</b>: it can't be read.`) };
  return { text: f.text };
}

/** One piece of a cell's output, as the page's Out: a picture shows itself; HTML from a runtime is not trusted, its
 *  text stands in. */
export function outputHtml(o: Output, hub?: Pick<ReaderHub, "figure">): string {
  if (o.type === "stream") return `<pre class="stream ${esc(o.name)}">${esc(o.text)}</pre>`;
  if (o.type === "error")
    return `<pre class="err"><b>${esc(o.error.type ? `${o.error.type}: ` : "")}${esc(o.error.message)}</b>${o.error.traceback ? esc(`\n${o.error.traceback}`) : ""}</pre>`;
  const d = o.data,
    alt = esc(d["text/plain"] ?? "image");
  // a figure's picture holds the place the figure is drawn over (client/figureSlot.ts)
  const screen = (cls: string, src: string) => {
    const img = `<img alt="${alt}" src="${src}">`,
      file = d[FIGURE] ? hub?.figure?.(d[FIGURE]) : undefined;
    if (file?.name !== undefined)
      return `<div class="${cls}"><div class="figure-slot" data-figure="${esc(file.name)}">${img}</div></div>`;
    return `<div class="${cls}">${img}</div>${file?.why ? `<div class="ofoot plot-why">${esc(file.why)}</div>` : ""}`;
  };
  if (d["image/png"] && /^[A-Za-z0-9+/=\s]+$/.test(d["image/png"]))
    return screen("screen", `data:image/png;base64,${d["image/png"].replace(/\s/g, "")}`);
  if (d["image/svg+xml"])
    return screen(
      "screen paper pb-paper-light",
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(d["image/svg+xml"])}`,
    );
  return `<pre class="val">${esc(d["text/plain"] ?? "")}</pre>`;
}
const outputs = (hub: ReaderHub, r: Run | undefined, cls = "out") =>
  r?.outputs.length ? `<div class="${cls}">${r.outputs.map((o) => outputHtml(o, hub)).join("")}</div>` : "";
const foot = (r: Run | undefined) =>
  r?.runtime
    ? `<div class="ofoot">${esc(`${r.runtime.name} ${r.runtime.version} · ${r.runtime.backend}`)}${r.ran ? ` · ran ${ranTime(r.ran, false, esc(r.ran.slice(0, 16).replace("T", " ")))}` : ""}${r.state === "failed" ? " · failed" : ""}</div>`
    : "";
const code = (lang: string, text: string, cls = "code static") =>
  `<pre class="${cls}"><code class="language-${esc(lang)}">${highlight(highlightLang(lang), text)}</code></pre>`;

/** A cell of the note (a fenced block in a runtime's language): its code and its saved output, no Run. */
export function cellHtml(hub: ReaderHub, lang: string, text: string): string {
  const all = (hub.cells ?? []).filter((c) => !c.file),
    i = all.findIndex((c) => c.lang === lang && c.code === text),
    cell = all[i],
    run = cell ? hub.outputs?.[cell.hash] : undefined;
  const done = run && (run.state === "done" || run.state === "failed") ? run : undefined;
  // a cell that never ran, in a page that can't run it: the code as an example, no card around nothing (malachite#436)
  if (!done) return `${code(lang, text, "code example")}\n`;
  return (
    `<div class="cell static" role="group" aria-label="Cell ${i >= 0 ? i + 1 : ""}, ${esc(lang)}">` +
    `<div class="chd"><span class="tag">${esc(lang)}</span><span>[${i >= 0 ? i + 1 : "·"}]</span>${done?.ms !== undefined ? `<span>· ${done.ms < 1000 ? `${done.ms} ms` : `${(done.ms / 1000).toFixed(1)} s`}</span>` : ""}</div>` +
    `${code(lang, text)}${outputs(hub, done)}${foot(done)}</div>`
  );
}

/** A run card (`![[fit.py]]`): its file, its source folded, its saved output and whether the file changed since. */
function runCardHtml(hub: ReaderHub, p: string): string {
  const cell = hub.cells?.find((c) => c.file === p);
  if (!cell) return nameCard(hub, p);
  const lang = cell.lang,
    head = (state: string) =>
      `<div class="chd">${icon("file-code")}${fileLink(hub, p, esc(p), "rpath")}<span class="tag">${icon(lang === "julia" ? "lang-julia" : "lang-python")} ${esc(lang)}</span>${state}</div>`;
  if (cell.big)
    return `<div class="cell runcard static big" role="group" aria-label="Run card ${esc(p)}">${head('<span class="rstate big">too big</span>')}<div class="rnever"><b>Too big to show in a note</b><span>${esc(baseName(p))} is ${formatBytes(cell.big)}; a run card reads files up to 1 MB.</span></div></div>`;
  const { run, good, state } = cardState(cell, {}, (hub.outputs ?? {}) as Record<string, Run>);
  const pill = {
    fresh: `<span class="rstate fresh"><span>cached · ${ranTime(run?.ran, true, esc(run?.ran?.slice(11, 16) ?? ""))}</span></span>`,
    stale: `<span class="rstate stale">${icon("warning")}stale · file changed</span>`,
    never: `<span class="rstate never">not run</span>`,
    error: `<span class="rstate error">${icon("error")}failed</span>`,
    busy: `<span class="rstate never">not run</span>`,
  }[state];
  const lines = cell.code.replace(/\n$/, "").split("\n").length;
  const shown = state === "busy" ? good : run;
  return (
    `<div class="cell runcard static ${state}" role="group" aria-label="Run card ${esc(p)}">${head(pill)}` +
    `<details class="rsrc"><summary><b>Source</b> ${lines} ${lines === 1 ? "line" : "lines"}</summary>${code(lang, cell.code)}</details>` +
    (state === "stale" && run
      ? nudge(
          `<b>${esc(baseName(p))} changed</b> after this ran. The output below is from ${ranTime(run.ran, false, esc(run.ran?.slice(0, 16).replace("T", " ") ?? "an older text"))}.`,
        )
      : "") +
    (state === "never" || (state === "busy" && !good) ? `<div class="rnever"><b>Not run yet</b></div>` : "") +
    (state !== "never"
      ? outputs(hub, shown, state === "stale" ? "out prev" : "out") + runResultsHtml(hub, shown, state === "stale")
      : "") +
    (state === "error" && good
      ? `<div class="olabel">the last good result is kept</div>${outputs(hub, good, "out prev")}`
      : "") +
    foot(shown) +
    `</div>`
  );
}

/** The results files a run wrote, under its output: the first few drawn, the others by name. */
function runResultsHtml(hub: ReaderHub, r: Run | undefined, prev: boolean): string {
  const { drawn, named } = runResults(r?.results);
  if (!drawn.length) return "";
  return (
    `<div class="rresults${prev ? " prev" : ""}" role="group" aria-label="Results files of this run">${drawn.map((p) => resultsHtml(hub, p, "")).join("")}` +
    `${named.length ? `<div class="olabel">and ${named.map((p) => fileLink(hub, p, esc(p), "rpath")).join(", ")}</div>` : ""}</div>`
  );
}

/** A picture, a video or a sound: the file itself (a picture with its twin, the pair). */
export function mediaHtml(hub: ReaderHub, p: string, alt: string): string {
  const kind = mediaOf(p);
  const src = kind === "video" || kind === "audio" ? esc((hub.src ?? rawSrc)(p)) : "";
  if (kind === "video")
    // a click plays a video, so its corner has the kit's expand key: the lightbox, still playing (malachite#442)
    return `<span class="rd-video" data-pb-media><video class="rd-media" controls preload="metadata" src="${src}"${alt ? ` title="${esc(alt)}"` : ""}></video>${expandKey()}</span>`;
  if (kind === "audio")
    return `<audio class="rd-media" controls preload="metadata" src="${src}"${alt ? ` title="${esc(alt)}"` : ""}></audio>`;
  return pictureHtml(hub, p, alt, "rd-media");
}

/** A picture: the file, or the light and dark pair it is one of (pairs.ts), each shown in its theme by app.css. With
 *  no words its alternative text is empty: a file's name says nothing of a picture (the line in italics under it does,
 *  where there is one: render.ts). */
export function pictureHtml(hub: ReaderHub, p: string, alt: string, cls = ""): string {
  const img = (f: string, side?: "light" | "dark") => {
    const size = hub.size?.(f),
      c = [cls, side && `pair-${side}`, size && !size.width && "unsized"].filter(Boolean).join(" "),
      sized = size?.width ? ` width="${size.width}" height="${size.height}"` : "";
    return `<img${c ? ` class="${c}"` : ""} src="${esc((hub.src ?? rawSrc)(f))}" alt="${esc(alt)}"${sized}>`;
  };
  const pair = pairOf(p, (t) => hub.resolve(t) === t);
  return pair ? img(pair.light, "light") + img(pair.dark, "dark") : img(p);
}

/** A flow (.psf), a subsystem or story (.pss), a station package's starter flow (.pst), or one part of any. */
function flowHtml(hub: ReaderHub, p: string, part: string, lacks: Lacks): string {
  const t = p.toLowerCase().slice(p.lastIndexOf(".") + 1);
  let graph: FlowFileGraph | undefined,
    tag = t === "pst" ? "station" : t === "pss" ? "subsystem" : "flow",
    on = ""; // what the foot says it is: the station a flow is on, a subsystem's name, a station package's
  const bad = (why: string) =>
    frame(
      hub,
      { path: p, kind: "flowcard", tag, bad: true, state: '<span class="rstate error">can\'t read</span>' },
      nudge(why),
    );
  if (t === "pst") {
    const s = hub.station?.(p);
    if (!s) return bad(`Can't draw <b>${esc(p)}</b>: it can't be read.`);
    const problem = s.graph === undefined ? null : graphProblem(s.graph);
    if (problem)
      return bad(`Can't draw the starter flow of <b>${esc(p)}</b>: it is damaged: <code>${esc(problem)}</code>.`);
    graph = s.graph as FlowFileGraph | undefined;
    on = s.name;
    if (!graph)
      return frame(
        hub,
        { path: p, kind: "flowcard", tag },
        `<div class="fmeta"><span><b>${esc(s.name)}</b>${s.version ? ` ${esc(s.version)}` : ""}</span>${s.objects.length ? `<span>${s.objects.length} objects</span>` : ""}</div>`,
      );
  } else {
    const r = textOf(hub, p);
    if ("why" in r) return frame(hub, { path: p, kind: "flowcard", tag, bad: true }, r.why);
    try {
      if (t === "pss") {
        const f = parsePss<SubsystemFile>(r.text);
        graph = f.flow;
        tag = `${f.kind === "story" ? "story" : "subsystem"}${f.version ? ` · ${f.version}` : ""}`;
        on = f.name;
      } else {
        const f = parseFlow<FlowFile>(r.text);
        graph = f.flow;
        tag = `${f.flow.flow ?? (f.flow.edges.some((e) => e.from[1] === "next") ? "step" : "signal")} flow`;
        on = `on ${typeof f.station === "string" ? f.station : `${f.station.name}${f.station.version ? ` ${f.station.version}` : ""}`}`;
      }
    } catch (e) {
      return bad(`Can't draw <b>${esc(p)}</b>: ${esc((e as Error).message)}.`);
    }
  }
  const found = part && graph ? findPart(graph, part) : null;
  if (part && (!found || Array.isArray(found))) {
    const several = Array.isArray(found);
    lacks(
      several
        ? `several parts of ${p} are called “${part}”: name one by its id`
        : `${p} has no group, subsystem or story “${part}”`,
    );
    return frame(
      hub,
      { path: p, kind: "flowcard", tag, crumb: [part], bad: true },
      nudge(
        several
          ? `Several parts of <b>${esc(p)}</b> are called “${esc(part)}”: the link must name one by its id.`
          : `<b>${esc(p)}</b> has no group, subsystem or story “${esc(part)}”.`,
      ),
    );
  }
  const scope = found && !Array.isArray(found) ? found : undefined;
  // on a slide: what FlowPreview's box holds there, inside its line
  const width = hub.card && hub.card - 2;
  const svg = graph ? flowPreviewSvg(graph, { scope, label: part ? `${p}#${part}` : p, width }) : "";
  return frame(
    hub,
    {
      path: p,
      kind: "flowcard",
      tag,
      title: part ? baseName(p) : p,
      crumb: scope && graph ? trail(graph, scope).map((g) => g.label ?? g.id) : undefined,
    },
    (svg ? `<div class="fp-static">${svg}</div>` : `<div class="rnever"><b>No block to draw</b></div>`) +
      (graph
        ? `<div class="ofoot">${esc(on ? `${on} · ` : "")}${
            scope
              ? `${scope.nodes.length} of ${graph.nodes.length} blocks · dashed: wires to the rest of the flow`
              : `${graph.nodes.length} ${graph.nodes.length === 1 ? "block" : "blocks"} · ${graph.edges.length} ${graph.edges.length === 1 ? "wire" : "wires"}`
          } · read-only</div>`
        : ""),
  );
}

/** A drawn plot in the page: its title and its still picture. Where plots are live, its data goes along and the script
 *  draws the plot over the picture (client/plotScript.tsx), in a place that has the height of the live plot's box
 *  (`box`) from the start, or a line says why it stays a picture; `view`: the one a results file's link names. */
function plotHtml(
  hub: ReaderHub,
  p: string,
  still: { title?: string; svg: string },
  data: Uint8Array | number | undefined,
  box: string,
  view = "",
): string {
  const why = data === undefined ? undefined : hub.live?.(p, data);
  const live = hub.live && data !== undefined && why === undefined;
  const picture = live
    ? `<div class="plot-place"><div class="plot-size ${box}" hidden></div><div class="plot-still">${still.svg}</div></div>`
    : still.svg;
  return (
    `<div class="csvplot"${live ? ` data-plot="${esc(p)}"${view ? ` data-view="${esc(view)}"` : ""}` : ""}>${still.title ?? ""}${picture}</div>` +
    (why === undefined ? "" : `<div class="ofoot plot-why">${esc(why)}</div>`)
  );
}

/** A CSV: its plot when its columns are numbers, else its first rows. */
function csvHtml(hub: ReaderHub, p: string): string {
  const r = textOf(hub, p);
  if ("why" in r) return frame(hub, { path: p, kind: "csvcard", tag: "table", bad: true }, r.why);
  let t: ReturnType<typeof csvRows>;
  try {
    t = csvRows(r.text);
  } catch (e) {
    if (!(e instanceof PbrError)) throw e;
    const why = nudge(`Can't show <b>${esc(p)}</b>: ${esc(e.message)}.`);
    return frame(hub, { path: p, kind: "csvcard", tag: "table", bad: true }, why);
  }
  const tag = `${t.count} ${t.count === 1 ? "row" : "rows"} · ${t.head.length} ${t.head.length === 1 ? "column" : "columns"}`;
  const plot = plotOf(r.text);
  if (plot) {
    const data = hub.live && new TextEncoder().encode(r.text);
    return frame(
      hub,
      { path: p, kind: "csvcard", tag },
      plotHtml(hub, p, { svg: csvPlotHtml(r.text, { label: p, card: hub.card }) }, data, csvBox(plot.series.length)),
    );
  }
  return frame(
    hub,
    { path: p, kind: "csvcard", tag },
    `<div class="csvrows"><table class="table dense mono"><thead><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${t.rows
      .map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
      .join(
        "",
      )}</tbody></table>${t.count > t.rows.length ? `<div class="ofoot">the first ${t.rows.length} of ${t.count} rows</div>` : ""}</div>`,
  );
}

/** A results file: the plot of its first saved view, or of the one `part` names; what it was made of, by whom and when;
 *  how the run ended, and whether that source changed since. */
function resultsHtml(hub: ReaderHub, p: string, part: string, lacks?: Lacks): string {
  const r = hub.results?.(p, part);
  if (!r) return nameCard(hub, p);
  const pill = (s: ResultsState | null) =>
    s ? `<span class="rstate ${s.kind}" title="${esc(s.title)}">${esc(s.words)}</span>` : "";
  const { facts } = r;
  // a source the reader leaves out is not named here either
  const source = facts?.source !== undefined && !hub.hidden?.(facts.source) ? facts.source : undefined;
  const about =
    facts && [esc(source ?? ""), esc(madeBy(facts)), ranTime(facts.at?.toISOString())].filter(Boolean).join(" · ");
  const card = {
    path: p,
    kind: "pbrcard",
    tag: "results",
    crumb: part ? [part] : undefined,
    state: facts
      ? `<span class="pbrfacts">${about}</span>` +
        (facts.edited ? `<span class="tag">Edited</span>` : "") +
        pill(endState(facts, r.stopped === true)) +
        pill(source === undefined ? null : sourceState(r.source, source))
      : "",
  };
  if (r.views) {
    lacks?.(`${p} has no view “${part}”`);
    return frame(
      hub,
      { ...card, bad: true },
      nudge(`<b>${esc(p)}</b> has no view “${esc(part)}”.${r.views.length ? " It has:" : " It has none."}`) +
        (r.views.length
          ? `<ul class="fnames" aria-label="Views of ${esc(p)}">${r.views.map((v) => `<li><b>${esc(v)}</b></li>`).join("")}</ul>`
          : ""),
    );
  }
  if (!r.svg) return frame(hub, { ...card, bad: true }, nudge(`Can't draw <b>${esc(p)}</b>: ${esc(r.why ?? "")}.`));
  return frame(hub, card, plotHtml(hub, p, { title: r.title, svg: r.svg }, r.data, RESULTS_BOX, part));
}

/** A Modelica file: the class it declares, its description, the classes inside. */
function modelicaHtml(hub: ReaderHub, p: string): string {
  const r = textOf(hub, p);
  if ("why" in r) return frame(hub, { path: p, kind: "mocard-embed", tag: "Modelica", bad: true }, r.why);
  const m = modelica(r.text);
  if (!m)
    return frame(
      hub,
      { path: p, kind: "mocard-embed", tag: "Modelica", bad: true },
      nudge(`<b>${esc(p)}</b> declares no Modelica class Malachite can find.`),
    );
  const app = hub.owner?.(p) ?? "Articula";
  return frame(
    hub,
    { path: p, kind: "mocard-embed", tag: m.kind },
    `<div class="mocard"><div class="moname"><b>${esc(m.within ? `${m.within}.` : "")}${esc(m.name)}</b>${m.description ? `<span>${esc(m.description)}</span>` : ""}</div>` +
      (m.classes.length
        ? `<div class="fmeta"><span><b>Classes</b> ${m.classes.map((c) => `<code>${esc(c.name)}</code> ${esc(c.kind)}`).join(", ")}</span></div>`
        : "") +
      `<div class="ofoot">${esc(app)} draws its diagram and runs it</div></div>`,
  );
}

/** A 3D file: its place in the page, where the page's script draws it (client/meshSlot.ts). Without a script, the file
 *  to download; its links are also where the script finds it and the files beside it. */
function meshHtml(hub: ReaderHub, p: string): string {
  const src = hub.src ?? rawSrc,
    at = src(p),
    size = hub.file?.(p)?.size,
    card = { path: p, kind: "meshcard", tag: "mesh" };
  if (!at) {
    const why = size === undefined ? "it can't be read" : `it is ${formatBytes(size)}, too large to go in this page`;
    return frame(hub, { ...card, bad: true }, nudge(`Can't show <b>${esc(p)}</b>: ${why}.`));
  }
  const link = (f: string, to: string, attr: string, text = "") =>
    `<a data-mesh-file="${esc(f)}" href="${esc(to)}" ${attr}>${text}</a>`;
  const beside = (hub.bytes ? besideMesh(p, hub.bytes) : []).map((f) => (src(f) ? link(f, src(f), "hidden") : ""));
  const name = esc(baseName(p));
  return frame(
    hub,
    card,
    `<div class="mesh-slot" data-mesh="${esc(p)}" data-size="${size ?? 0}"><figure class="mesh-view"><div><p class="empty-state mesh-view-wait">` +
      `<span>3D model · ${link(p, at, `download="${name}"`, `Download ${name}`)}</span></p></div>` +
      `<figcaption>\u00a0</figcaption></figure>${beside.join("")}</div>`,
  );
}

/** A note, or its section under `part`, read-only: its text drawn by `draw` (the renderer, its own embeds links). */
function noteHtml(
  hub: ReaderHub,
  p: string,
  part: string,
  draw: (md: string, here: string) => string,
  lacks: Lacks,
): string {
  const r = textOf(hub, p);
  if ("why" in r)
    return frame(hub, { path: p, kind: "notecard", tag: "note", crumb: part ? [part] : undefined, bad: true }, r.why);
  const { props, body } = split(r.text);
  const h = /^#\s+(.+)$/m.exec(body)?.[1].trim(),
    title = typeof props.title === "string" ? props.title : h ? titleWords(h) : baseName(p).replace(/\.md$/i, "");
  const text = part ? section(body, part) : body;
  if (text === null) {
    lacks(`${p} has no heading “${part}”`);
    const hs = headings(body);
    return frame(
      hub,
      { path: p, kind: "notecard", tag: "note", title, crumb: [part], bad: true },
      nudge(`<b>${esc(p)}</b> has no heading “${esc(part)}”.${hs.length ? " It has:" : " It has none."}`) +
        (hs.length
          ? `<ul class="fnames" aria-label="Headings of ${esc(p)}">${hs.map((h) => `<li><b>${esc(unescaped(h.text))}</b> <small>${"#".repeat(h.level)}</small></li>`).join("")}</ul>`
          : ""),
    );
  }
  return frame(
    hub,
    { path: p, kind: "notecard", tag: "note", title, crumb: part ? [part] : undefined },
    `<div class="notebody doc-in">${draw(text, p)}</div>`,
  );
}

/** A file of a kind no form draws: its name, and what opens it. */
function nameCard(hub: ReaderHub, p: string): string {
  const owner = hub.owner?.(p);
  return `<span class="embed-card">${fileLink(hub, p, `<b>${esc(baseName(p))}</b>`, "wl")}<small>${owner ? `opens in ${esc(owner)}` : "a file in the hub"}</small></span>`;
}

/** How each type an embed names is drawn without the page. A type not here is a name card. */
const FORMS: Record<
  string,
  (hub: ReaderHub, p: string, part: string, draw: (md: string, here: string) => string, lacks: Lacks) => string
> = {
  jl: (hub, p) => runCardHtml(hub, p),
  py: (hub, p) => runCardHtml(hub, p),
  psf: (hub, p, part, _draw, lacks) => flowHtml(hub, p, part, lacks),
  pss: (hub, p, part, _draw, lacks) => flowHtml(hub, p, part, lacks),
  pst: (hub, p, part, _draw, lacks) => flowHtml(hub, p, part, lacks),
  csv: (hub, p) => csvHtml(hub, p),
  mo: (hub, p) => modelicaHtml(hub, p),
  pbr: (hub, p, part, _draw, lacks) => resultsHtml(hub, p, part, lacks),
  md: noteHtml,
  ...Object.fromEntries([...MESH_EXTS].map((t) => [t, meshHtml])),
};

/** The static form of the embed of hub file `p` (`#part`: a section, a flow's part; `alt`: a picture's text). */
export function embedHtml(
  hub: ReaderHub,
  p: string,
  part: string,
  alt: string,
  draw: (md: string, here: string) => string,
  lacks: Lacks = () => {},
): string {
  if (mediaOf(p)) return mediaHtml(hub, p, alt); // a quick diagram's .diagram.svg is a picture too
  const form = FORMS[p.toLowerCase().slice(p.lastIndexOf(".") + 1)];
  return form ? form(hub, p, part, draw, lacks) : nameCard(hub, p);
}
