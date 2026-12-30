// A note's slides file, `.paperboat/malachite/slides/<note id>.toml`: what holds for all of its slides (Slide
// settings…). Only the server writes it, whole, asked by the note's path, so it follows a note that is renamed or moved.
// It is in the file history like the note (history.ts). A line for each setting that isn't what a note without the file
// gets, and no file when none is.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { checkWritable, readWithin, removeWithin, writeWhole } from "@paperboatlab/ui/write-server";
import { say } from "../shared/messages.ts";
import { SLIDE_SETTINGS, SLIDE_WIDTHS, type SlideSettings } from "../shared/slides.ts";
import { type Hub, HubError } from "./hub.ts";
import { split } from "./note.ts";

export const SLIDES_DIR = ".paperboat/malachite/slides";
const HEAD = "# What holds for all of one note's slides. Written by Malachite: Slide settings…";
/** A footer is one line of a slide; no more than this is kept. */
const FOOTER_MAX = 300;
const LINE = /^\s*(ratio|background|footer|number)\s*=\s*("(?:[^"\\\n]|\\.)*"|true|false)\s*(?:#.*)?$/;

/** Each setting: whether a value is one it takes. */
const TAKES: { [K in keyof SlideSettings]: (v: unknown) => boolean } = {
  ratio: (v) => typeof v === "string" && Object.hasOwn(SLIDE_WIDTHS, v),
  background: (v) => v === "paper" || v === "mint" || v === "dark",
  footer: (v) => typeof v === "string" && v.length <= FOOTER_MAX && !/[\r\n]/.test(v),
  number: (v) => typeof v === "boolean",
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

/** The file of the note whose `id` it is: an id is a person's text, and only a plain one names a file as it stands. */
function fileOf(root: string, id: string) {
  const name = /^[\w-]{1,64}$/.test(id) ? id : createHash("sha256").update(id).digest("hex").slice(0, 32);
  return path.join(root, SLIDES_DIR, `${name}.toml`);
}

function read(root: string, file: string): SlideSettings {
  if (!fs.existsSync(file)) return SLIDE_SETTINGS;
  return parseSettings(readWithin(root, file).toString("utf8"));
}

/** The settings of the slides of the note at `rel`. */
export function slideSettings(hub: Hub, rel: string): SlideSettings {
  const { props } = split(hub.read(rel));
  return props.id ? read(hub.root, fileOf(hub.root, String(props.id))) : SLIDE_SETTINGS;
}

/** Sets what `body` names among the settings of the note at `rel`, and gives back them all. Not in a sealed note. A note
 *  without an `id` is given one. */
export function setSlideSettings(hub: Hub, rel: string, body: Record<string, unknown>): SlideSettings {
  const asked: Record<string, unknown> = {};
  for (const key of KEYS) {
    if (!(key in body)) continue;
    if (!TAKES[key](body[key])) throw new HubError(say("malachite.msg.bad-slide-setting", { key }), 400);
    asked[key] = body[key];
  }
  const file = fileOf(hub.root, hub.noteId(rel));
  const next = { ...read(hub.root, file), ...asked } as SlideSettings;
  const lines = KEYS.filter((k) => next[k] !== SLIDE_SETTINGS[k]).map((k) => `${k} = ${JSON.stringify(next[k])}`);
  if (lines.length) {
    if (fs.existsSync(file)) checkWritable(file);
    writeWhole(file, `${HEAD}\n${lines.join("\n")}\n`, { within: hub.root });
  } else if (fs.existsSync(file)) removeWithin(hub.root, file);
  hub.log("slides.updated", rel);
  return next;
}
