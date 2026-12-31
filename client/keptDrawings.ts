// The drawings not yet saved: one for a drawing's file, drawn in a note or in the file's own tab. It stays in the window
// while other files show, is there again with its tab marked, and is asked about as any text that can't be saved.
// Nothing writes one by itself: Done, Save, or Save in that question does. A file somebody else changed meanwhile isn't
// written over: which drawing stays is asked, as of a note (ClashDialog.tsx).
import { baseName, useUnsavedFiles } from "@paperboatlab/ui/workspace";
import { useCallback, useReducer, useRef, useState } from "react";
import { type Diagram, toSvg } from "../shared/diagram.ts";
import { api, movedOn, wentTo } from "./api.ts";
import { clashTitle } from "./ClashDialog.tsx";
import type { ChangedPicture } from "./Media.tsx";
import { useOtherWindows } from "./otherWindows.ts";
import type { Pick } from "./useDraft.ts";

export type Kept = {
  /** As it is on screen. */
  d: Diagram;
  /** The file's text it was drawn on; none: a new drawing, not written yet. */
  base?: string;
  /** Where it was drawn: a note's path, or the drawing's own (its tab). */
  in: string;
};

export type KeptDrawings = ReturnType<typeof useKeptDrawings>;

/** How a save ended: the file written `at` holds what was drawn here, or `theirs`, what somebody else wrote there. */
export type Saved = { at: string; theirs: boolean };

type Question = {
  path: string;
  d: Diagram;
  /** What the file holds. */
  theirs: string;
  /** Why Keep mine, pressed before, wrote nothing. */
  refused?: string;
  end: (saved?: Saved) => void;
};

/** `holds`: told what a file holds now, written from here or taken. `wrote`: told of a write from here alone. */
export function useKeptDrawings(
  holds: (path: string, svg: string) => void,
  wrote: (path: string, was: string, now: string) => void,
) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const told = useRef(holds);
  told.current = holds;
  const own = useRef(wrote);
  own.current = wrote;
  const [store] = useState(() => {
    const all = new Map<string, Kept>();
    /** What was last written into each file, and the texts it came after: an editor still open on one of those is drawn
     *  on the newest now. */
    const writes = new Map<string, { from: Set<string | undefined>; to: string }>();
    /** How often each file's drawing was taken over what was drawn here: its surface starts again from it. */
    const takes = new Map<string, number>();
    let question: Question | undefined;
    const close = () => {
      const q = question;
      if (!q) return;
      question = undefined;
      q.end();
      redraw();
    };
    const drop = (p: string) => {
      if (question?.path === p) close();
      if (all.delete(p)) redraw();
    };
    const take = (p: string, theirs: string) => {
      drop(p);
      takes.set(p, (takes.get(p) ?? 0) + 1);
      told.current(p, theirs);
      redraw();
    };
    /** Writes `d` as the drawing `p`, made on `base` (none: a new one). A file that holds another by now isn't written:
     *  answers with its text. `over`: it writes over another's drawing, as Keep mine was answered. */
    const write = async (
      p: string,
      d: Diagram,
      base: string | undefined,
      over = false,
    ): Promise<{ at: string; theirs?: string }> => {
      const svg = toSvg(d);
      try {
        // a new drawing: a file made there meanwhile is asked about too
        const there =
          base === undefined
            ? await api.text(p).catch((e) => {
                // none there, or only the name one was renamed from
                if ((e as { status?: number }).status !== 404 && wentTo(e) === undefined) throw e;
                return undefined;
              })
            : undefined;
        if (there !== undefined && there !== svg) return { at: p, theirs: there };
        const at = await api.saveDrawing(p, svg, base, over);
        own.current(at, base ?? "", svg);
        const was = writes.get(at);
        writes.set(at, { from: was && was.to === base ? was.from.add(base) : new Set([base]), to: svg });
        const kept = all.get(at);
        if (kept && toSvg(kept.d) === svg) drop(at);
        else if (kept) all.set(at, { ...kept, base: svg }); // drawn on while it saved: that stays, on what was written
        told.current(at, svg);
        return { at };
      } catch (e) {
        const theirs = movedOn(e);
        if (theirs === undefined) throw e;
        return { at: (e as { at?: string }).at ?? p, theirs };
      }
    };
    /** Asks which of the two stays. Ends with nothing for Not now. */
    const ask = (path: string, d: Diagram, theirs: string) => {
      close();
      return new Promise<Saved | undefined>((end) => {
        question = { path, d, theirs, end };
        redraw();
      });
    };
    return {
      write,
      ask,
      /** A surface's Save or Done; nothing when the question was put off, and what was drawn stays. */
      async save(p: string, d: Diagram, base: string | undefined): Promise<Saved | undefined> {
        const { at, theirs } = await write(p, d, base);
        if (theirs === undefined) return { at, theirs: false };
        if (all.has(at)) return ask(at, d, theirs);
        take(at, theirs); // nothing was drawn here: there is nothing to ask about
        return { at, theirs: true };
      },
      /** The question on screen. */
      question: () => question,
      later: close,
      /** Keep mine or Load from disk. Before theirs is written over, it is kept as a version: when it can't be, nothing
       *  is written, and the question is there again with the reason. */
      async answer(pick: Pick) {
        const q = question;
        if (!q) return;
        question = undefined;
        redraw();
        if (pick === "theirs") {
          take(q.path, q.theirs);
          return q.end({ at: q.path, theirs: true });
        }
        try {
          await api.keepVersion(q.path);
          const { at, theirs } = await write(q.path, all.get(q.path)?.d ?? q.d, q.theirs, true);
          if (theirs === undefined) return q.end({ at, theirs: false });
          question = { ...q, path: at, theirs, refused: undefined }; // changed once more meanwhile
        } catch (e) {
          question = { ...q, refused: (e as Error).message ?? String(e) };
        }
        redraw();
      },
      /** How often the drawing of `p` was taken from its file. */
      taken: (p: string) => takes.get(p) ?? 0,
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
      /** The file's text now, for an editor drawn on `base`. */
      base(p: string, base: string | undefined) {
        const write = writes.get(p);
        return write?.from.has(base) ? write.to : base;
      },
      clear() {
        close();
        if (!all.size) return;
        all.clear();
        redraw();
      },
      /** `from` (a file or a folder) is called `to` now. */
      moved(from: string, to: string) {
        const at = (p: string) => (p === from || p.startsWith(`${from}/`) ? to + p.slice(from.length) : p);
        if (question) question.path = at(question.path);
        for (const [p, w] of [...writes]) if (at(p) !== p) writes.delete(p) && writes.set(at(p), w);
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
 *  Also tells the page, a Paperboat window and the hub's other windows of them, and the first two of a picture changed
 *  in its editor, which the window's Save writes too. */
export function useAsked(o: {
  texts: Texts;
  drawings: KeptDrawings;
  /** The picture whose editor holds changes not saved. */
  picture?: ChangedPicture;
  /** A drawing written because this asked for it. */
  saved: (path: string) => void;
  fail: (error: unknown) => void;
  /** Whether a cell or calculation is running (closing the last window stops it). */
  running?: boolean;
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
    const { drawings, saved, fail } = on.current,
      kept = drawings.of(p);
    if (!kept) return true;
    whys.current.delete(p);
    try {
      const { at, theirs } = await drawings.write(p, kept.d, kept.base);
      // as a note's: asked, and what waited for the save goes no further
      if (theirs !== undefined) {
        void drawings.ask(at, kept.d, theirs).then((end) => end && !end.theirs && on.current.saved(end.at));
        return false;
      }
      saved(at);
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
  const whyNot = useCallback(
    (p: string) =>
      on.current.drawings.question()?.path === p ? clashTitle(p) : (whys.current.get(p) ?? on.current.texts.whyNot(p)),
    [],
  );
  // Closing or leaving the page asks while something isn't saved, or while closing the last window stops what is
  // running; a Paperboat window names the files, offers to save them, and says if closing also stops running work.
  useUnsavedFiles(
    [...unsavedFiles(), ...(o.picture ? [o.picture.path] : [])].map(baseName),
    async () => {
      await saveAll(unsavedFiles());
      await on.current.picture?.save();
      const why = unsavedFiles().map(whyNot).find(Boolean);
      if (why) throw new Error(why);
    },
    o.running,
  );
  // another window that closes or switches the hub hears of the same files
  useOtherWindows({ unsavedFiles, textOf, saveAll, dropDraft, whyNot });
  return { unsavedFiles, textOf, saveAll, dropDraft, whyNot };
}
