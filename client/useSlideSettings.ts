// A note's slides file (server/slides.ts), its settings and its arranged slides: read as the note with slides shows,
// and again when a slides file changes, whoever changed it. A change shows at once; the footer's words are sent once the
// typing pauses, and what still waits goes with the note it was typed for.
import { useEffect, useRef, useState } from "react";
import { type Arranged, SLIDE_SETTINGS, type SlideFile, type SlideSettings } from "../shared/slides.ts";
import { api, listen } from "./api.ts";

/** How long the footer waits for the next key. */
const PAUSE = 400;

export function useSlideSettings(path: string | undefined, fail: (e: Error) => void) {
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
  const post = (to: string, body: Parameters<typeof api.setSlides>[1]) => {
    writing.current++;
    api.setSlides(to, body).then(
      () => {
        if (--writing.current === 0) setChanged((n) => n + 1);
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
  return {
    settings: (known.path === path ? known.settings : SLIDE_SETTINGS) as SlideFile,
    set,
    arrange,
    /** Sends what still waits: the window closes. */
    done: () => send.current(),
  };
}
