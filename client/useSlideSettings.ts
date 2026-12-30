// A note's slide settings (server/slides.ts): read as the note with slides shows, and again when a slides file changes,
// whoever changed it. A change shows at once; the footer's words are sent once the typing pauses, and what still waits
// goes with the note it was typed for.
import { useEffect, useRef, useState } from "react";
import { SLIDE_SETTINGS, type SlideSettings } from "../shared/slides.ts";
import { api, listen } from "./api.ts";

/** How long the footer waits for the next key. */
const PAUSE = 400;

export function useSlideSettings(path: string | undefined, fail: (e: Error) => void) {
  const [known, setKnown] = useState({ path, settings: SLIDE_SETTINGS });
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
  const send = useRef(() => {});
  send.current = () => {
    const next = waiting.current;
    if (!next) return;
    waiting.current = null;
    clearTimeout(next.late);
    writing.current++;
    api.setSlides(next.path, next.set).then(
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
  useEffect(() => () => send.current(), [path]);
  /** Changes what `change` names; `typed`: once the typing pauses. */
  const set = (change: Partial<SlideSettings>, typed = false) => {
    if (!path) return;
    setKnown((was) => ({ path, settings: { ...(was.path === path ? was.settings : SLIDE_SETTINGS), ...change } }));
    clearTimeout(waiting.current?.late);
    waiting.current = { path, set: { ...waiting.current?.set, ...change } };
    if (typed) waiting.current.late = window.setTimeout(() => send.current(), PAUSE);
    else send.current();
  };
  return {
    settings: known.path === path ? known.settings : SLIDE_SETTINGS,
    set,
    /** Sends what still waits: the window closes. */
    done: () => send.current(),
  };
}
