// The drawings not yet saved: one for a drawing's file, drawn in a note or in the file's own tab. It stays in the window
// while other files show, is there again with its tab marked, and is asked about as any text that can't be saved.
// Nothing writes one by itself: Done, Save, or Save in that question does.
import { baseName, useUnsavedFiles } from "@paperboatlab/ui/workspace";
import { useCallback, useReducer, useRef, useState } from "react";
import { type Diagram, toSvg } from "../shared/diagram.ts";
import { api } from "./api.ts";
import { useOtherWindows } from "./otherWindows.ts";

export type Kept = {
  /** As it is on screen. */
  d: Diagram;
  /** The file's text it was drawn on; none: a new drawing, not written yet. */
  base?: string;
  /** Where it was drawn: a note's path, or the drawing's own (its tab). */
  in: string;
};

export type KeptDrawings = ReturnType<typeof useKeptDrawings>;

export function useKeptDrawings() {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [store] = useState(() => {
    const all = new Map<string, Kept>();
    /** The last write of each file from the window's question: an editor still open is drawn on that now. */
    const writes = new Map<string, { from?: string; to: string }>();
    const drop = (p: string) => {
      if (all.delete(p)) redraw();
    };
    return {
      of: (p: string) => all.get(p),
      files: () => [...all.keys()],
      /** The drawings not saved that the tab of `path` holds: its own, and those drawn in it. */
      held: (path: string) => [...all].flatMap(([p, k]) => (p === path || k.in === path ? [p] : [])),
      /** One that closing the tabs `closing` would leave in no tab of `strip`. */
      lost: (closing: string[], strip: string[]) =>
        [...all].find(([p, k]) => {
          const tabs = [p, k.in].filter((t) => strip.includes(t));
          return tabs.length > 0 && tabs.every((t) => closing.includes(t));
        })?.[0],
      /** What shows of `p` now; none: it is as its file has it. */
      put(p: string, now: Kept | undefined) {
        if (!now) return drop(p);
        const was = all.get(p);
        // the same drawing, only shown in another place, hasn't moved there
        if (was && JSON.stringify(was.d) === JSON.stringify(now.d)) return;
        all.set(p, now);
        if (was?.in !== now.in) redraw();
      },
      drop,
      wrote: (p: string, from: string | undefined, to: string) => void writes.set(p, { from, to }),
      /** The file's text now, for an editor drawn on `base`. */
      base(p: string, base: string | undefined) {
        const write = writes.get(p);
        return write && write.from === base ? write.to : base;
      },
      clear() {
        if (!all.size) return;
        all.clear();
        redraw();
      },
      /** `from` (a file or a folder) is called `to` now. */
      moved(from: string, to: string) {
        const at = (p: string) => (p === from || p.startsWith(`${from}/`) ? to + p.slice(from.length) : p);
        for (const [p, k] of [...all]) {
          if (at(p) === p && at(k.in) === k.in) continue;
          all.delete(p);
          all.set(at(p), { ...k, in: at(k.in) });
          redraw();
        }
      },
    };
  });
  return store;
}

type Texts = {
  unsavedFiles: () => string[];
  textOf: (path: string) => string | undefined;
  saveAll: (paths?: string[]) => Promise<boolean>;
  dropDraft: (path: string) => void;
  whyNot: (path: string) => string | undefined;
};

/** What the window asks about, as one: the texts not yet saved (useDraft.ts) and the drawings. Saving with no paths
 *  named, as before a rename or once the server is back, saves texts alone: a drawing is written when somebody says so.
 *  Also tells the page, a Paperboat window and the hub's other windows of them. */
export function useAsked(o: {
  texts: Texts;
  drawings: KeptDrawings;
  /** A drawing written from here: what shows of it follows. */
  written: (path: string, svg: string) => void;
  fail: (error: unknown) => void;
}): Texts {
  const on = useRef(o);
  on.current = o;
  /** Why the last save of a drawing didn't work. */
  const whys = useRef(new Map<string, string>());
  const unsavedFiles = useCallback(() => [...on.current.texts.unsavedFiles(), ...on.current.drawings.files()], []);
  const textOf = useCallback((p: string) => {
    const kept = on.current.drawings.of(p);
    return kept ? toSvg(kept.d) : on.current.texts.textOf(p);
  }, []);
  const write = useCallback(async (p: string) => {
    const { drawings, written, fail } = on.current,
      kept = drawings.of(p);
    if (!kept) return true;
    const svg = toSvg(kept.d);
    whys.current.delete(p);
    try {
      const at = await api.saveDrawing(p, svg, kept.base);
      drawings.wrote(at, kept.base, svg);
      if (drawings.of(at)?.d === kept.d) drawings.drop(at); // drawn on while it saved: that stays
      written(at, svg);
      return !drawings.of(at);
    } catch (e) {
      whys.current.set(p, (e as Error).message ?? String(e));
      fail(e);
      return false;
    }
  }, []);
  const saveAll = useCallback(
    async (paths?: string[]) => {
      const { texts, drawings } = on.current;
      if (!paths) return texts.saveAll();
      let all = await texts.saveAll(paths.filter((p) => !drawings.of(p)));
      for (const p of paths) if (drawings.of(p)) all = (await write(p)) && all;
      return all;
    },
    [write],
  );
  const dropDraft = useCallback((p: string) => {
    on.current.texts.dropDraft(p);
    on.current.drawings.drop(p);
  }, []);
  const whyNot = useCallback((p: string) => whys.current.get(p) ?? on.current.texts.whyNot(p), []);
  // Closing or leaving the page asks while something isn't saved; a Paperboat window names the files and offers to save
  // them.
  useUnsavedFiles(unsavedFiles().map(baseName), async () => {
    await saveAll(unsavedFiles());
    const why = unsavedFiles().map(whyNot).find(Boolean);
    if (why) throw new Error(why);
  });
  // another window that closes or switches the hub hears of the same files
  useOtherWindows({ unsavedFiles, textOf, saveAll, dropDraft, whyNot });
  return { unsavedFiles, textOf, saveAll, dropDraft, whyNot };
}
