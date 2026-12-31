// The hub as Malachite reader reads it, as the kit's reader takes it (@paperboatlab/ui/reader): a page's id (its hub
// path without `.md`, as the site export names its pages), the contents in the kit's shape (contents.json's), a page's
// headings with ids for On this page and `#heading` links, and a page's words for search (search.json's). Pure: the
// server's routes use it for Read mode, and the site export for its files.
import type { ReaderAccent, ReaderEntry, ReaderHeading, ReaderLink } from "@paperboatlab/ui/reader";
import { fenceAt } from "../cells.ts";
import { cells, findTables } from "../pipeTable.ts";
import { uncommented } from "./content.ts";
import { type Contents, type Entry, toctreeFence } from "./contents.ts";
import { keepingEscapes, wikiLink, wikiWords } from "../wikilink.ts";
import { itemsOf, ROLE } from "./roles.ts";
import { anchorIds, githubSlug, slug } from "./slug.ts";

export const CONTENTS_SCHEMA = "malachite-reader-contents/1";
export const SEARCH_SCHEMA = "malachite-reader-search/1";

/** A page's id: its note's hub path without `.md`. */
export const pageId = (path: string) => path.replace(/\.md$/i, "");
/** The note of a page id. */
export const pagePath = (id: string) => `${id}.md`;

/** The kit's ReaderContents (its index names the component so; this is the model's shape). */
export type ReaderContents = { root: ReaderEntry; other?: ReaderEntry[] };

export const VERSIONS_SCHEMA = "malachite-reader-versions/1";

/** What a docs build says of itself (the export's `--version`, `--unreleased`, `--site`, `--search`): the version it
 *  is, whether it is unreleased (a next build, ahead of the release: the Unreleased banner), the site's list of guides
 *  and versions (`SiteVersions`, for the picker) and the site's merged search, each a URL relative to the export's
 *  folder or whole. */
export type BookBuild = { version?: string; unreleased?: boolean; site?: string; search?: string };

/** contents.json: the contents as the kit draws them, with the hub's own title, icon (a URL), accent and links when it
 *  has them, the page it opens on when that isn't the contents' root (`start`, its id), and what the docs build says of
 *  itself. */
export type BookContents = {
  schema: typeof CONTENTS_SCHEMA;
  title?: string;
  icon?: string;
  accent?: ReaderAccent;
  links?: ReaderLink[];
  start?: string;
  contents: ReaderContents;
} & BookBuild;

/** The site's list of guides and their versions (stage 13 writes it; the export's `--site` names it): each guide with
 *  its versions, next (unreleased) and the releases newest first, then older sites, each at its URL (relative to this
 *  file, or whole). The reader finds its own guide and version by its folder's URL. */
export type SiteVersions = {
  schema: typeof VERSIONS_SCHEMA;
  guides: {
    id: string;
    name: string;
    app?: string;
    icon?: string;
    versions: { id: string; url: string; label?: string; note?: string; unreleased?: boolean }[];
  }[];
};

/** The contents in the kit's shape: the start note as the root, its chapters and sections numbered ("2.3"), and the
 *  Other pages unless the hub hides them. With no start note, the root is the hub itself (id "") and every note is
 *  an Other page. */
export function bookContents(
  c: Contents,
  o: {
    hub: string;
    title?: string;
    icon?: string;
    /** The default, Malachite's green, isn't said. */
    accent?: ReaderAccent;
    links?: ReaderLink[];
    other: "listed" | "hidden";
    build?: BookBuild;
  },
): BookContents {
  const entry = (e: Entry): ReaderEntry => ({
    id: pageId(e.path),
    title: e.title,
    path: e.path,
    number: e.number.join("."),
    ...(e.group ? { group: e.group } : {}),
    ...(e.children.length ? { kids: e.children.map(entry) } : {}),
  });
  const root: ReaderEntry = c.start
    ? { id: pageId(c.start.path), title: c.start.title, path: c.start.path, kids: c.tree.map(entry) }
    : { id: "", title: o.hub, kids: [] };
  return {
    schema: CONTENTS_SCHEMA,
    ...(o.title ? { title: o.title } : {}),
    ...(o.icon ? { icon: o.icon } : {}),
    ...(o.accent && o.accent !== "green" ? { accent: o.accent } : {}),
    ...(o.links?.length ? { links: o.links } : {}),
    ...(c.opens ? { start: pageId(c.opens) } : {}),
    ...(o.build?.version ? { version: o.build.version } : {}),
    ...(o.build?.unreleased ? { unreleased: true } : {}),
    ...(o.build?.site ? { site: o.build.site } : {}),
    ...(o.build?.search ? { search: o.build.search } : {}),
    contents: {
      root,
      ...(o.other === "listed"
        ? { other: c.other.map((n) => ({ id: pageId(n.path), title: n.title, path: n.path })) }
        : {}),
    },
  };
}

/** The pages the reader shows: those in the contents, and the Other pages unless hidden. */
export function shownPages(c: Contents, other: "listed" | "hidden"): string[] {
  return [...c.order, ...(other === "listed" ? c.other.map((n) => n.path) : [])];
}

const textOf = (html: string) =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();

export { anchorIds, githubSlug, slug };

/** A heading of the page: its id, words and level (2 to 6). */
export type Anchor = { id: string; text: string; level: number };

/** A heading of a page's HTML: its level, the mark of an embedded note's, its own id, its words. */
const HEADING = /<h([2-6])( data-embedded)?(?: id="([^"]*)")?>([\s\S]*?)<\/h\1>/g;

/** An algorithm that has a title, down to its title's heading (algorithm.ts): the title's words and the heading's level
 *  in the groups. */
const ALGORITHM =
  /<div class="algo" role="group" aria-label="Algorithm \d+: ([^"]*)">\n<h([2-6]) class="algo-title" data-line="\d+">/g;

/** A link reading as its note's title (embeds.ts), the words it was written with in the group. */
const TITLED = /<a [^>]*\bdata-tip="([^"]*)" data-titled>[\s\S]*?<\/a>/g;

/** The page's HTML with an id on each heading from `<h2>` to `<h6>` (a second "Notes" is notes-2), the h2 and h3 for
 *  On this page and links to `page#heading`, and every anchor the page has (`anchors`, any level: a help id or a link
 *  may name one). A heading that has its id keeps it (a message's section: its help id). Where GitHub's id for a
 *  heading differs from ours ("(pb#85)" is pb-85 here, pb85 there), GitHub's is an empty anchor in the heading too,
 *  and its id is in `aliases`, so a link written for GitHub lands. */
export function withHeadingIds(html: string): {
  html: string;
  headings: ReaderHeading[];
  anchors: Anchor[];
  aliases: string[];
} {
  const found = [...html.matchAll(HEADING)].map((m) => ({
    level: m[1],
    embedded: !!m[2],
    own: m[3] === undefined ? undefined : textOf(m[3]),
    text: textOf(m[4]),
    written: textOf(m[4].replace(TITLED, "$1")),
  }));
  // an id keeps the words the note wrote, as search.json's does: a link reading as its note's title changes neither
  const { ids, aliases: alias } = anchorIds(found.map((h) => ({ text: h.written, own: h.own })));
  const headings: ReaderHeading[] = [],
    anchors: Anchor[] = [];
  found.forEach((h, i) => {
    anchors.push({ id: ids[i], text: h.text, level: Number(h.level) });
    if (!h.embedded && (h.level === "2" || h.level === "3"))
      headings.push({ id: ids[i], text: h.text, level: Number(h.level) });
  });
  let i = 0;
  const taken = new Set([...ids, ...alias]);
  const out = html
    .replace(HEADING, (_m, level: string, embedded = "", own: string | undefined, inner: string) => {
      const k = i++,
        alsoAt = alias[k] ? `<span id="${alias[k]}"></span>` : "";
      return `<h${level}${embedded} id="${own ?? ids[k]}">${alsoAt}${inner}</h${level}>`;
    })
    // `page#title` lands on an algorithm too, where no heading has that name; it is none of On this page
    .replace(ALGORITHM, (start, name: string, level: string) => {
      const text = textOf(name),
        id = slug(text);
      if (taken.has(id)) return start;
      taken.add(id);
      anchors.push({ id, text, level: Number(level) });
      return `${start}<span id="${id}"></span>`;
    });
  return { html: out, headings, anchors, aliases: alias.filter(Boolean) };
}

/** A page for search: its id, title, headings and plain words. A docs build adds its `version` and the page's `url`
 *  (its file, relative to the export's folder); a site's merged search (the same schema) adds each page's `guide` and
 *  makes `url` the page's on the site (relative to the merged file, or whole). */
export type SearchPage = {
  page: string;
  title: string;
  headings: string[];
  /** The id of each heading on its page (`headings[i]` is `#ids[i]`), as the page's HTML has it; older files have none. */
  ids?: string[];
  text: string;
  guide?: string;
  version?: string;
  url?: string;
};

/** The title a page shows for a wiki link with no words of its own (`render.ts`); undefined where it shows what was
 *  typed: no page of this book. */
type TitleOf = (target: string) => string | undefined;

/** What stands for one wiki link, given the link's parts. */
type Linked = (m: string, bang: string, target: string, part?: string, label?: string) => string;
const linkWords =
  (titleOf: TitleOf): Linked =>
  (m, bang, target, part, label) => {
    const title = !bang && !label && target ? titleOf(target) : undefined;
    return title ? (part ? `${title} › ${part.slice(1)}` : title) : wikiWords(m, bang, target, part, label);
  };
/** Wiki links as the words the page shows for them. */
const linked = (s: string, titleOf: TitleOf) => s.replace(wikiLink("g", { empty: true }), linkWords(titleOf));

/** A heading's words as the page shows them: a link or a wiki link as its text, no code or emphasis marks. */
const headingWords = (raw: string, titleOf: TitleOf) =>
  keepingEscapes(linked(raw, titleOf), (s) =>
    s
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(ROLE, "")
      .replace(/[`*]/g, "")
      .trim(),
  );

/** A table's second row, or a rule: marks only, no words. */
const RULE = /^[\s>|:-]*-[\s>|:-]*$|^ {0,3}([*_])(?:[ \t]*\1){2,}[ \t]*$/;
/** The marks a line starts with: a quote's, with a callout's type; a list's, with a to-do's box (a number stays, the
 *  page shows it); a heading's. */
const QUOTE = /^(?:[ \t]*>)+[ \t]?(?:\[![\w-]+\][+-]?[ \t]*)?/;
const ITEM = /^([ \t]*)(?:[-+*]|(\d+[.)]))[ \t]+(?:\[[ xX]\](?:[ \t]+|$))?/;
const HEAD = /^ {0,3}#{1,6}(?=\s|$)/;

/** A line without the marks of its block. */
function unmarkedStart(line: string): string {
  const s = line
    .replace(QUOTE, "")
    .replace(ITEM, (_, space, number = "") => `${space}${number} `)
    .replace(QUOTE, "");
  return HEAD.test(s) ? s.replace(HEAD, "").replace(/\s+#+\s*$/, "") : s;
}

/** A run of a note's lines that the page draws together, each without its block's marks: a paragraph, a list's item, a
 *  heading, a table's row (its cells' words), or a fence's lines, which are code and stay as written. */
type Block = { at: number; lines: string[]; code?: boolean };

function blocks(lines: readonly string[]): Block[] {
  const flat = lines.map((l) => l.replace(/^ {1,3}(?=`{3}|~{3})/, "")), // a fence may be indented by up to three spaces
    tables = findTables(lines),
    out: Block[] = [];
  let open: Block | undefined; // the block the next plain line goes on
  for (let i = 0; i < lines.length; i++) {
    const fence = fenceAt(flat, i);
    if (fence) {
      // a toctree block's lines are the contents' words, not the page's
      if (!toctreeFence(flat[i])) out.push({ at: i + 1, lines: lines.slice(i + 1, fence.close), code: true });
      i = fence.close;
      open = undefined;
      continue;
    }
    const quoted = lines[i].replace(QUOTE, "");
    if (RULE.test(lines[i]) || !quoted.trim()) {
      open = undefined;
      continue;
    }
    // a `|` is a table's bar only in a table's row
    const row = quoted.trimStart().startsWith("|") || tables.some((t) => i >= t.from && i <= t.to);
    if (!open || row || ITEM.test(quoted) || HEAD.test(quoted)) out.push((open = { at: i, lines: [] }));
    open.lines.push(row ? cells(unmarkedStart(lines[i])).join(" ") : unmarkedStart(lines[i]));
    if (row || HEAD.test(quoted)) open = undefined;
  }
  return out;
}

/** What Markdown reads as it is written: a code span (its words), a formula (its TeX), a web address. An escape is
 *  matched only so that what it escapes opens none of these. */
const AS_WRITTEN = new RegExp(
  [
    /\\[!-/:-@[-`{-~]/, // an escape
    /(?:\{(kbd|menu)\})?(`+)(?!`)([\s\S]*?[^`])\2(?!`)/, // 1-3: a code span, with the role that draws it
    /\$\$([\s\S]+?)\$\$/, // 4: a formula on its own
    /(?<![\\$])\$(?![\s$])((?:\\.|[^$\\\n])+?)(?<!\s)\$(?![\d$])/, // 5: one in a line (the kit's INLINE_MATH)
    /<?(\bhttps?:\/\/[^\s<>()]*[^\s<>()?!.,:;*_~'"])>?/, // 6: a web address
  ]
    .map((r) => r.source)
    .join("|"),
  "g",
);
/** Marks that are Markdown's only as a pair round words: `2 * 3` and `my_var` keep theirs. The longer runs first, so
 *  italics round bold words are read. */
const EMPHASIS = [
  /\*\*\*(?![\s*])([\s\S]*?\S)\*\*\*/g,
  /\*\*(?![\s*])([\s\S]*?\S)\*\*/g,
  /(?<!\*)\*(?![\s*])([\s\S]*?[^\s*])\*(?!\*)/g,
  /(?<![\p{L}\p{N}_])_{1,3}(?![\s_])([\s\S]*?[^\s_])_{1,3}(?![\p{L}\p{N}_])/gu,
  /~~(?!\s)([\s\S]*?\S)~~/g,
];

/** Markdown inside a block as the words the page shows: a link as its text (a wiki link as `link` says), emphasis
 *  without its marks; code, formulas and web addresses as written; a sign that marks nothing stays. A menu path's `>`
 *  is its role's, so its items are joined by `between`. */
function inline(source: string, link: Linked, between: string): string {
  const held: string[] = [];
  const hold = (words: string) => `\ue100${held.push(words) - 1}\ue101`;
  const aside = source
    .replace(AS_WRITTEN, (m, role, ticks, code, block, tex, url) => {
      if (ticks) {
        const span = code.replace(/^[ \n]([\s\S]*)[ \n]$/, "$1");
        return hold(role === "menu" ? itemsOf(span).join(between) : span);
      }
      const words = block ?? tex ?? url;
      return words === undefined ? m : hold(words);
    })
    .replace(wikiLink("g", { empty: true }), (m, bang, target, part, label) =>
      hold(link(m, bang, target, part, label)),
    );
  let words = keepingEscapes(aside, (s) => {
    let out = s.replace(/!?\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, "$1");
    for (let before = ""; before !== out; ) {
      before = out;
      for (const marks of EMPHASIS) out = out.replace(marks, "$1");
    }
    return out;
  });
  // what was held may hold a held part in turn (code in a link's words)
  for (let before = ""; before !== words; ) {
    before = words;
    words = words.replace(/\ue100(\d+)\ue101/g, (_, i) => held[Number(i)]);
  }
  return words;
}

const spaced = (s: string) => s.replace(/\s+/g, " ").trim();

/** The line `at` of a note's lines as the page reads it, for a backlink: its wiki links stay links (an embed without
 *  its `!`), for what shows them. */
export function plainLine(lines: readonly string[], at: number): string {
  const block = blocks(lines).find((b) => at >= b.at && at < b.at + b.lines.length);
  if (!block || block.code) return spaced(lines[at]);
  // the whole block is read, as emphasis may close on another line, and the line is cut out of it
  const marked = block.lines.map((l, k) => (block.at + k === at ? `\ue102${l}\ue103` : l));
  const words = inline(marked.join("\n"), (m, bang) => m.slice(bang.length), " › "); // › as the page draws it
  return spaced(words.slice(words.indexOf("\ue102") + 1, words.indexOf("\ue103")));
}

/** search.json's entry for a note: its words without the Markdown's marks (fences, links' brackets, emphasis). */
export function searchPage(path: string, title: string, body: string, titleOf: TitleOf = () => undefined): SearchPage {
  const headings: string[] = [],
    lines = uncommented(body).split("\n"), // a comment's words are not the page's
    words: string[] = [];
  for (const block of blocks(lines)) {
    // a fence's lines are code words, but no heading
    if (block.code) words.push(...block.lines);
    else {
      const h = /^#{2,6}\s+(.*?)(?:\s+#+)?\s*$/.exec(lines[block.at]);
      if (h) headings.push(headingWords(h[1], titleOf));
      if (!/^#\s/.test(lines[block.at])) words.push(inline(block.lines.join("\n"), linkWords(titleOf), " "));
    }
  }
  const text = spaced(words.join(" "));
  return { page: pageId(path), title, headings, ids: anchorIds(headings.map((text) => ({ text }))).ids, text };
}
