// The Slides key in a note's head: what is wrong with its slides as a number on it, listed while the pointer or the
// focus is on the key; an entry goes to its block. Export… lists them the same way while they keep it greyed.
import { Key, Popover } from "@paperboatlab/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { SlideProblem } from "../shared/slides.ts";

export function problemWords(p: SlideProblem): string {
  const at = `Slide ${p.slide}`;
  if (p.what === "empty") return `${at} is empty`;
  if (p.what === "missing") return `${at}: ${p.name} isn't there`;
  const what = p.what === "card" ? p.name : p.what === "cell" ? "a cell" : "text";
  return `${at}: ${what} doesn't fit`;
}

/** A key with what is wrong on the slides listed under it while the pointer or the focus is on it. */
export function WithProblems({
  problems,
  heading,
  onGo,
  children,
}: {
  problems: SlideProblem[];
  /** Over the list. */
  heading: string;
  onGo: (problem: SlideProblem) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null),
    list = useRef<HTMLDivElement>(null),
    late = useRef(0);
  const over = () => {
    clearTimeout(late.current);
    setOpen(true);
  };
  // the pointer may cross to the list
  const leave = () => {
    clearTimeout(late.current);
    late.current = window.setTimeout(() => setOpen(false), 250);
  };
  useEffect(() => () => clearTimeout(late.current), []);
  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the key inside takes the focus and the presses */}
      <span
        ref={anchor}
        className="slides-key"
        onPointerEnter={over}
        onPointerLeave={leave}
        // Tab arriving shows it; the focus given back as the list closes does not
        onKeyUp={(e) => e.key === "Tab" && over()}
        onBlur={leave}
        onKeyDown={(e) => {
          // Tab goes from the key into its open list
          if (e.key !== "Tab" || e.shiftKey || !open || !list.current) return;
          e.preventDefault();
          list.current.querySelector("button")?.focus();
        }}
        // a greyed key does nothing, so the list that says why stays: it takes no pointer (ui.css), so the press is
        // this element's own
        onClick={(e) => !e.currentTarget.querySelector("[aria-disabled=true]") && setOpen(false)}
      >
        {children}
      </span>
      {open && problems.length > 0 && (
        <Popover anchor={anchor} label="Problems on the slides" align="end" onClose={() => setOpen(false)}>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: it only stays open under the pointer */}
          <div
            ref={list}
            className="slides-problems"
            onPointerEnter={over}
            onPointerLeave={leave}
            onFocus={over}
            onBlur={leave}
          >
            <b>{heading}</b>
            {problems.map((p) => (
              <button
                type="button"
                key={`${p.slide} ${p.at} ${problemWords(p)}`}
                onClick={() => {
                  setOpen(false);
                  onGo(p);
                }}
              >
                {problemWords(p)}
              </button>
            ))}
          </div>
        </Popover>
      )}
    </>
  );
}

export function SlidesKey({
  shown,
  there,
  problems,
  onToggle,
  onGo,
}: {
  /** The note shows as slides. */
  shown: boolean;
  /** It has a separator. */
  there: boolean;
  problems: SlideProblem[];
  onToggle: () => void;
  onGo: (problem: SlideProblem) => void;
}) {
  const n = problems.length;
  return (
    <WithProblems problems={problems} heading={`${n} to look at`} onGo={onGo}>
      <Key
        size="sm"
        icon="a-board"
        aria-pressed={shown}
        disabled={!there && !shown}
        onClick={onToggle}
        title={
          n
            ? undefined
            : shown
              ? "Back to the note"
              : there
                ? "Show the note as slides"
                : "No separator yet: type --- on an empty line where the next slide begins"
        }
      >
        Slides
        {n > 0 && <span className="badge bad">{n}</span>}
      </Key>
    </WithProblems>
  );
}
