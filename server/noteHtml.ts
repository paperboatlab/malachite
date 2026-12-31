// Export note as HTML (Ctrl K, owner 2026-12-09: a report is a note exported this way): one self-contained page of a
// note, drawn by the one renderer as Malachite reader draws it. Nothing outside the file: the pictures, video and
// sound it shows are inside it (data: URLs), its styles and fonts too (the build's dist/note.css, fonts inlined), a
// cell is its code and its saved output, a flow or a quick diagram its static SVG. No script, but the build's own, in a
// page that has a use for them: the one that draws a 3D file (`![[arm.stl]]`, client/noteMesh.ts), the one that makes a
// CSV's or a results file's plot live (client/notePlot.ts) and the one that draws a cell's JulixPlot figure
// (client/noteFigure.ts), each with its data inside the page. The note's own
// HTML shows as text (ARCHITECTURE.md rule 10), and a link to another of the hub's files is its text only, as nothing
// else goes with it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withHeadingIds } from "../shared/reader/book.ts";
import type { Hub } from "./hub.ts";
import type { Index } from "./noteIndex.ts";
import { hasMesh, readerPage, renderModule, showableBytes } from "./reader.ts";
import { TYPES } from "./responses.ts";
import type { Sessions } from "./sessions.ts";

export const NOTE_CSS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist", "note.css");
/** A file bigger than this (a long video) is not put inside the page: it shows as missing, and the page stays one
 *  that a mail or a chat takes. */
export const INLINE_MAX = 25 << 20;

/** What draws a 3D file and what reads it (scripts/build.ts). */
export const MESH_JS = ["note-mesh.js", "mesh-worker.js"].map((f) => path.join(path.dirname(NOTE_CSS), f));

/** What makes a plot live, and what draws a figure (scripts/build.ts). */
export const PLOT_JS = path.join(path.dirname(NOTE_CSS), "note-plot.js");
export const FIGURE_JS = path.join(path.dirname(NOTE_CSS), "note-figure.js");

/** The scripts of a page with a 3D file: the reader as text, which the other starts. Neither holds a `</script`: esbuild
 *  writes it `<\/script`. */
function meshScript(files: string[]): string {
  try {
    const [draw, read] = files.map((f) => fs.readFileSync(f, "utf8"));
    return `<script type="text/plain" id="mesh-worker">${read}</script>\n<script type="module">${draw}</script>\n`;
  } catch {
    return ""; // no build: the file is there to download
  }
}

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** In the head of a page with live plots, run before anything is drawn: their places take the live plot's height from
 *  the start (client/exported.css). With no script there is none, and the still picture keeps its own. */
const PLOTS_LIVE = '<script>document.documentElement.classList.add("plots-live")</script>\n';

/** The end of a page with live plots: each one's data, and the script. Base64 and esbuild's `<\/script` end no script. */
function plotScript(taken: Map<string, Uint8Array>, script: string): string {
  if (!taken.size) return "";
  const data = [...taken].map(
    ([p, d]) =>
      `<script type="application/octet-stream" data-plot-data="${esc(p)}">${Buffer.from(d).toString("base64")}</script>\n`,
  );
  return `${data.join("")}<script type="module">${script}</script>\n`;
}

/** The end of a page with figures: each one's file (JSON, and with no `<` in it ends no script), and the script. */
function figureScript(figures: Map<string, string>, script: string): string {
  if (!figures.size) return "";
  const data = [...figures].map(
    ([file, n]) =>
      `<script type="application/json" data-figure-data="${n}">${file.replace(/</g, "\\u003c")}</script>\n`,
  );
  return `${data.join("")}<script type="module">${script}</script>\n`;
}

/** The script, or "" with no build: the plots and figures are then the still pictures. */
function readScript(file: string): string {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

/** The note's styles: the build's, with KaTeX's fonts only when the page has math. */
function styles(html: string, file: string): string {
  let css = "";
  try {
    css = fs.readFileSync(file, "utf8");
  } catch {
    return ""; // no build: the page reads in the browser's own type
  }
  return html.includes('class="katex') ? css : css.replace(/@font-face\{[^}]*font-family:KaTeX_[^}]*\}/g, "");
}

export type PageOf = { hub: Hub; index: Pick<Index, "resolve">; sessions: Pick<Sessions, "cells" | "outputs"> };

/** A page that holds all it shows, of the note `rel`. `make` writes its body (and what its head has besides) with
 *  `draw`, which turns the note's Markdown, or a part of it, into HTML as the reader does. */
export async function selfContained(
  o: PageOf,
  rel: string,
  make: (
    draw: (markdown?: string, card?: number) => Promise<{ title: string; html: string }>,
  ) => Promise<{ title: string; body: string; head?: string }>,
  css = NOTE_CSS,
  scripts = MESH_JS,
  plotJs = PLOT_JS,
  figureJs = FIGURE_JS,
): Promise<{ title: string; html: string }> {
  const inline = new Map<string, string>();
  const src = (p: string) => {
    if (inline.has(p)) return inline.get(p)!;
    let url = "";
    try {
      if (!o.hub.showable(p)) throw new Error("a hidden file");
      if (fs.statSync(o.hub.resolve(p)).size <= INLINE_MAX) {
        const type = TYPES[path.extname(p).toLowerCase()] ?? "application/octet-stream";
        url = `data:${type};base64,${o.hub.bytes(p, o.hub.asNamed(p)).toString("base64")}`;
      }
    } catch {
      /* not in the hub, or hidden in it: shown as missing */
    }
    inline.set(p, url);
    return url;
  };
  const script = readScript(plotJs),
    drawing = readScript(figureJs),
    plots = (await renderModule()).livePlots();
  const links = {
    src,
    href: () => undefined,
    bytes: showableBytes(o.hub),
    live: script ? plots.live : undefined,
    figure: drawing ? plots.figure : undefined,
  };
  const { title, body, head } = await make((markdown, card) => readerPage(o, rel, { ...links, card }, markdown));
  return {
    title,
    html: `<!doctype html>
<html lang="en" data-app="malachite">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Malachite">
<title>${esc(title)}</title>
<style>${styles(body, css)}</style>
<style>html,body{height:auto}body{margin:0}</style>
${plots.taken.size ? PLOTS_LIVE : ""}${head ?? ""}</head>
<body>
${body}
${hasMesh(body) ? meshScript(scripts) : ""}${plotScript(plots.taken, script)}${figureScript(plots.figures, drawing)}</body>
</html>
`,
  };
}

/** The note `rel` as one page: its title, and the whole HTML. */
export const noteHtml = (
  o: PageOf,
  rel: string,
  css?: string,
  scripts?: string[],
  plotJs?: string,
  figureJs?: string,
) =>
  selfContained(
    o,
    rel,
    async (draw) => {
      const page = await draw();
      return {
        title: page.title,
        body: `<article class="doc reader-doc">\n${withHeadingIds(page.html).html}\n</article>`,
      };
    },
    css,
    scripts,
    plotJs,
    figureJs,
  );
