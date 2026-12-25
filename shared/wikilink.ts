// A `[[wikilink]]` as the note's text writes it: `[[target]]`, `[[target#part]]`, `[[target|label]]`, `![[embed]]`.
// In a table cell the bar of the label is escaped as the table needs, `[[target\|label]]`: the backslash belongs to the
// bar, not to the target. A target that is a web address (`[[https://…]]`) is no hub file, and all of it up to the bar
// is the address, its `#fragment` too. Every place that reads links from a note's text builds its pattern here.

/** How a web address starts: http or https, in any case. */
const SCHEME = String.raw`[Hh][Tt][Tt][Pp][Ss]?://`;
const WEB_START = new RegExp(`^\\s*${SCHEME}`);
/** A web address as a target: no `]` or `|`, and no backslash that escapes the bar after it. */
const WEB = String.raw`\s*${SCHEME}(?:[^\]|\\]|\\(?!\|))*`;
/** A hub target: no `]`, `|` or `#`, and no backslash that escapes the bar after it. */
const TARGET = String.raw`(?:[^\]|#\\]|\\(?!\|))`;
/** What follows the target and the bar: the `#part`. */
const PART = String.raw`#(?:[^\]|\\]|\\(?!\|))*`;
/** The bar before the label, escaped or not. */
const BAR = String.raw`\\?\|`;

/** Whether a link's or an embed's target is a web address. Nothing about hub files is asked of one (no lookup, no
 *  missing mark, no backlink, no rewrite): every reader of links asks this first. */
export const isWebAddress = (target: string) => WEB_START.test(target);
/** A typed address as a link can hold it, what would end the link (`]`, `|`) encoded; null: no web address. */
export const linkAddress = (typed: string) =>
  isWebAddress(typed) ? typed.trim().replace(/\]/g, "%5D").replace(/\|/g, "%7C") : null;
/** A web link's words: its label, else the address. */
export const webWords = (address: string, label?: string) => label?.trim() || address.trim();
/** A link's words in turn: plain, what stood between backticks (code), plain… The reader and the editing view draw
 *  every second one as code. */
export const codeParts = (words: string) => words.split(/`([^`]+)`/);

/** A backslash before a punctuation mark, which Markdown reads as the mark itself; in code it is a backslash. */
const ESCAPED = /(`+)([\s\S]*?)\1|\\([!-/:-@[-`{-~])/g;
const escaped = (s: string, as: (mark: string) => string) =>
  s.replace(ESCAPED, (all, ticks, _code, mark) => (ticks ? all : as(mark)));
/** Markdown's source as words, as far as its escapes go. */
export const unescaped = (s: string) => escaped(s, (mark) => mark);
/** A heading's source as a title's words: `unescaped`, and of inline code what stands between its backticks. */
export const titleWords = (s: string) =>
  s.replace(ESCAPED, (_, ticks, code, mark) => (ticks ? code.replace(/^ (.*) $/, "$1") : mark));
/** `s` through `clean`, which takes Markdown's marks off: an escaped one is none, and comes out as itself. */
export const keepingEscapes = (s: string, clean: (s: string) => string) =>
  clean(escaped(s, (mark) => String.fromCharCode(0xe000 + mark.charCodeAt(0)))).replace(/[\ue000-\ue07f]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0xe000),
  );

/** The pattern of one link, its groups: 1 the `!` of an embed (or none), 2 the target (a web address whole), 3 the
 *  `#part` (with its `#`), 4 the label. `bang`: the first group's pattern (`!?`, or `!` for an embed only); `empty`: a
 *  target may be empty; `start`, `end`: the link is all the text there is, or its start. */
export function wikiLink(
  flags = "",
  o: { bang?: string; empty?: boolean; start?: boolean; end?: boolean } = {},
): RegExp {
  return new RegExp(
    `${o.start ? "^" : ""}(${o.bang ?? "!?"})\\[\\[(${WEB}|${TARGET}${o.empty ? "*" : "+"})(${PART})?(?:${BAR}([^\\]]*))?\\]\\]${o.end ? "$" : ""}`,
    flags,
  );
}

/** What a link's match (`wikiLink`'s groups) says, or null for brackets that are no link. `#part`: a heading, a flow's
 *  group; a link names it in its words (`x.psf › Spin`), an embed draws only it. `[[#Ports]]`, with no target, is a link
 *  to a heading of this page; an embed with neither is as written. */
export function wikiParts(x: RegExpExecArray) {
  const target = x[2].trim(),
    part = (x[3] ?? "").slice(1).trim();
  if (!target && (!part || x[1])) return null;
  return {
    embed: x[1] === "!",
    target,
    part,
    words: (x[4] ?? "").trim(), // what an embed says of itself: a picture's caption and alternative text
    label: isWebAddress(x[2])
      ? webWords(x[2], x[4])
      : (x[4] ?? (part ? (target ? `${target} › ${part}` : part) : x[2])).trim(),
  };
}

/** A link's words where a note's text is read as words (a heading, the search, a group's caption), for `replace` with
 *  `wikiLink(…, { empty: true })`: its label, else its target, else (`[[#Ports]]`) the heading it names. */
export const wikiWords = (_m: string, _bang: string, target: string, part?: string, label?: string) =>
  isWebAddress(target) ? webWords(target, label) : (label ?? (target || (part ?? "").slice(1)));
