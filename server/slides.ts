// A note's slides file, `.paperboat/malachite/slides/<note id>.toml`: what holds for all of its slides (Slide
// settings…) and the slides a person arranged. Only the server writes it, whole, asked by the note's path, so it follows
// a note that is renamed or moved. It is in the file history like the note (history.ts). A line for each setting that
// isn't what a note without the file gets, a table for each arranged slide, and no file when there is neither.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { checkWritable, readWithin, removeWithin, writeWhole } from "@paperboatlab/ui/write-server";
import { say } from "../shared/messages.ts";
import { parse } from "../shared/noteDocument.ts";
import {
  type Arranged,
  arrangedOf,
  SLIDE,
  SLIDE_SETTINGS,
  SLIDE_WIDTHS,
  type SlideFile,
  type SlideSettings,
  slideKeys,
  takesText,
} from "../shared/slides.ts";
import { type Hub, HubError } from "./hub.ts";
import { split } from "./note.ts";

export const SLIDES_DIR = ".paperboat/malachite/slides";
const HEAD = "# What holds for all of one note's slides, and the slides arranged by hand. Written by Malachite.";
/** A footer is one line of a slide; no more than this is kept. */
const FOOTER_MAX = 300;
const LINE = /^\s*(ratio|background|footer|number|text)\s*=\s*("(?:[^"\\\n]|\\.)*"|true|false|[1-9]\d*)\s*(?:#.*)?$/;

/** Each setting: whether a value is one it takes. */
const TAKES: { [K in keyof SlideSettings]: (v: unknown) => boolean } = {
  ratio: (v) => typeof v === "string" && Object.hasOwn(SLIDE_WIDTHS, v),
  background: (v) => v === "paper" || v === "mint" || v === "dark",
  footer: (v) => typeof v === "string" && v.length <= FOOTER_MAX && !/[\r\n]/.test(v),
  number: (v) => typeof v === "boolean",
  text: takesText,
};
const KEYS = Object.keys(TAKES) as (keyof SlideSettings)[];

/** The settings a file's text says; a line that says none is passed over. */
export function parseSettings(text: string): SlideSettings {
  const out: Record<string, unknown> = { ...SLIDE_SETTINGS };
  for (const line of text.split("\n")) {
    if (line.trimStart().startsWith("[")) break;
    const m = LINE.exec(line);
    if (!m) continue;
    try {
      const value: unknown = JSON.parse(m[2]);
      if (TAKES[m[1] as keyof SlideSettings](value)) out[m[1]] = value;
    } catch {
      /* not a string JSON reads the same way: passed over */
    }
  }
  return out as SlideSettings;
}

const ARRANGED = /^\s*(number|kinds|words|places)\s*=\s*(.*?)\s*(?:#[^"\]]*)?$/;
const KINDS = /^(heading|text|card|cell)( (heading|text|card|cell))*$/;

/** Whether this is a place on a slide's grid, or `[]`, no place. */
function placed(p: unknown) {
  if (!Array.isArray(p) || (p.length && p.length !== 4) || !p.every(Number.isInteger)) return false;
  if (!p.length) return true;
  const [col, row, width, height] = p as number[];
  return col >= 0 && row >= 0 && width > 0 && height > 0 && col + width <= SLIDE.columns && row + height <= SLIDE.rows;
}

/** Whether this is an arranged slide, with a place or none for each of its blocks. */
function isArranged(a: unknown): a is Arranged {
  const { number, kinds, words, places } = (a ?? {}) as Partial<Record<keyof Arranged, unknown>>;
  return (
    Number.isInteger(number) &&
    (number as number) > 0 &&
    typeof kinds === "string" &&
    KINDS.test(kinds) &&
    typeof words === "string" &&
    /^[0-9a-f]{8}$/.test(words) &&
    Array.isArray(places) &&
    places.length === kinds.split(" ").length &&
    places.every(placed)
  );
}

/** The arranged slides a file's text keeps: each `[[slide]]` table that says a whole one. */
export function parseArranged(text: string): Arranged[] {
  const tables: Record<string, unknown>[] = [];
  let table: Record<string, unknown> | undefined;
  for (const line of text.split("\n")) {
    if (line.trimStart().startsWith("[")) {
      table = line.trim() === "[[slide]]" ? {} : undefined;
      if (table) tables.push(table);
      continue;
    }
    const m = table && ARRANGED.exec(line);
    if (!m) continue;
    try {
      table![m[1]] = JSON.parse(m[2]);
    } catch {
      /* not a value JSON reads the same way: passed over */
    }
  }
  return tables.filter(isArranged).map(({ number, kinds, words, places }) => ({ number, kinds, words, places }));
}

/** A slides file's text; "" when there is nothing to keep. */
function written(settings: SlideSettings, arranged: Arranged[]) {
  const lines = KEYS.filter((k) => settings[k] !== SLIDE_SETTINGS[k]).map(
    (k) => `${k} = ${JSON.stringify(settings[k])}\n`,
  );
  const tables = arranged.map(
    (a) =>
      `\n[[slide]]\nnumber = ${a.number}\nkinds = ${JSON.stringify(a.kinds)}\nwords = ${JSON.stringify(a.words)}\n` +
      `places = [${a.places.map((p) => `[${p.join(", ")}]`).join(", ")}]\n`,
  );
  return lines.length || tables.length ? `${HEAD}\n${lines.join("")}${tables.join("")}` : "";
}

/** The file of the note whose `id` it is: an id is a person's text, and only a plain one names a file as it stands. */
function fileOf(root: string, id: string) {
  const name = /^[\w-]{1,64}$/.test(id) ? id : createHash("sha256").update(id).digest("hex").slice(0, 32);
  return path.join(root, SLIDES_DIR, `${name}.toml`);
}

function read(root: string, file: string): { settings: SlideSettings; arranged: Arranged[] } {
  const text = fs.existsSync(file) ? readWithin(root, file).toString("utf8") : "";
  return { settings: parseSettings(text), arranged: parseArranged(text) };
}

const whole = (settings: SlideSettings, arranged: Arranged[]): SlideFile =>
  arranged.length ? { ...settings, arranged } : settings;

/** The slides file of the note at `rel`: its settings and its arranged slides. */
export function slideSettings(hub: Hub, rel: string): SlideFile {
  const { props } = split(hub.read(rel));
  if (!props.id) return SLIDE_SETTINGS;
  const { settings, arranged } = read(hub.root, fileOf(hub.root, String(props.id)));
  return whole(settings, arranged);
}

/** The arranged slides of a note once `slide` is one of them: those its slides still hold, as they are now, and it. */
function withSlide(note: string, kept: Arranged[], slide: Arranged) {
  const keys = slideKeys(parse(note)),
    at = arrangedOf(keys, [slide]).findIndex(Boolean);
  const still = arrangedOf(keys, kept).flatMap((a, i) => (a && i !== at ? [{ ...a, ...keys[i] }] : []));
  return [...still, slide].sort((a, b) => a.number - b.number);
}

/** The arranged slides of a note without what its slide `n` is found by: it arranges itself again. */
function without(note: string, kept: Arranged[], n: number) {
  const keys = slideKeys(parse(note));
  let left = kept;
  for (let a = arrangedOf(keys, left)[n - 1]; a; a = arrangedOf(keys, left)[n - 1]) left = left.filter((k) => k !== a);
  return left;
}

/** Sets what `body` names among the settings of the note at `rel`, where one slide's blocks stand (`arrange`), or that
 *  slide `unarrange` (its number) stands as it arranges itself, and gives back the file's whole. Not in a sealed note. A
 *  note without an `id` is given one. */
export function setSlideSettings(hub: Hub, rel: string, body: Record<string, unknown>): SlideFile {
  const asked: Record<string, unknown> = {};
  for (const key of KEYS) {
    if (!(key in body)) continue;
    if (!TAKES[key](body[key])) throw new HubError(say("malachite.msg.bad-slide-setting", { key }), 400);
    asked[key] = body[key];
  }
  const { arrange, unarrange } = body;
  if ("arrange" in body && !isArranged(arrange))
    throw new HubError(say("malachite.msg.bad-slide-setting", { key: "arrange" }), 400);
  if ("unarrange" in body && !(Number.isInteger(unarrange) && (unarrange as number) > 0))
    throw new HubError(say("malachite.msg.bad-slide-setting", { key: "unarrange" }), 400);
  const file = fileOf(hub.root, hub.noteId(rel));
  const was = read(hub.root, file);
  const settings = { ...was.settings, ...asked } as SlideSettings;
  const arranged = isArranged(arrange)
    ? withSlide(hub.read(rel), was.arranged, arrange)
    : unarrange
      ? without(hub.read(rel), was.arranged, unarrange as number)
      : was.arranged;
  const text = written(settings, arranged);
  if (text) {
    if (fs.existsSync(file)) checkWritable(file);
    writeWhole(file, text, { within: hub.root });
  } else if (fs.existsSync(file)) removeWithin(hub.root, file);
  hub.log("slides.updated", rel);
  return whole(settings, arranged);
}
