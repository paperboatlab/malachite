// Present: the note's slides one at a time, as large as the screen takes them, on black. What is on them is live as on
// the slides: a part turns, a plot zooms, a cell runs in the hub's session. ←, →, Space, Page Up and Page Down (a
// presenter's remote) move; Esc ends, and so does leaving full screen. What speaks to the author doesn't show (app.css,
// `.present`), and the pointer and the bar go while nothing moves. It is the kit's window that fills the app's, so the
// app's own keys wait behind it.
import { Dialog, Key } from "@paperboatlab/ui";
import { type RefObject, useEffect, useRef, useState } from "react";
import { arrangedOf, type SlideFile, slideKeys } from "../shared/slides.ts";
import { type Draw, Slide, useSlides } from "./Slides.tsx";

/** The pointer and the bar go after this long without a movement, in ms. */
const REST = 2000;

/** Whether the pointer has been still for a while and nothing of it is in use: it isn't on the bar or on a live card,
 *  no button of it is held, and no field is being typed in. */
function useResting(stage: RefObject<HTMLElement | null>) {
  const [resting, setResting] = useState(false);
  useEffect(() => {
    let late = 0,
      held = false,
      at = "";
    const used = () =>
      held ||
      !!stage.current?.querySelector(".present-keys:hover, .present-keys :focus-visible, .slide-block.live:hover") ||
      !!document.activeElement?.matches("input, textarea, select");
    const rest = () => {
      if (used()) late = window.setTimeout(rest, REST);
      else setResting(true);
    };
    const wake = () => {
      setResting(false);
      clearTimeout(late);
      late = window.setTimeout(rest, REST);
    };
    // a page that changes under a still pointer is told of it too: only the pointer's own place counts
    const moved = (e: Event) => {
      const here = `${(e as PointerEvent).screenX} ${(e as PointerEvent).screenY}`;
      if (here !== at) wake();
      at = here;
    };
    const down = () => {
      held = true;
      wake();
    };
    const up = () => {
      held = false;
      wake();
    };
    const on = { pointermove: moved, pointerdown: down, pointerup: up, pointercancel: up, wheel: wake };
    for (const [type, f] of Object.entries(on)) window.addEventListener(type, f, true);
    wake();
    return () => {
      clearTimeout(late);
      for (const [type, f] of Object.entries(on)) window.removeEventListener(type, f, true);
    };
  }, [stage]);
  return resting;
}

export function Present({
  text,
  settings,
  draw,
  from,
  onClose,
}: {
  /** The note, as it is now. */
  text: string;
  settings: SlideFile;
  /** A block of the note, drawn. */
  draw: Draw;
  /** The slide it starts at, from 1. */
  from: number;
  /** It ends; `n`: the slide that showed last. */
  onClose: (n: number) => void;
}) {
  const { doc, slides } = useSlides(text);
  const of = slides?.length ?? 0;
  const [asked, setAsked] = useState(from);
  const n = Math.max(1, Math.min(asked, of));
  const go = (by: number) => setAsked((a) => Math.max(1, Math.min(Math.max(1, Math.min(a, of)) + by, of)));
  const stage = useRef<HTMLDivElement>(null),
    resting = useResting(stage);
  // full screen where the window gets it; this window covers the app's either way
  const end = useRef(() => {});
  end.current = () => onClose(n);
  useEffect(() => {
    const changed = () => document.fullscreenElement || end.current();
    document.addEventListener("fullscreenchange", changed);
    document.documentElement.requestFullscreen?.().catch(() => {});
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);
  // on the window: the keys still move when what had them is gone with its slide
  const step = useRef(go);
  step.current = go;
  useEffect(() => {
    // a remote's Page Up and Page Down are the talk's wherever the keys are, before a block scrolls by them
    const page = (e: KeyboardEvent) => {
      const by = e.key === "PageDown" ? 1 : e.key === "PageUp" ? -1 : 0;
      if (!by || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      step.current(by);
    };
    const keys = (e: KeyboardEvent) => {
      const t = e.target as Element;
      // what a block takes for itself stays its own: a field's keys, and Space on a key that has the focus
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (t.closest("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === " " && t.closest("button, a, summary")) return;
      const by = e.key === "ArrowRight" || e.key === " " ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!by) return;
      e.preventDefault();
      step.current(by);
    };
    window.addEventListener("keydown", page, true);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", page, true);
      window.removeEventListener("keydown", keys);
    };
  }, []);
  return (
    <Dialog type="workbench" title="Presentation" className="present" focus=".present-stage" onClose={end.current}>
      <div ref={stage} className={`present-stage${resting ? " resting" : ""}`} tabIndex={-1}>
        {slides?.[n - 1] && (
          <Slide
            key={n}
            n={n}
            current={false}
            blocks={slides[n - 1]}
            settings={settings}
            draw={draw}
            onOpen={() => {}}
            onShort={() => {}}
            arranged={arrangedOf(slideKeys(doc), settings.arranged ?? [])[n - 1]}
          />
        )}
        <div className="present-keys" role="toolbar" aria-label="Presentation">
          <Key
            size="sm"
            kind="quiet"
            className="note-back"
            round
            icon="arrow-right"
            label="Previous slide"
            title="Previous slide (←)"
            disabled={n <= 1}
            onClick={() => go(-1)}
          />
          <span className="present-count">
            {n} of {of}
          </span>
          <Key
            size="sm"
            kind="quiet"
            round
            icon="arrow-right"
            label="Next slide"
            title="Next slide (→)"
            disabled={n >= of}
            onClick={() => go(1)}
          />
          <Key size="sm" kind="quiet" title="End the presentation" onClick={() => end.current()}>
            Esc
          </Key>
        </div>
      </div>
    </Dialog>
  );
}
