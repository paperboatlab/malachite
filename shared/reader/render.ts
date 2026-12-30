// One renderer for a note: its Markdown to HTML, the same in the page and in Node (Malachite reader's pages, the site
// export: the build bundles it for Node into dist/). `marked`, plus wikilinks (`[[note]]`, `[[note|text]]`), embeds
// (`![[file]]`, `![](file)`), math (`$…$`, `$$…$$`, the kit's KaTeX, as Blocks draws it) and callouts. Every embed
// has a static form (embeds.ts) drawn from what the hub gives. A note is someone's text, maybe from a cloned hub: raw
// HTML is shown as text and a link may only go to http(s), mailto or inside the hub, or into another guide (`pb:`,
// made a web link by guides.ts) (ARCHITECTURE.md rule 10).
import { INLINE_MATH, loadMath, mathHtml } from "@paperboatlab/ui";
import { mediaOf } from "@paperboatlab/ui/files";
import { Marked, Renderer, type Tokens } from "marked";
import { isAlgorithm } from "../algorithm.ts";
import { LANGS } from "../langs.ts";
import { highlight, highlightLang } from "./highlight.ts";
import { roleHtml, type Role } from "./roles.ts";
import { isDiagram } from "../diagram.ts";
import { startable, startKind } from "../starters.ts";
import { codeParts, isWebAddress, unescaped, webWords, wikiLink, wikiParts } from "../wikilink.ts";
import { algorithmHtml } from "./algorithm.ts";
import { calloutKind } from "./callouts.ts";
import { cellCode, textCode } from "./cellCode.ts";
import {
  cellHtml,
  embedHtml,
  esc,
  fileLink,
  icon,
  pictureHtml,
  rawSrc,
  type ReaderHub,
  type Resolve,
  isWebPicture,
  webLink,
  webPicture,
} from "./embeds.ts";
import { guideBase, guideLink, guideUrl, isGuideHref, PLATFORM } from "./guides.ts";
import { createPath, decoded, dirOf, normal } from "./paths.ts";
import { slug } from "./slug.ts";
import { toctreeInfo } from "./contents.ts";
import { algorithmTitle, headings } from "./content.ts";
import { REFERENCE_KINDS, type ReferenceKind, readReference, referenceHtml, referenceOf } from "./reference.ts";

export { EMBED_MAX, icon, type ReaderHub, type Resolve } from "./embeds.ts";

/** KaTeX, loaded: until it resolves, math is drawn as its TeX. Await it once before the first page in Node. */
export const ready = (): Promise<unknown> => loadMath();

/** The files an embed draws as a card of its own (a flow, a note, a CSV, a results file, a Modelica file, a run card), from
 *  `![[x]]` or `![](x)` alike. */
const CARD = /\.(ps[fst]|md|csv|pbr|mo|jl|py)$/i;
type Wiki = Tokens.Generic & { embed: boolean; target: string; part: string; label: string; words: string };
type Math = Tokens.Generic & { tex: string };
const INLINE = new RegExp(`^${INLINE_MATH.source}`);
const COMMENT = /<!--[\s\S]*?-->/g;

export type RenderOptions = {
  /** A link to a file not written yet offers to create it (`data-wl` to where Create makes it); never in an example
   *  or the reader. */
  create?: boolean;
  /** A note shown inside another (an embed): a picture still shows, any other embed is a link. */
  flat?: boolean;
};

/** What tokens say, as plain words (a picture's caption and alternative text): no marks, an escaped character as
 *  itself, code as written. */
const wordsOf = (ts: readonly Tokens.Generic[]): string =>
  ts
    .map((x): string => {
      if (x.type === "wiki") return unescaped((x as Wiki).label);
      if (x.type === "math") return (x as Math).tex;
      if (x.type === "role") return x.words;
      if (x.type === "html") return x.raw.replace(COMMENT, "");
      return x.tokens ? wordsOf(x.tokens) : x.type === "br" ? " " : (x.text ?? "");
    })
    .join("");

/** A line's tokens without the blanks between them: what it says. */
const said = (ts: readonly Tokens.Generic[]) => ts.filter((x) => !(x.type === "text" && !x.raw.trim()));
/** The words of a line that is in italics from start to end; null for any other. */
const italic = (ts: readonly Tokens.Generic[]) => {
  const s = said(ts);
  return s.length === 1 && s[0].type === "em" ? (s[0].tokens ?? []) : null;
};
/** A paragraph, and the one after it: a picture's caption may stand there (`taken` once it was drawn as one). */
type Paragraph = Tokens.Paragraph & { after?: Paragraph; taken?: boolean };
/** Every paragraph told the one right after it, in the note and in its quotes (a list item's lines are no paragraphs
 *  to marked, and its pictures no figures). */
function follow(ts: Tokens.Generic[]) {
  let before: Paragraph | undefined;
  for (const t of ts) {
    if (t.type === "space") continue;
    if (before && t.type === "paragraph") before.after = t as Paragraph;
    before = t.type === "paragraph" ? (t as Paragraph) : undefined;
    if (t.type === "blockquote") follow(t.tokens ?? []);
  }
}
/** Italics round bold words that end in a mark and have a mark behind them (`*Press **Save…**.*`): marked leaves the
 *  outer asterisks in the text, though CommonMark reads them as italics. Read here on the line with its code and links
 *  masked, so an asterisk in those ends nothing. */
const ITALIC_ROUND_BOLD =
  /^\*(?![\s*])(?:[^*]|\*\*(?![\s*])[^*]*?[^\s*]\*\*)*?\*\*(?![\s*])[^*]*?\p{P}\*\*(?=(?!\*)\p{P})(?:[^*]|\*\*(?![\s*])[^*]*?[^\s*]\*\*)*?(?<!\s)\*(?!\*)/u;

/** The renderer for the note at hub path `here`, with what the page knows of the hub (only `resolve` is needed). */
export function renderer(hubOrResolve: ReaderHub | Resolve, here: string, o: RenderOptions = {}) {
  const hub: ReaderHub = typeof hubOrResolve === "function" ? { resolve: hubOrResolve } : hubOrResolve;
  const { create = false, flat = false } = o;
  const resolve = (l: string) => hub.resolve(l, here);
  const dir = dirOf(here);
  const src = hub.src ?? rawSrc;
  const miss = (target: string, kind: "link" | "embed" | "part" | "guide" | "reference", why?: string) =>
    hub.miss?.({ from: here, target, kind, ...(why ? { why } : {}) });
  // a file a link names that isn't written yet: Create makes it at `to` when it is one Malachite starts
  const can = (to: string) => create && !!startable(to);
  const missCard = (to: string, label: string) =>
    can(to)
      ? `<span class="embed-card miss" data-wl="${esc(to)}" title="Create ${esc(to)}"><b>${esc(label)}</b><small>not written yet · click to create ${esc(to)}</small></span>`
      : `<span class="embed-card miss"><b>${esc(label)}</b><small>not written yet</small></span>`;
  const missLink = (to: string, text: string) =>
    `<a class="wl miss" data-wl="${esc(to)}" title="${can(to) ? `Not written yet: click to create ${esc(to)}` : "Not written yet"}">${text}</a>`;
  let inCell = false; // inside a table's cell: its code may break only as cellCode says
  const codeHtml = (text: string) => `<code>${(inCell ? cellCode : textCode)(text)}</code>`;
  let linked = 0; // inside a link's words: a web picture there is no link of its own
  // where the text being drawn stands: the algorithms counted so far, and the last heading's level
  let algorithms = 0,
    heading = 1;
  // `[[#Title]]` reads the number of this text's algorithm of that title, which may come after it: a link to a part of
  // this page is held until all are counted
  const numbers = new Map<string, number>(),
    held: { name: string; said: string; algorithm: (n: number) => string }[] = [];
  /** A wikilink's words as HTML: what stands between backticks is code, as the editing view draws it. */
  const linkWords = (words: string) =>
    codeParts(words)
      .map((p, i) => (i % 2 ? codeHtml(p) : esc(unescaped(p))))
      .join("");
  /** An embed or an image: what can be a picture. */
  const shows = (t: Tokens.Generic) => t.type === "image" || (t.type === "wiki" && !!t.embed);
  /** A picture on a line of its own as the editing view draws one (noteDocument.ts `asEmbed`): a figure, its words the
   *  caption; a diagram in its own figure (Diagram.tsx). `written`, the line in italics under it, is the caption where
   *  there is one, and the words stay the picture's alternative text; with none, the line is that too. "" when `t`,
   *  drawn as `html`, is no picture. */
  const figure = (t: Tokens.Generic, html: string, written?: { html: string; words: string }) => {
    const image = t.type === "image";
    if (!shows(t) || !/^(<a [^>]*>)?<img\b/.test(html)) return "";
    const words = esc(image ? wordsOf((t as Tokens.Image).tokens) : unescaped((t as Wiki).words));
    const [cls, caption] = isDiagram(image ? (t as Tokens.Image).href : (t as Wiki).target)
      ? ["dg-fig", `<b>${words}</b>`]
      : ["media img", words];
    // "Diagram" is what `/` › Diagram names a drawing: its alternative text, never a caption
    const under =
      written !== undefined
        ? `<figcaption class="written">${written.html}</figcaption>`
        : words && !(cls === "dg-fig" && words === "Diagram")
          ? `<figcaption>${caption}</figcaption>`
          : "";
    const said = written && !words ? html.replace(/ alt=""/g, () => ` alt="${esc(written.words)}"`) : html;
    return `<figure class="${cls}">${said}${under}</figure>`;
  };
  // an embedded note's text: its own embeds are links (no note in a note in a note)
  const nested = (md: string, at: string) => renderer(hub, at, { flat: true })(md);
  /** A wikilink to hub file `p`. To a note, in a page the reader shows (`hub.title`): on hover, where it leads as the
   *  note wrote it, and with no words of its own the note's title for words. The editing view keeps what was typed. */
  const wikiFileLink = (p: string, target: string, part: string, words: string, label: string) => {
    const note = !!hub.title && /\.md$/i.test(p);
    const title = note && !words && !hub.hidden?.(p) ? hub.title?.(p) : undefined;
    const said = title ? (part ? `${title} › ${part}` : title) : label;
    const tip = note ? { words: part ? `${target} › ${part}` : target, titled: !!title } : undefined;
    // a note's heading (`[[page#Heading]]`, or its id): the page at that heading, and the export checks it
    return fileLink(hub, p, linkWords(said), "wl", part && /\.md$/i.test(p) ? slug(part) : undefined, tip);
  };
  /** An embed of hub file `p`: in a flat note, a picture or a link; else its static form. */
  const embed = (p: string, target: string, part: string, alt: string, label: string) =>
    flat
      ? mediaOf(p) === "image"
        ? pictureHtml(hub, p, alt)
        : wikiFileLink(p, target, "", alt, label)
      : embedHtml(hub, p, part, alt, nested, (why) => miss(`${target}#${part}`, "part", why));
  /** The platform guide's page `id` ("" its start) for a reference block's line on the shared entries: this hub's own
   *  page when it is the platform's, else the guide's address in this build; null when there is none (text). */
  const platformAt = (id: string): string | null => {
    if (id && (hub.platform || hub.own === PLATFORM)) {
      const p = resolve(`${id}.md`),
        h = p && hub.href?.(p);
      if (h) return h;
    }
    const base = guideBase(PLATFORM, hub.guides);
    return base === null ? null : base + (id ? `${id}.html` : "");
  };
  /** A reference block's tables or sections; a nudge, and the check told, when its file can't be read as its kind. */
  const reference = (kind: string, file: string, info: string, under: number) => {
    const f = REFERENCE_KINDS.includes(kind as ReferenceKind) ? hub.file?.(file) : undefined;
    const d =
      f?.text === undefined
        ? readReference(kind, file, "", f ? `${file} can't be read` : `${file}: no such file in the hub`)
        : readReference(kind, file, f.text);
    if ("why" in d) {
      miss(info.trim(), "reference", d.why);
      return `<div class="nudge" role="status">${icon("warning")}<span>Can't show <code>${esc(info.trim())}</code>: ${esc(d.why)}.</span></div>\n`;
    }
    return referenceHtml(d, { help: hub.help, platformAt, kit: !!hub.platform, under });
  };
  /** The note a toctree line names that the hub hides (reader.toml), so neither its title nor its name is printed. */
  const hiddenLine = (raw: string) => {
    const w = wikiLink("", { bang: "", start: true, end: true }).exec(raw.trim());
    const p = w && resolve(w[2].trim());
    return !!p && !!hub.hidden?.(p);
  };
  /** A `toctree` block as the list of its notes' titles, each a link; the heading above it (a group's caption) is the
   *  note's own. A line that names no note is the check's, not drawn; one that names a hidden note is passed over. */
  const toctree = (text: string) => {
    const items = text.split("\n").flatMap((raw) => {
      const w = wikiLink("", { bang: "", start: true, end: true }).exec(raw.trim());
      if (w && isWebAddress(w[2])) return [`<li>${webLink(w[2].trim(), esc(webWords(w[2], w[4])))}</li>`];
      const p = w && resolve(w[2].trim());
      if (!w || !p || hiddenLine(raw)) return [];
      const label = (w[4] ?? "").trim() || hub.title?.(p) || p.replace(/\.md$/i, "");
      return [`<li>${fileLink(hub, p, linkWords(label), "wl", undefined, { words: w[2].trim() })}</li>`];
    });
    return items.length ? `<ul class="toctree">\n${items.join("\n")}\n</ul>\n` : "";
  };
  const wikiHtml = ({ embed: isEmbed, target, part, label, words }: Omit<Wiki, "type" | "raw">): string => {
    if (!target) {
      const said = fileLink(hub, here, linkWords(label), "wl", slug(part));
      if (words) return said;
      const algorithm = (n: number) =>
        fileLink(hub, here, `Algorithm ${n}`, "wl", slug(part), { words: part, titled: true });
      return `\u0001${held.push({ name: part.toLowerCase(), said, algorithm }) - 1}\u0001`;
    }
    if (isWebAddress(target))
      return isEmbed && isWebPicture(target)
        ? webPicture(target, unescaped(label), flat ? "" : "rd-media", !linked)
        : webLink(target, linkWords(label));
    const p = resolve(target);
    if (!p) {
      miss(target, isEmbed ? "embed" : "link");
      const to = createPath(target, true, here);
      if (isEmbed) return missCard(to, target);
      return missLink(can(to) ? to : target, linkWords(label));
    }
    if (isEmbed) return embed(p, target, part, unescaped(words), label);
    return wikiFileLink(p, target, part, words, label);
  };
  /** A link in an algorithm's step: a link, an embed there too (a line holds no card). */
  const stepLink = (x: RegExpExecArray) => {
    const w = wikiParts(x);
    return w && wikiHtml({ ...w, embed: false });
  };
  const m = new Marked({ gfm: true });
  // the heading a `reference` block stands under: its messages are sections one level down from it
  let under = 1;
  const underOf = new WeakMap<object, number>();
  m.use({
    hooks: {
      processAllTokens(tokens) {
        follow(tokens);
        return tokens;
      },
    },
    tokenizer: {
      emStrong(src, maskedSrc, prevChar) {
        const x = ITALIC_ROUND_BOLD.exec(maskedSrc.slice(-src.length));
        // an asterisk after a letter opens nothing before a mark
        if (!x || (/[\p{L}\p{N}]/u.test(prevChar ?? "") && /^\*\p{P}/u.test(src))) return false;
        const raw = src.slice(0, x[0].length),
          text = raw.slice(1, -1);
        return { type: "em", raw, text, tokens: this.lexer.inlineTokens(text) };
      },
    },
    walkTokens(t) {
      if (t.type === "heading") under = t.depth;
      else if (t.type === "code" && referenceOf(t.lang)) underOf.set(t, under);
    },
    extensions: [
      {
        name: "mathBlock",
        level: "block",
        start: (src: string) => src.match(/^\$\$/m)?.index,
        tokenizer(src: string) {
          const x = /^\$\$([\s\S]+?)\$\$[ \t]*(?:\n|$)/.exec(src);
          if (x) return { type: "mathBlock", raw: x[0], tex: x[1].trim() } as Math;
        },
        renderer: (t) => `<div class="math-block">${mathHtml((t as Math).tex, true)}</div>`,
      },
      {
        // `{kbd}`Ctrl Shift Enter``: each key a pill, joined by +; `{menu}`Edit > Undo``: the items with › between them
        // (malachite#441). Plain inline code is never read as either.
        name: "role",
        level: "inline",
        start: (src: string) => src.match(/\{(?:kbd|menu)\}`/)?.index,
        tokenizer(src: string) {
          const x = /^\{(kbd|menu)\}(`+)(?!`)([\s\S]*?[^`])\2(?!`)/.exec(src);
          if (x) return { type: "role", raw: x[0], role: x[1], words: x[3].trim() } as Role;
        },
        renderer: (t) => roleHtml((t as Role).role, (t as Role).words),
      },
      {
        name: "math",
        level: "inline",
        start: (src: string) => src.match(/(?<![\\$])\$(?![\s$])/)?.index,
        tokenizer(src: string) {
          const x = INLINE.exec(src);
          if (x) return { type: "math", raw: x[0], tex: x[1] } as Math;
        },
        renderer: (t) => mathHtml((t as Math).tex),
      },
      {
        name: "wiki",
        level: "inline",
        start: (src: string) => src.match(/!?\[\[/)?.index,
        tokenizer(src: string) {
          const x = wikiLink("", { start: true, empty: true }).exec(src);
          const w = x && wikiParts(x);
          if (w) return { type: "wiki", raw: x[0], ...w } as Wiki;
        },
        renderer: (t) => wikiHtml(t as Wiki),
      },
    ],
    renderer: {
      // a comment is not shown, as a browser shows none (a table's widths comment is one, pipeTable.ts); any other
      // HTML shows as text
      html: (t: Tokens.HTML | Tokens.Tag) => {
        const rest = t.text.replace(COMMENT, "");
        return rest.trim() ? esc(rest) : "";
      },
      // a to-do's box, as the editing view draws it (BlockEditor.tsx); not `disabled`, which would grey it
      checkbox: (t: Tokens.Checkbox) =>
        `<input type="checkbox" class="pm-check"${t.checked ? " checked" : ""} tabindex="-1" aria-disabled="true" aria-label="Done"> `,
      // and its item classed for it, to have no bullet (app.css says why a class)
      listitem(t: Tokens.ListItem) {
        if (!t.task) return false;
        return Renderer.prototype.listitem.call(this, t).replace("<li>", '<li class="pm-todo">');
      },
      // the heading above an algorithm says its title's level; an embedded note's heading is marked: it is no part of
      // this page's On this page (book.ts, SiteReader.tsx)
      heading(t: Tokens.Heading) {
        heading = t.depth;
        if (!flat) return false;
        return `<h${t.depth} data-embedded>${this.parser.parseInline(t.tokens)}</h${t.depth}>\n`;
      },
      // an embed's card is a block: a line that is only an embed is the card, not a paragraph round it, and a line
      // with one among its words is a block too (a <div> can't sit in a <p>: a browser would cut the <p> there)
      paragraph(t: Paragraph) {
        if (t.taken) return ""; // drawn above, as the caption of its picture
        // each token drawn once: a missing file is told once
        const drawn = t.tokens.map((x) => this.parser.parseInline([x]));
        const inner = drawn.join("");
        const [first, line, more] = said(t.tokens);
        // a picture alone, its caption the paragraph after it; or the italic line right under it, in the same paragraph
        const joined =
          !!line && !more && line.type === "em" && t.tokens.some((x) => x.type !== "em" && x.raw.includes("\n"));
        if (first && shows(first) && (!line || joined)) {
          const next = !line && t.after ? italic(t.after.tokens) : null,
            words = joined ? (line.tokens ?? []) : next,
            written = words ? { html: this.parser.parseInline(words), words: wordsOf(words) } : undefined,
            fig = figure(first, drawn[t.tokens.indexOf(first)], written);
          if (fig) {
            if (next) t.after!.taken = true;
            return `${fig}\n`;
          }
        }
        if (!inner.includes("<div")) return false;
        return said(t.tokens).length === 1 ? `${inner}\n` : `<div class="para">${inner}</div>\n`;
      },
      // a cell (a fenced block in a runtime's language): its code and its saved output, no Run; a `reference` block:
      // the app's keys, commands, settings or messages from its export file (reference.ts), where the hub gives files (not
      // the editor's embedded notes: there it stays code, as in Blocks)
      code(t: Tokens.Code) {
        if (isAlgorithm(t.lang ?? "")) {
          const number = ++algorithms,
            name = algorithmTitle(t.text).toLowerCase();
          if (name && !numbers.has(name)) numbers.set(name, number);
          return algorithmHtml(t.text, { number, level: Math.min(heading + 1, 6), link: stepLink });
        }
        const toc = toctreeInfo(t.lang ?? "");
        if (toc) {
          if (toc.hidden) return ""; // it feeds the contents, and the page lists its notes itself
          if (!flat && hub.title) return toctree(t.text);
          // in an embedded note it stays code, without the lines that name a hidden note
          if (hub.hidden) {
            t.text = t.text
              .split("\n")
              .filter((l) => !hiddenLine(l))
              .join("\n");
            if (!t.text.trim()) return "";
          }
        }
        const ref = referenceOf(t.lang);
        if (ref && !flat && hub.file) return reference(ref.kind, ref.file, t.lang ?? "", underOf.get(t) ?? 1);
        const lang = LANGS[(t.lang ?? "").trim().split(/\s/)[0].toLowerCase()];
        if (flat) return false;
        if (lang) return cellHtml(hub, lang, t.text);
        // any other language the page can colour: an example (malachite#436); the rest stays as the Markdown makes it
        const known = highlightLang(t.lang);
        if (!known) return false;
        return `<pre class="code example"><code class="language-${esc(known)}">${highlight(known, t.text)}</code></pre>\n`;
      },
      tablecell(t: Tokens.TableCell) {
        inCell = true;
        const text = this.parser.parseInline(t.tokens);
        inCell = false;
        const tag = t.header ? "th" : "td";
        return `<${tag}${t.align ? ` align="${t.align}"` : ""}>${text}</${tag}>\n`;
      },
      codespan: (t: Tokens.Codespan) => codeHtml(t.text),
      // an Obsidian callout (`> [!tip]+ Title`): its kind's icon and colour (callouts.ts); `+` or `-` makes it
      // fold (a <details>, open or closed), its title the key
      blockquote(t: Tokens.Blockquote) {
        const c = /^\[!([\w-]+)\]([+-]?)[ \t]*(.*)(?:\n|$)/.exec(t.text);
        if (!c) return false;
        const type = c[1].toLowerCase(),
          k = calloutKind(type),
          fold = c[2];
        const title = m.parseInline(c[3].trim() || type[0].toUpperCase() + type.slice(1), { async: false });
        const body = t.text.slice(c[0].length).trim()
          ? `<div class="callout-body">${m.parse(t.text.slice(c[0].length), { async: false })}</div>`
          : "";
        const head = `${icon(k.icon, "callout-icon")}<span>${title}</span>`;
        const attrs = `class="callout ${k.role}" data-callout="${esc(k.kind)}"`;
        return fold
          ? `<details ${attrs}${fold === "+" ? " open" : ""}><summary class="callout-title">${head}${icon("chevron-right", "callout-fold")}</summary>${body}</details>`
          : `<div ${attrs}><div class="callout-title">${head}</div>${body}</div>`;
      },
      link(t: Tokens.Link) {
        linked++;
        const text = this.parser.parseInline(t.tokens);
        linked--;
        // bare `name@1.11` in running text is a package and its version, not an address: one ends in letters
        if (t.raw === t.text && t.href === `mailto:${t.text}` && !/\.([a-z]+|xn--[a-z0-9-]+)$/i.test(t.text))
          return text;
        if (/^(https?:|mailto:)/i.test(t.href)) return webLink(t.href, text);
        if (isGuideHref(t.href)) {
          // the hub's own guide: a link to its page here (the export's check looks at it as at any link)
          const l = guideLink(t.href);
          if (l && (hub.platform ? PLATFORM : hub.own) === l.guide) {
            const at = resolve(`${l.page || "index"}.md`);
            if (!at) {
              miss(t.href, "link");
              return text;
            }
            return fileLink(hub, l.heading ? `${at}#${l.heading}` : at, text);
          }
          // another guide's page: a web link, as this build places that guide; the export's check looks at it. With
          // no address for it (a released build not told where the guide is) the link is its text.
          miss(t.href, "guide");
          const url = l && guideUrl(l, hub.guides);
          return url ? `<a href="${esc(url)}" target="_blank" rel="noreferrer">${text}</a>` : text;
        }
        if (/^[a-z][\w+.-]*:/i.test(t.href)) return text; // javascript:, file:, …: not a link here
        // `[x](#ports)`: a heading of this page
        if (t.href.startsWith("#")) return fileLink(hub, here, text, "wl", decoded(t.href.slice(1)) || undefined);
        const to = normal(decoded(dir + t.href));
        const file = t.href.replace(/[#?].*$/s, ""); // a heading or a query after the file: the file is checked
        const at = file ? resolve(normal(decoded(dir + file))) : undefined;
        if (file && !at) miss(t.href, "link");
        if (startKind(to) && !resolve(to)) return missLink(to, text);
        // the file resolved, with its #heading (or query) kept after it
        const dest = resolve(to) ?? (at ? at + t.href.slice(file.length) : decoded(dir + t.href));
        const note = hub.title ? /^([^#?]+)\.md(?:#(.+))?$/i.exec(dest) : null;
        const tip = note ? { words: note[2] ? `${note[1]} › ${decoded(note[2])}` : note[1] } : undefined;
        return fileLink(hub, dest, text, "wl", undefined, tip);
      },
      image(t: Tokens.Image) {
        const words = wordsOf(t.tokens);
        if (isWebAddress(t.href)) return webPicture(t.href, words, flat ? "" : "rd-media", !linked);
        if (/^[a-z][\w+.-]*:/i.test(t.href)) return esc(words);
        const p = normal(decoded(dir + t.href));
        const found = resolve(p);
        if (!found) miss(t.href, "embed");
        // a card's file or a diagram that is not in the hub's list (not written yet, or hidden): never read by its path,
        // whether Create is offered or not
        if (!found && (CARD.test(p) || startKind(p))) return missCard(p, words || p);
        if (flat || !(CARD.test(p) || mediaOf(p)))
          return found === p && mediaOf(p) === "image"
            ? pictureHtml(hub, p, words)
            : `<img src="${esc(src(p))}" alt="${esc(words)}">`;
        return embedHtml(hub, found ?? p, "", words, nested); // as Blocks draws ![](x.csv)
      },
    },
  });
  /** `html`, drawn from `md`, with each held link as it reads: a heading of the name is the link's before an
   *  algorithm is. */
  const settled = (html: string, md: string) => {
    const titles = new Set(held.length ? headings(md).map((h) => h.text.trim().toLowerCase()) : []);
    return html.replace(/\u0001(\d+)\u0001/g, (all, i: string) => {
      const link = held[Number(i)];
      if (!link) return all; // decoded from a link's %01: none of ours
      const n = titles.has(link.name) ? undefined : numbers.get(link.name);
      return n === undefined ? link.said : link.algorithm(n);
    });
  };
  const draw = (text: string, parse: (md: string) => string) => {
    algorithms = 0;
    heading = 1;
    numbers.clear();
    held.length = 0;
    const md = text.replaceAll("\u0001", ""); // a note's own would read as a held link
    return settled(parse(md), md);
  };
  const whole = (md: string) => draw(md, (t) => m.parse(t, { async: false }) as string);
  return Object.assign(whole, {
    /** A line's Markdown (a table's cell, say). */
    inline: (md: string) => draw(md, (t) => m.parseInline(t, { async: false }) as string),
  });
}

/** A note's body as HTML (its front matter left out by the caller): `renderer(hub, here, o)(body)`. */
export const renderNote = (hub: ReaderHub, here: string, body: string, o: RenderOptions = {}) =>
  renderer(hub, here, o)(body);
