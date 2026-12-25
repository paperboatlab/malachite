// The hub as Malachite reader reads it, as the kit's reader takes it (@paperboatlab/ui/reader): a page's id (its hub
// path without `.md`, as the site export names its pages), the contents in the kit's shape (contents.json's), a page's
// headings with ids for On this page and `#heading` links, and a page's words for search (search.json's). Pure: the
// server's routes use it for Read mode, and the site export for its files.
import type { ReaderAccent, ReaderEntry, ReaderHeading, ReaderLink } from "@paperboatlab/ui/reader";
import { fenceAt } from "../cells.ts";
import { uncommented } from "./content.ts";
import { type Contents, type Entry, toctreeFence } from "./contents.ts";
import { keepingEscapes, wikiLink, wikiWords } from "../wikilink.ts";
import { ROLE } from "./roles.ts";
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
  const out = html.replace(HEADING, (_m, level: string, embedded = "", own: string | undefined, inner: string) => {
    const k = i++,
      alsoAt = alias[k] ? `<span id="${alias[k]}"></span>` : "";
    return `<h${level}${embedded} id="${own ?? ids[k]}">${alsoAt}${inner}</h${level}>`;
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

/** Wiki links as the words the page shows for them. */
const linked = (s: string, titleOf: TitleOf) =>
  s.replace(wikiLink("g", { empty: true }), (m, bang, target: string, part?: string, label?: string) => {
    const title = !bang && !label && target ? titleOf(target) : undefined;
    return title ? (part ? `${title} › ${part.slice(1)}` : title) : wikiWords(m, bang, target, part, label);
  });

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
const RULE = /^[\s>|:-]*-[\s>|:-]*$/;
/** A list's mark at a line's start, and a to-do's box: the page draws them. */
const MARK = /^((?:\s*>)*\s*)(?:[-+*]|(\d+[.)]))\s+(?:\[[ xX]\](?:\s+|$))?/;
const unlisted = (line: string) => line.replace(MARK, (_, before, number = "") => `${before}${number} `);

/** Words without the Markdown's marks: a link as its text, no emphasis, code, table bars or quote marks. */
const unmarked = (words: string) =>
  keepingEscapes(words, (s) =>
    s
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      // marks of emphasis and code close up to their words ("**bold**." reads "bold."), but not those inside a word
      // (my_var); the others stand between words
      .replace(/`+|~~|\*\*+|__+|(?<![\p{L}\p{N}])[*_]|[*_](?![\p{L}\p{N}])/gu, "")
      .replace(/[#>|$]+/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );

/** One line of a note as the search reads it, for a backlink: its wiki links stay as written (an embed without its `!`),
 *  for what shows them. */
export function plainLine(line: string): string {
  const links: string[] = [];
  const held = unlisted(line).replace(wikiLink("g", { empty: true }), (m, bang: string) => {
    links.push(m.slice(bang.length));
    return `\ue100${links.length - 1}\ue101`;
  });
  return unmarked(held.replace(ROLE, "")).replace(/\ue100(\d+)\ue101/g, (_, i) => links[Number(i)]);
}

/** search.json's entry for a note: its words without the Markdown's marks (fences, links' brackets, emphasis). */
export function searchPage(path: string, title: string, body: string, titleOf: TitleOf = () => undefined): SearchPage {
  const headings: string[] = [];
  const lines = uncommented(body).split("\n"), // a comment's words are not the page's
    flat = lines.map((l) => l.replace(/^ {1,3}(?=`{3}|~{3})/, "")), // a fence may be indented by up to three spaces
    words: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const fence = fenceAt(flat, i);
    if (fence) {
      // its lines are code words, but no heading; a toctree block's are the contents' words, not the page's
      if (!toctreeFence(flat[i])) for (const l of lines.slice(i + 1, fence.close)) words.push(l);
      i = fence.close;
      continue;
    }
    const h = /^#{2,6}\s+(.*?)(?:\s+#+)?\s*$/.exec(lines[i]);
    if (h) headings.push(headingWords(h[1], titleOf));
    if (!/^#\s/.test(lines[i]) && !RULE.test(lines[i])) words.push(unlisted(lines[i]));
  }
  // a role's markup is no word of the page: its keys are
  const text = unmarked(linked(words.join(" ").replace(ROLE, ""), titleOf));
  return { page: pageId(path), title, headings, ids: anchorIds(headings.map((text) => ({ text }))).ids, text };
}
