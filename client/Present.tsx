// Present: the note's slides one at a time, as large as the screen takes them, on black. What is on them is live as on
// the slides: a part turns, a plot zooms, a cell runs in the hub's session. ←, → and Space move; Esc ends, and so does
// leaving full screen. It is the kit's window that fills the app's, so the app's own keys wait behind it.
import { Dialog, Key } from "@paperboatlab/ui";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { arrangedOf, type SlideFile, slideKeys } from "../shared/slides.ts";
import { type Draw, Slide, useSlides } from "./Slides.tsx";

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
  const go = (by: number) => setAsked(Math.max(1, Math.min(n + by, of)));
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
  const keys = (e: KeyboardEvent) => {
    const t = e.target as Element;
    // what a block takes for itself stays its own: a field's keys, and Space on a key that has the focus
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (t.closest("input, textarea, select, [contenteditable='true']")) return;
    if (e.key === " " && t.closest("button, a, summary")) return;
    const by = e.key === "ArrowRight" || e.key === " " ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    go(by);
  };
  return (
    <Dialog type="workbench" title="Presentation" className="present" focus=".present-stage" onClose={end.current}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the keys of the whole presentation, wherever the focus is */}
      <div className="present-stage" tabIndex={-1} onKeyDown={keys}>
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
