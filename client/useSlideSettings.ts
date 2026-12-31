// A note's slides file (server/slides.ts), its settings and its arranged slides: read as the note with slides shows,
// and again when a slides file changes, whoever changed it. A change shows at once; the footer's words are sent once the
// typing pauses, and what still waits goes with the note it was typed for. A block moved or resized by hand, and
// "Arrange by itself", are steps of the window's undo, the one history views and icons are steps of.
import type { FileStep } from "@paperboatlab/ui/files";
import { useEffect, useRef, useState } from "react";
import { type Arranged, SLIDE_SETTINGS, type SlideFile, type SlideKey, type SlideSettings } from "../shared/slides.ts";
import { api, listen } from "./api.ts";

/** How long the footer waits for the next key. */
const PAUSE = 400;
/** The right click's line, and its step's name ("Undo Arrange by itself"). */
export const ARRANGE_STEP = "Arrange by itself";
/** How a block was arranged by hand. `run`: the same object for each arrow-key press of a row of them. */
export type Move = { what: "move" | "resize"; run?: object };
const STEPS = [ARRANGE_STEP, "move of a block", "resize of a block"];
/** Whether Undo's or Redo's words name a step of the slides: Ctrl Z on a slide takes back these alone. */
export const isSlideStep = (words: string | undefined) =>
  STEPS.some((s) => words === `Undo ${s}` || words === `Redo ${s}`);

/** Puts a slide of the note at `path` from where a step left its blocks (`from`) to where it found them, or back
 *  (`to`); none: the slide arranges itself. Not over what was arranged since. */
async function putBack(path: string, slide: SlideKey, from: number[][] | undefined, to: number[][] | undefined) {
  const all = (await api.slides(path)).arranged ?? [];
  const same = all.filter((a) => a.kinds === slide.kinds);
  const now = same.find((a) => a.words === slide.words) ?? same.find((a) => a.number === slide.number);
  if (JSON.stringify(now?.places) !== JSON.stringify(from))
    throw Object.assign(new Error("the slide was arranged again since"), { reason: "missing" });
  const { number, kinds, words } = now ?? slide;
  await api.setSlides(path, to ? { arrange: { number, kinds, words, places: to } } : { unarrange: number });
}

export function useSlideSettings(
  path: string | undefined,
  fail: (e: Error) => void,
  /** `quiet`: with no toast of its own. */
  step: (s: FileStep, quiet?: boolean) => void,
) {
  const [known, setKnown] = useState<{ path: string | undefined; settings: SlideFile }>({
    path,
    settings: SLIDE_SETTINGS,
  });
  const [changed, setChanged] = useState(0);
  const waiting = useRef<{ path: string; set: Partial<SlideSettings>; late?: number }>(null);
  // what is read while a change is on its way says what was before it: passed over
  const writing = useRef(0);
  // the changes are sent one after the other, in the order they were made
  const sent = useRef(Promise.resolve());
  useEffect(() => listen((e) => void (e.type === "slides" && setChanged((n) => n + 1))), []);
  useEffect(() => {
    if (!path) return;
    let gone = false;
    api.slides(path).then((settings) => {
      if (!gone && !waiting.current && !writing.current) setKnown({ path, settings });
    }, fail);
    return () => {
      gone = true;
    };
  }, [path, changed]);
  const post = (to: string, body: Parameters<typeof api.setSlides>[1], written?: () => void) => {
    writing.current++;
    sent.current = sent.current
      .then(() => api.setSlides(to, body))
      .then(
        () => {
          if (--writing.current === 0) setChanged((n) => n + 1);
          written?.();
        },
        (e: Error) => {
          writing.current--;
          setChanged((n) => n + 1); // back to what the file says
          fail(e);
        },
      );
  };
  const send = useRef(() => {});
  send.current = () => {
    const next = waiting.current;
    if (!next) return;
    waiting.current = null;
    clearTimeout(next.late);
    post(next.path, next.set);
  };
  /** What is shown, with `change` made of it. */
  const show = (to: string, change: (was: SlideFile) => SlideFile) =>
    setKnown((was) => ({ path: to, settings: change(was.path === to ? was.settings : SLIDE_SETTINGS) }));
  useEffect(() => () => send.current(), [path]);
  /** Changes what `change` names; `typed`: once the typing pauses. */
  const set = (change: Partial<SlideSettings>, typed = false) => {
    if (!path) return;
    show(path, (was) => ({ ...was, ...change }));
    clearTimeout(waiting.current?.late);
    waiting.current = { path, set: { ...waiting.current?.set, ...change } };
    if (typed) waiting.current.late = window.setTimeout(() => send.current(), PAUSE);
    else send.current();
  };
  // the row of arrow-key presses whose step is the last one, and where its blocks stand now
  const row = useRef<{ run: object; at: { places: number[][] } }>(null);
  /** Keeps where one slide's blocks stand now; `was`: what was kept of it. A step of the window's undo, one for a row
   *  of arrow-key presses. */
  const arrange = (slide: Arranged, was: Arranged | undefined, how: Move) => {
    if (!path) return;
    // first, so that it is the one found; the server keeps one a slide
    show(path, (s) => ({
      ...s,
      arranged: [slide, ...(s.arranged ?? []).filter((a) => a.number !== slide.number || a.words !== slide.words)],
    }));
    post(path, { arrange: slide });
    if (how.run && row.current?.run === how.run) {
      row.current.at.places = slide.places;
      return;
    }
    const at = { places: slide.places };
    row.current = how.run ? { run: how.run, at } : null;
    const put = (from: number[][] | undefined, to: number[][] | undefined) => {
      row.current = null;
      return sent.current.then(() => putBack(path, slide, from, to));
    };
    step(
      {
        kind: "custom",
        label: `${how.what} of a block`,
        undo: () => put(at.places, was?.places),
        redo: () => put(was?.places, at.places),
      },
      true,
    );
  };
  /** Slide `n` lays itself out again: `kept`, what a person arranged of it, goes; an undo puts it back. */
  const byItself = (n: number, slide: SlideKey, kept: Arranged) => {
    if (!path) return;
    row.current = null;
    show(path, (was) => ({ ...was, arranged: was.arranged?.filter((a) => a !== kept) }));
    post(path, { unarrange: n }, () =>
      step({
        kind: "custom",
        label: ARRANGE_STEP,
        done: `Slide ${n} arranges itself`,
        undone: `Put slide ${n}'s arrangement back`,
        undo: () => putBack(path, slide, undefined, kept.places),
        redo: () => putBack(path, slide, kept.places, undefined),
      }),
    );
  };
  return {
    settings: (known.path === path ? known.settings : SLIDE_SETTINGS) as SlideFile,
    set,
    arrange,
    byItself,
    /** Sends what still waits: the window closes. */
    done: () => send.current(),
  };
}
