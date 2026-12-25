// Inline code, for the renderer (render.ts) and a `reference` block's tables (reference.ts): it breaks between its
// words, never inside a short one. A browser would cut `--dry-run` after its dashes, so a word with punctuation is held
// whole (`.nobreak`, app.css). A word too long for that (a path, a key's whole name) gets places to break: in running
// text after its slashes, so each name of a path stays whole; in a table's cell, where a column is as wide as the
// longest word of its code (`anti_windup` is never cut in two) and a long one would take the width of the text beside
// it, after its punctuation, else every `WHOLE` characters. Pure, no DOM.

/** The longest word of code a table keeps whole, in characters. */
const WHOLE = 24;
const MARKS = "/\\\\._:=,;&?#@-";
const PIECES = new RegExp(`[^${MARKS}]{1,${WHOLE}}[${MARKS}]*|[${MARKS}]+`, "gu");

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The longest word of code running text keeps whole: it still fits a phone's column. */
const IN_LINE = 32;
const held = (w: string) => `<span class="nobreak">${esc(w)}</span>`;
const whole = (w: string) => (w.length <= IN_LINE && /[^\p{L}\p{N}_]/u.test(w) ? held(w) : esc(w));

/** The text of a `<code>` in running text as HTML. A longer word may be wider than the line: what is still too wide
 *  after its slashes breaks where the stylesheet lets it. */
export const textCode = (text: string): string =>
  text.replace(/\S+|\s+/g, (w) => {
    if (!w.trim()) return esc(w);
    if (w.length <= IN_LINE) return whole(w);
    return w
      .match(/[^/\\]*[/\\]+|[^/\\]+/g)!
      .map(whole)
      .join("<wbr>");
  });

/** The text of a cell's `<code>` as HTML. */
export const cellCode = (text: string): string =>
  text.replace(/\S+|\s+/g, (w) => {
    if (w.length > WHOLE && w.trim()) return w.match(PIECES)!.map(esc).join("<wbr>");
    return w.includes("-") ? held(w) : esc(w);
  });
