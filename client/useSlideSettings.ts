// A note's slides file (server/slides.ts), its settings and its arranged slides: read as the note with slides shows,
// and again when a slides file changes, whoever changed it. A change shows at once; the footer's words are sent once the
// typing pauses, and what still waits goes with the note it was typed for, or with the page. A block moved or resized by hand, and
// "Arrange by itself", are steps of the window's undo, the one history views and icons are steps of: recorded as the
// change is made, dropped when the server refuses it, and each taken only while its note shows as slides.
import type { FileStep } from "@paperboatlab/ui/files";
import { baseName } from "@paperboatlab/ui/workspace";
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
/** Whether Undo's or Redo's words name a step of the slides that show: Ctrl Z on a slide takes back these alone. */
export const isSlideStep = (words: string | undefined) =>
  STEPS.some((s) => words === `Undo ${s}` || words === `Redo ${s}`);
/** Whether they name a step of slides that don't show (ofItsNote's words). */
export const isUnseenStep = (words: string | undefined) =>
  STEPS.some((s) => words?.startsWith(`Undo ${s} in `) || words?.startsWith(`Redo ${s} in `));

/** The note a step of the slides belongs to: its path, which a rename moves. */
export type StepNote = { note: string };
/** Records a step of one note's slides. `say` shows its toast, once the server has the change; `drop` takes it away
 *  again, when the server refused it. */
export type SlideStep = (step: FileStep, of: StepNote) => { say: () => void; drop: () => void };

/** A step of one note's slides is taken only while that note shows as slides: nothing changes out of sight. Elsewhere
 *  its words name the note, so Ctrl Z on another note's slides leaves it (isSlideStep), and taking it from Files, or
 *  with a toast's key, changes nothing and says why. `shown`: the note that shows as slides. */
export function ofItsNote(step: FileStep, of: StepNote, shown: () => string | null): FileStep {
  if (step.kind !== "custom") return step;
  const here = () => shown() === of.note;
  const only = (run: () => Promise<void>) => () =>
    here() ? run() : Promise.reject(Object.assign(new Error("its slides aren't shown"), { reason: "taken" }));
  return {
    ...step,
    get label() {
      return here() ? step.label : `${step.label} in ${baseName(of.note)}`;
    },
    undo: only(step.undo),
    redo: only(step.redo),
  };
}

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

export function useSlideSettings(path: string | undefined, fail: (e: Error) => void, step: SlideStep) {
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
  const post = (to: string, body: Parameters<typeof api.setSlides>[1], written?: () => void, refused?: () => void) => {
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
          refused?.();
          fail(e);
        },
      );
  };
  const send = useRef((_leaving?: boolean) => {});
  send.current = (leaving) => {
    const next = waiting.current;
    if (!next) return;
    waiting.current = null;
    clearTimeout(next.late);
    // as the page goes: at once, in a request that outlives it, as the kit sends its settings then
    if (leaving) return void api.setSlides(next.path, next.set, true).catch(() => {});
    post(next.path, next.set);
  };
  useEffect(() => {
    const go = () => send.current(true);
    addEventListener("pagehide", go);
    return () => removeEventListener("pagehide", go);
  }, []);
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
  // the row of arrow-key presses whose step is the last one, and what sends its next press
  const row = useRef<{ run: object; keep: (now: Arranged) => void }>(null);
  /** Keeps where one slide's blocks stand now; `was`: what was kept of it. A step of the window's undo, one for a row
   *  of arrow-key presses. */
  const arrange = (slide: Arranged, was: Arranged | undefined, how: Move) => {
    if (!path) return;
    // first, so that it is the one found; the server keeps one a slide
    show(path, (s) => ({
      ...s,
      arranged: [slide, ...(s.arranged ?? []).filter((a) => a.number !== slide.number || a.words !== slide.words)],
    }));
    if (how.run && row.current?.run === how.run) return row.current.keep(slide);
    const of = { note: path };
    /** Where the blocks stand as the file has it; none until a write of the step is answered. */
    let at: number[][] | undefined;
    const put = (again: boolean) => {
      row.current = null;
      return sent.current.then(() => putBack(of.note, slide, again ? was?.places : at, again ? at : was?.places));
    };
    const recorded = step(
      { kind: "custom", label: `${how.what} of a block`, undo: () => put(false), redo: () => put(true) },
      of,
    );
    const keep = (now: Arranged) =>
      post(
        of.note,
        { arrange: now },
        () => {
          at = now.places;
        },
        () => {
          row.current = null;
          if (!at) recorded.drop();
        },
      );
    row.current = how.run ? { run: how.run, keep } : null;
    keep(slide);
  };
  /** Slide `n` lays itself out again: `kept`, what a person arranged of it, goes; an undo puts it back. */
  const byItself = (n: number, slide: SlideKey, kept: Arranged) => {
    if (!path) return;
    row.current = null;
    show(path, (was) => ({ ...was, arranged: was.arranged?.filter((a) => a !== kept) }));
    const of = { note: path };
    const put = (from: number[][] | undefined, to: number[][] | undefined) =>
      sent.current.then(() => putBack(of.note, slide, from, to));
    const recorded = step(
      {
        kind: "custom",
        label: ARRANGE_STEP,
        done: `Slide ${n} arranges itself`,
        undone: `Put slide ${n}'s arrangement back`,
        undo: () => put(undefined, kept.places),
        redo: () => put(kept.places, undefined),
      },
      of,
    );
    post(path, { unarrange: n }, recorded.say, recorded.drop);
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
