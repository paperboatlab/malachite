import { useEffect, useRef, useState } from "react";

type History = { hub: string | null; visits: string[]; index: number };
/** A note shown as slides is a step of its own; no file's name has a NUL. */
export const SLIDES = "\0slides";
export function recordVisit(history: History, hub: string | null, path: string | null, target?: number): History {
  const h = history.hub === hub ? history : { hub, visits: [], index: -1 };
  if (!path || h.visits[h.index] === path) return h;
  if (target !== undefined && h.visits[target] === path) return { ...h, index: target };
  const visits = [...h.visits.slice(0, h.index + 1), path].slice(-100);
  return { hub, visits, index: visits.length - 1 };
}

export function useNoteHistory(
  hub: string | null,
  file: string | null,
  slides: boolean,
  paths: ReadonlySet<string>,
  open: (path: string, slides: boolean) => void,
) {
  const path = file && slides ? file + SLIDES : file;
  const [history, setHistory] = useState<History>({ hub, visits: [], index: -1 });
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => {
    const target = pending.current;
    if (path || history.hub !== hub) pending.current = undefined;
    setHistory((h) => recordVisit(h, hub, path, target));
  }, [hub, path, history.hub]);
  function action(direction: number) {
    if (hub !== history.hub || history.visits[history.index] !== path) return;
    for (let i = history.index + direction; i >= 0 && i < history.visits.length; i += direction) {
      const dest = history.visits[i],
        there = dest.endsWith(SLIDES) ? dest.slice(0, -SLIDES.length) : dest;
      if (dest !== path && paths.has(there))
        return () => {
          pending.current = i;
          open(there, there !== dest);
        };
    }
  }
  return { back: action(-1), forward: action(1) };
}
