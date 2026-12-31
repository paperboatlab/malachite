// A note's slides file (server/slides.ts), its settings and its arranged slides: read as the note with slides shows,
// and again when a slides file changes, whoever changed it. A change shows at once; the footer's words are sent once the
// typing pauses, and what still waits goes with the note it was typed for. "Arrange by itself" is a step of the window's
// undo, the one history views and icons are steps of.
import type { FileStep } from "@paperboatlab/ui/files";
import { useEffect, useRef, useState } from "react";
import { type Arranged, SLIDE_SETTINGS, type SlideFile, type SlideKey, type SlideSettings } from "../shared/slides.ts";
import { api, listen } from "./api.ts";

/** How long the footer waits for the next key. */
const PAUSE = 400;
/** The right click's line, and its step's name ("Undo Arrange by itself"). */
export const ARRANGE_STEP = "Arrange by itself";

export function useSlideSettings(path: string | undefined, fail: (e: Error) => void, step: (s: FileStep) => void) {
  const [known, setKnown] = useState<{ path: string | undefined; settings: SlideFile }>({
    path,
    settings: SLIDE_SETTINGS,
  });
  const [changed, setChanged] = useState(0);
  const waiting = useRef<{ path: string; set: Partial<SlideSettings>; late?: number }>(null);
  // what is read while a change is on its way says what was before it: passed over
  const writing = useRef(0);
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
    api.setSlides(to, body).then(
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
  /** Keeps where one slide's blocks stand now. */
  const arrange = (slide: Arranged) => {
    if (!path) return;
    // first, so that it is the one found; the server keeps one a slide
    show(path, (was) => ({
      ...was,
      arranged: [slide, ...(was.arranged ?? []).filter((a) => a.number !== slide.number || a.words !== slide.words)],
    }));
    post(path, { arrange: slide });
  };
  /** Slide `n` lays itself out again: `kept`, what a person arranged of it, goes; an undo puts it back. */
  const byItself = (n: number, slide: SlideKey, kept: Arranged) => {
    if (!path) return;
    show(path, (was) => ({ ...was, arranged: was.arranged?.filter((a) => a !== kept) }));
    post(path, { unarrange: n }, () =>
      step({
        kind: "custom",
        label: ARRANGE_STEP,
        done: `Slide ${n} arranges itself`,
        undone: `Put slide ${n}'s arrangement back`,
        undo: async () => {
          // arranged by hand again since: that stays
          const now = await api.slides(path);
          if (now.arranged?.some((a) => a.number === slide.number && a.words === slide.words))
            throw Object.assign(new Error("the slide was arranged again since"), { reason: "missing" });
          await api.setSlides(path, { arrange: { ...slide, places: kept.places } });
        },
        redo: () => api.setSlides(path, { unarrange: n }).then(() => {}),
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
