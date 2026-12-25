// Inline code in a table's cell, for the renderer (render.ts) and a `reference` block's tables (reference.ts). A column is
// as wide as the longest word of its code, so `anti_windup` is never cut in two (app.css). A word with a dash is held
// whole too (`.nobreak`): a browser would break `--dry-run` after its dashes. A word too long for that (a path, a key's
// whole name) would take the width of the text beside it, so it gets places to break: after its punctuation, else
// every `WHOLE` characters. Pure, no DOM.

/** The longest word of code a table keeps whole, in characters. */
const WHOLE = 24;
const MARKS = "/\\\\._:=,;&?#@-";
const PIECES = new RegExp(`[^${MARKS}]{1,${WHOLE}}[${MARKS}]*|[${MARKS}]+`, "gu");

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The text of a cell's `<code>` as HTML. */
export const cellCode = (text: string): string =>
  text.replace(/\S+|\s+/g, (w) => {
    if (w.length > WHOLE && w.trim()) return w.match(PIECES)!.map(esc).join("<wbr>");
    return w.includes("-") ? `<span class="nobreak">${esc(w)}</span>` : esc(w);
  });
