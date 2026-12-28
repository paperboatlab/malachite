// How Malachite reader shows a hub: `.paperboat/reader.toml`, eight keys (title, icon, accent, start, other_pages, margin,
// on_this_page, hidden), set from Settings › Hub › Reader, and by hand the bar's `[[links]]` and `shots_scale` (how many
// pixels a screenshot has for each one it is drawn on). A hub without the file reads with the defaults; a key that is wrong reads as its default, and `wrong` says why (the pane shows it). Read and changed with
// the TOML subset hubToml.ts uses: top-level `key = "value"` lines, each changed in its place, so the rest of the file
// (comments, keys Malachite doesn't know, tables) stays as written; a key set back to its default goes.
import fs from "node:fs";
import path from "node:path";
import { checkWritable, readWithin, removeWithin, WriteError, writeWhole } from "@paperboatlab/ui/write-server";
import { type Hub, HubError } from "./hub.ts";
import { valueEnd } from "./hubToml.ts";
import { kitIcons } from "./icons.ts";
import { type Said, say } from "../shared/messages.ts";
import { hiddenEntry } from "../shared/reader/hidden.ts";
import type { ReaderConf, ReaderKey } from "../shared/types.ts";

export const READER_KEYS: readonly ReaderKey[] = [
  "title",
  "icon",
  "accent",
  "start",
  "other_pages",
  "margin",
  "on_this_page",
  "hidden",
];
/** Each key's default, as the file would write it ("" is no value: the reader's own title, Malachite's mark). */
export const READER_DEFAULTS: Record<ReaderKey, string> = {
  title: "",
  icon: "",
  accent: "green",
  start: "index.md",
  other_pages: "listed",
  margin: "normal",
  on_this_page: "shown",
  hidden: "[]", // a list of paths: its value is the list as JSON text, `["assets","diagrams/*.svg"]`
};
export const READER_TITLE = "Malachite reader";
/** The kit's `READER_ACCENTS` by name, named here as the margins below are. */
export const ACCENTS: readonly ReaderConf["accent"][] = ["vermilion", "blue", "purple", "green", "slate"];
/** The bar has room for three links, in a narrow window too. */
const MAX_LINKS = 3;
const OTHER_PAGES = ["listed", "hidden"];
const ON_THIS_PAGE = ["shown", "hidden"];
const MARGINS: readonly ReaderConf["margin"][] = ["zen", "normal", "fill"];
/** The margin presets, as the kit's `READER_MARGINS` (`@paperboatlab/ui/reader`) gives them: the column's width and
 *  the gutter beside it. The server can't import the kit's reader (its TypeScript is for the page's bundle), so the
 *  three presets are named here; the page's settings (`malachite.margin`) and the Reader's prop use the kit's. */
export const READER_MARGINS: Record<ReaderConf["margin"], { max: string; padX: string }> = {
  zen: { max: "580px", padX: "24px" },
  normal: { max: "760px", padX: "24px" },
  fill: { max: "100%", padX: "24px" },
};
/** The margin a value stands for (malachite#397): the preset it names, or the default (`normal`) for anything else. */
export const readerMargin = (value: unknown): ReaderConf["margin"] =>
  MARGINS.includes(value as ReaderConf["margin"]) ? (value as ReaderConf["margin"]) : "normal";
const PICTURE = /\.(png|jpe?g|gif|webp|svg)$/i;
const HEAD = "# How Malachite reader shows this hub. Set from Settings › Hub › Reader.";
/** Whether a line is that comment, as this Malachite or an earlier one wrote it. */
const isHead = (line: string) => line.startsWith("# How Malachite reader shows this hub.");

export const readerFile = (root: string) => path.join(root, ".paperboat", "reader.toml");

/** The text of the hub's reader.toml, "" when it has none. Read as it is written, inside the hub: a link to somewhere
 *  else is refused. */
function checkedText(root: string): string {
  try {
    return readWithin(root, readerFile(root)).toString("utf8");
  } catch (e) {
    if (e instanceof WriteError && e.status === 404) return "";
    throw e;
  }
}
/** The same for what only shows the settings: "" for a file that can't be read. */
export function readerText(root: string): string {
  try {
    return checkedText(root);
  } catch {
    return "";
  }
}

type Line = { line: number; last: number; key: string; prefix: string; value: string; rest: string };
const KEY = /^(\s*(?:"([\w-]+)"|([\w-]+))\s*=\s*)(.*)$/;

/** Where the array that opens at `lines[i]`, column `col`, closes: its text from the `[` to the `]` (comments and line
 *  breaks as written) and the line it ends on, with what follows the `]` on that line; null when it isn't closed. */
function arrayAt(lines: string[], i: number, col: number): { text: string; last: number; rest: string } | null {
  let depth = 0,
    quote = "",
    text = "";
  for (let j = i; j < lines.length; j++) {
    const l = lines[j];
    for (let k = j === i ? col : 0; k < l.length; k++) {
      const c = l[k];
      text += c;
      if (quote) {
        if (c === "\\" && quote === '"') text += l[++k] ?? "";
        else if (c === quote) quote = "";
      } else if (c === '"' || c === "'") quote = c;
      else if (c === "#") {
        text += l.slice(k + 1);
        break;
      } else if (c === "[") depth++;
      else if (c === "]" && --depth === 0) {
        const after = l.slice(k + 1);
        return { text, last: j, rest: after };
      }
    }
    if (quote) return null; // a string doesn't run over a line
    text += "\n";
  }
  return null;
}

/** The top-level `key = value` lines (before the first table), each key's first. A list may run over several lines
 *  (`last` is where it ends). */
function linesOf(lines: string[]): { keys: Map<string, Line>; end: number } {
  const keys = new Map<string, Line>();
  let end = lines.length;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\[/.test(lines[i])) {
      end = i;
      break;
    }
    const m = KEY.exec(lines[i]);
    if (!m) continue;
    const key = m[2] ?? m[3],
      at = valueEnd(m[4]);
    if (m[4].trimStart().startsWith("[") && at <= 0) {
      const a = arrayAt(lines, i, lines[i].length - m[4].length + (m[4].length - m[4].trimStart().length));
      if (a && !keys.has(key)) keys.set(key, { line: i, last: a.last, key, prefix: m[1], value: a.text, rest: a.rest });
      if (a) i = a.last;
      continue;
    }
    if (keys.has(key) || at <= 0) continue;
    keys.set(key, { line: i, last: i, key, prefix: m[1], value: m[4].slice(0, at), rest: m[4].slice(at) });
  }
  return { keys, end };
}

/** A TOML string's text: basic (`"…"`, JSON's escapes and \U) or literal (`'…'`); null for anything else. */
function stringOf(value: string): string | null {
  if (/^'[^'\n]*'$/.test(value)) return value.slice(1, -1);
  if (!/^".*"$/.test(value)) return null;
  try {
    return JSON.parse(value.replace(/\\U([0-9a-fA-F]{8})/g, (_m, h) => String.fromCodePoint(parseInt(h, 16))));
  } catch {
    return null;
  }
}

/** A TOML list of strings (`["a", 'b']`, over several lines, with comments and a closing comma); null for anything
 *  else. */
function listOf(value: string): string[] | null {
  const inner = /^\[([\s\S]*)\]$/.exec(value.trim())?.[1];
  if (inner === undefined) return null;
  const out: string[] = [];
  let rest = inner.replace(/^(?:\s|#[^\n]*)+/, "");
  while (rest) {
    const m = /^("(?:[^"\\\n]|\\.)*"|'[^'\n]*')/.exec(rest);
    if (!m) return null;
    const s = stringOf(m[1]);
    if (s === null) return null;
    out.push(s);
    rest = rest.slice(m[1].length).replace(/^(?:\s|#[^\n]*)+/, "");
    if (!rest) break;
    if (rest[0] !== ",") return null;
    rest = rest.slice(1).replace(/^(?:\s|#[^\n]*)+/, "");
  }
  return out;
}

/** Each key as the file writes it ("" when it isn't there), or null for one that isn't a string (`hidden`: a list of
 *  them, as JSON text). */
export function readerValues(text: string): Record<ReaderKey, string | null> {
  const { keys } = linesOf(text.split("\n"));
  return Object.fromEntries(
    READER_KEYS.map((k) => {
      const l = keys.get(k);
      if (k === "hidden") {
        const list = l ? listOf(l.value) : [];
        return [k, !l ? "" : list ? JSON.stringify(list) : null];
      }
      return [k, l ? stringOf(l.value) : ""];
    }),
  ) as Record<ReaderKey, string | null>;
}

/** reader.toml's text with `key = value` in its place, else after the last top-level key; without the key when
 *  `value` is its default. null: the file would hold nothing but its first comment (it goes). */
export function withReaderKey(text: string, key: ReaderKey, value: string): string | null {
  const lines = text ? text.replace(/\n$/, "").split("\n") : [HEAD],
    { keys, end } = linesOf(lines),
    l = keys.get(key);
  // a list is written on one line, `["a", "b"]`; `value` is its JSON text
  const toml =
    key === "hidden"
      ? `[${(JSON.parse(value) as string[]).map((x) => JSON.stringify(x)).join(", ")}]`
      : JSON.stringify(value);
  if (value === READER_DEFAULTS[key]) {
    if (l) lines.splice(l.line, l.last - l.line + 1);
  } else if (l) lines.splice(l.line, l.last - l.line + 1, l.prefix + toml + l.rest);
  else {
    let after = end - 1;
    // the comment over the first table stays with it
    if (end < lines.length) while (after >= 0 && /^\s*#/.test(lines[after]) && !isHead(lines[after])) after--;
    while (after >= 0 && !lines[after].trim()) after--;
    lines.splice(after + 1, 0, `${key} = ${toml}`);
  }
  if (lines.every((x) => !x.trim() || isHead(x))) return null;
  return lines.join("\n") + "\n";
}

/** A JPEG's EXIF segment (after `Exif\0\0`) turns it a quarter (orientation 5 to 8): a browser shows it that way. */
function turned(t: Buffer): boolean {
  const le = t.toString("latin1", 0, 2) === "II",
    u16 = (at: number) => (at + 2 > t.length ? 0 : le ? t.readUInt16LE(at) : t.readUInt16BE(at));
  if (t.length < 8) return false;
  const ifd = le ? t.readUInt32LE(4) : t.readUInt32BE(4);
  for (let i = 0, n = u16(ifd); i < n; i++) if (u16(ifd + 2 + 12 * i) === 0x0112) return u16(ifd + 10 + 12 * i) >= 5;
  return false;
}

/** A picture's size as it is shown, from its first bytes: PNG, JPEG, GIF, WebP, SVG (its width and height, else its
 *  viewBox; with `own` only the first, and 0 by 0 for a drawing that says neither: it takes the room it gets). */
export function pictureSize(b: Buffer, own = false): { width: number; height: number } | null {
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47)
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.length >= 10 && b.toString("latin1", 0, 3) === "GIF")
    return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  if (b.length >= 30 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    const kind = b.toString("latin1", 12, 16);
    if (kind === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (kind === "VP8L") {
      const n = b.readUInt32LE(21);
      return { width: (n & 0x3fff) + 1, height: ((n >> 14) & 0x3fff) + 1 };
    }
    if (kind === "VP8X") return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
    return null;
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let side = false;
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1],
        next = i + 2 + b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        const w = b.readUInt16BE(i + 7),
          h = b.readUInt16BE(i + 5);
        return side ? { width: h, height: w } : { width: w, height: h };
      }
      if (m === 0xe1 && b.toString("latin1", i + 4, i + 10) === "Exif\0\0") side = turned(b.subarray(i + 10, next));
      i = next;
    }
    return null;
  }
  const svg = /<svg\b[^>]*>/i.exec(b.toString("utf8"));
  if (!svg) return null;
  const attr = (n: string) => new RegExp(`\\s${n}\\s*=\\s*["']\\s*([\\d.]+)(?:px)?\\s*["']`, "i").exec(svg[0])?.[1];
  const w = attr("width"),
    h = attr("height");
  if (w && h) return { width: Number(w), height: Number(h) };
  const box = /\sviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(svg[0]);
  if (!box) return null;
  if (!own) return { width: Number(box[1]), height: Number(box[2]) };
  // a width alone, or lengths in another unit ("4cm"), are still a size; a percentage is none
  return /\s(width|height)\s*=\s*["']\s*[\d.]+\s*[a-z]*\s*["']/i.test(svg[0]) ? null : { width: 0, height: 0 };
}

/** A picture's size (`pictureSize`), read from the first 64 kB of the file: its path, or the file already open. */
export function pictureSizeOf(file: string | number, own = false): { width: number; height: number } | null {
  const fd = typeof file === "number" ? file : fs.openSync(file, "r");
  try {
    const b = Buffer.alloc(64 * 1024);
    return pictureSize(b.subarray(0, fs.readSync(fd, b, 0, b.length, 0)), own);
  } finally {
    if (typeof file !== "number") fs.closeSync(fd);
  }
}

/** The `[[links]]` of reader.toml, each its keys as written (null: not text). */
function linkTables(text: string): Map<string, string | null>[] {
  const out: Map<string, string | null>[] = [];
  let table: Map<string, string | null> | null = null;
  for (const l of text.split("\n")) {
    if (/^\s*\[/.test(l)) {
      table = /^\s*\[\[\s*links\s*\]\]\s*(#.*)?$/.test(l) ? new Map() : null;
      if (table) out.push(table);
      continue;
    }
    const m = table && KEY.exec(l);
    if (!table || !m) continue;
    const key = m[2] ?? m[3],
      at = valueEnd(m[4]);
    if (!table.has(key)) table.set(key, at > 0 ? stringOf(m[4].slice(0, at)) : null);
  }
  return out;
}

/** The keys that are the whole file's: under a `[[links]]` line they are the link's, which has no such key. */
const OWN_KEYS = [...READER_KEYS, "shots_scale", "platform"].filter((k) => k !== "title" && k !== "icon");

/** The bar's links: those with a title, an icon of the kit's and an address a browser opens elsewhere, the first three;
 *  why each of the others is left out, and which settings of the reader stand under a link, where they do nothing. */
export function readerLinks(text: string): Pick<ReaderConf, "links" | "wrongLinks"> {
  const links: ReaderConf["links"] = [],
    wrongLinks: Said[] = [];
  for (const [i, t] of linkTables(text).entries()) {
    const [title = "", icon = "", url = ""] = ["title", "icon", "url"].map((k) => t.get(k)?.trim());
    if (!title) wrongLinks.push(say("malachite.msg.reader-link-title", { number: i + 1 }));
    else if (!Object.hasOwn(kitIcons(), icon))
      wrongLinks.push(say("malachite.msg.reader-link-icon", { title, icon: icon || "none" }));
    else if (!/^(https?:\/\/|mailto:)/i.test(url) || !URL.canParse(url))
      wrongLinks.push(say("malachite.msg.reader-link-url", { title, url: url || "none" }));
    else links.push({ title, icon: icon as ReaderConf["links"][number]["icon"], url });
  }
  for (const l of links.splice(MAX_LINKS)) wrongLinks.push(say("malachite.msg.reader-links-many", { title: l.title }));
  for (const key of OWN_KEYS)
    if (linkTables(text).some((t) => t.has(key))) wrongLinks.push(say("malachite.msg.reader-key-below-links", { key }));
  return { links, wrongLinks };
}

/** Whether reader.toml says `platform = true`: the hub is the platform guide (not a pane's key: written by hand, and
 *  kept as written by every change of the others). */
export function platformIn(text: string): boolean {
  const l = linesOf(text.split("\n")).keys.get("platform");
  return !!l && l.value.trim() === "true";
}

/** How many pixels the pictures in `shots/` and `screenshots/` have for each one they are drawn on (`shots_scale`, written by hand, and kept
 *  as written by every change of the others): 1 without the key, and for a value that is no number from 1 to 4. */
export function shotsScale(text: string): { scale: number; wrong?: Said } {
  const l = linesOf(text.split("\n")).keys.get("shots_scale");
  if (!l) return { scale: 1 };
  const scale = Number(l.value);
  if (scale >= 1 && scale <= 4) return { scale };
  return { scale: 1, wrong: say("malachite.msg.reader-shots-scale", { value: l.value.replace(/\s+/g, " ") }) };
}

/** The hub's reader settings: each key as written, what the reader shows, and why a key reads as its default.
 *  `notes`: the hub's notes, for the first by path when `start` isn't one. */
export function readerConf(hub: Hub, notes: string[]): ReaderConf {
  const text = readerText(hub.root), // no file: the defaults
    read = readerValues(text),
    wrong: ReaderConf["wrong"] = {};
  const written = Object.fromEntries(READER_KEYS.map((k) => [k, read[k] ?? ""])) as Record<ReaderKey, string>;
  for (const k of READER_KEYS)
    if (read[k] === null && k !== "hidden")
      wrong[k] = say("malachite.msg.reader-not-text", { key: k, default: READER_DEFAULTS[k] });
  const title = written.title.trim();

  let icon: string | null = null;
  if (written.icon) {
    const at = inHub(hub, written.icon);
    let size: { width: number; height: number } | null = null;
    try {
      size = pictureSizeOf(at ?? "");
    } catch {
      wrong.icon = say("malachite.msg.reader-icon-missing", { icon: written.icon });
    }
    if (!wrong.icon && (!size || !PICTURE.test(written.icon)))
      wrong.icon = say("malachite.msg.reader-icon-not-picture", { icon: written.icon });
    else if (size && size.width !== size.height)
      wrong.icon = say("malachite.msg.reader-icon-not-square", {
        icon: written.icon,
        width: Math.round(size.width),
        height: Math.round(size.height),
      });
    if (!wrong.icon) icon = written.icon;
  }

  let accent = written.accent || READER_DEFAULTS.accent;
  if (!(ACCENTS as readonly string[]).includes(accent)) {
    wrong.accent = say("malachite.msg.reader-accent", { value: accent });
    accent = READER_DEFAULTS.accent;
  }

  const want = written.start || READER_DEFAULTS.start,
    sorted = notes.filter((n) => n.endsWith(".md")).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  let start = want;
  const at = inHub(hub, want);
  if (!want.endsWith(".md") || !at || !fs.existsSync(at) || !fs.statSync(at).isFile()) {
    start = sorted[0] ?? "";
    wrong.start = say("malachite.msg.reader-start-missing", { start: want, first: start || "no note" });
  }

  let other = written.other_pages || READER_DEFAULTS.other_pages;
  if (!OTHER_PAGES.includes(other)) {
    wrong.other_pages = say("malachite.msg.reader-other-pages", { value: other });
    other = READER_DEFAULTS.other_pages;
  }
  let onPage = written.on_this_page || READER_DEFAULTS.on_this_page;
  if (!ON_THIS_PAGE.includes(onPage)) {
    wrong.on_this_page = say("malachite.msg.reader-on-this-page", { value: onPage });
    onPage = READER_DEFAULTS.on_this_page;
  }
  // hidden: the paths as written; one that is no path is left out, and the pane says so
  let hidden: string[] = [];
  if (read.hidden !== null) {
    const entries: string[] = read.hidden ? JSON.parse(read.hidden) : [];
    const kept = entries.map(hiddenEntry);
    hidden = [...new Set(kept.filter((e): e is string => e !== null))];
    const bad = entries.find((_e, i) => kept[i] === null);
    if (bad !== undefined) wrong.hidden = say("malachite.msg.reader-hidden-path", { path: bad });
  } else {
    const value = linesOf(text.split("\n")).keys.get("hidden")!.value.replace(/\s+/g, " ");
    wrong.hidden = say("malachite.msg.reader-hidden", { value });
  }
  if (written.margin && !(MARGINS as readonly string[]).includes(written.margin))
    wrong.margin = say("malachite.msg.reader-margin", { value: written.margin });
  const shots = shotsScale(text);
  if (shots.wrong) wrong.shots_scale = shots.wrong;
  return {
    platform: platformIn(text),
    title: title || READER_TITLE,
    own: !!title,
    icon,
    accent: accent as ReaderConf["accent"],
    ...readerLinks(text),
    start,
    other_pages: other as ReaderConf["other_pages"],
    margin: readerMargin(written.margin),
    on_this_page: onPage as ReaderConf["on_this_page"],
    hidden,
    shots_scale: shots.scale,
    written,
    wrong,
  };
}

/** The guide a hub is, for a `pb:` link into it: the platform's when reader.toml says so (`platform = true`), else its
 *  name's first word in lower case ("Julix docs" is `julix`); "" when the name gives none, or gives "paperboat" (only
 *  the platform guide is that). */
export function ownGuide(hub: Hub): string {
  if (platformIn(readerText(hub.root))) return "paperboat";
  const w = hub.name.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  return /^[a-z][a-z\d-]*$/.test(w) && w !== "paperboat" ? w : "";
}

/** A hub path's file, or null when it leaves the hub or is in its own folder. */
function inHub(hub: Hub, rel: string): string | null {
  try {
    const abs = hub.resolve(rel),
      r = hub.rel(abs);
    return r === ".paperboat" || r.startsWith(".paperboat/") ? null : abs;
  } catch {
    return null;
  }
}

/** A `hidden` value from Settings: a JSON list of paths, or paths split by commas
 *  (a glob's own commas can't be written there: use the list); each from the hub's root, once; as JSON text. A path
 *  that is none (empty, absolute, climbing out of the hub) is refused with words. */
function hiddenValue(v: string): string {
  let list: unknown;
  if (v.startsWith("[")) {
    try {
      list = JSON.parse(v);
    } catch {
      list = null;
    }
    if (!Array.isArray(list) || list.some((x) => typeof x !== "string"))
      throw new HubError(say("malachite.msg.reader-hidden", { value: v }));
  } else list = v ? v.split(",") : [];
  const out: string[] = [];
  for (const raw of list as string[]) {
    if (!raw.trim()) continue;
    const e = hiddenEntry(raw);
    if (e === null) throw new HubError(say("malachite.msg.reader-hidden-path", { path: raw.trim() }));
    if (!out.includes(e)) out.push(e);
  }
  return JSON.stringify(out);
}

/** One key changed (Settings › Hub › Reader): checked, written in its place, logged. */
export function setReader(hub: Hub, key: string, value: string) {
  hub.writable();
  if (!(READER_KEYS as readonly string[]).includes(key))
    throw new HubError(say("malachite.msg.not-a-reader-setting", { key }));
  const k = key as ReaderKey;
  let v = value.trim();
  if (/[\n\r]/.test(v)) throw new HubError(say("malachite.msg.reader-one-line", { key }));
  if (k === "accent" && !v) v = READER_DEFAULTS.accent;
  if (k === "accent" && !(ACCENTS as readonly string[]).includes(v))
    throw new HubError(say("malachite.msg.reader-accent", { value: v }));
  if (k === "other_pages" && !OTHER_PAGES.includes(v || "listed"))
    throw new HubError(say("malachite.msg.reader-other-pages", { value: v }));
  if (k === "other_pages" && !v) v = READER_DEFAULTS.other_pages;
  if (k === "on_this_page" && !ON_THIS_PAGE.includes(v || "shown"))
    throw new HubError(say("malachite.msg.reader-on-this-page", { value: v }));
  if (k === "on_this_page" && !v) v = READER_DEFAULTS.on_this_page;
  if (k === "hidden") v = hiddenValue(v);
  if (k === "margin") v = readerMargin(v); // Zen, Normal or Fill: anything else is the default (and leaves the file)
  if (k === "start" && !v) v = READER_DEFAULTS.start;
  if ((k === "icon" || k === "start") && v) v = hub.rel(hub.resolve(v)); // in the hub, as a hub path
  const file = readerFile(hub.root),
    was = checkedText(hub.root);
  const from = readerValues(was)[k];
  if (from === v || (from === "" && v === READER_DEFAULTS[k])) return;
  const now = withReaderKey(was, k, v);
  if (now === null) {
    checkWritable(file);
    removeWithin(hub.root, file);
  } else writeWhole(file, now, { within: hub.root });
  hub.log("hub.reader", undefined, { key: k, from: from || READER_DEFAULTS[k], to: v });
}
