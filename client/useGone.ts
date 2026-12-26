// The open files that aren't there any more: somebody put one in the trash, or it was deleted. Its text stays in the
// window, with what can be done about it (GoneBanner.tsx), and nothing is written to it until it is back.
import type { Ask } from "@paperboatlab/ui";
import { useReducer, useState } from "react";
import { split } from "../shared/frontmatter.ts";
import { api, type NoteData } from "./api.ts";
import { HELP } from "./help.ts";
import type { PlainText } from "./hubLoad.ts";
import type { Had } from "./useLive.ts";

export type Gone = {
  /** The trash entry that has it; none: deleted, or the trash hasn't answered. */
  trash?: string;
  /** What showed of it, to show again after another file has. */
  note?: NoteData;
  plain?: PlainText;
  /** Why Restore didn't bring it back. */
  why?: string;
};

export function useGone() {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [store] = useState(() => {
    const all = new Map<string, Gone>();
    const put = (p: string, what: Gone) => {
      all.set(p, { ...all.get(p), ...what });
      redraw();
    };
    return {
      of: (p: string) => all.get(p),
      has: (p: string) => all.has(p),
      paths: () => [...all.keys()],
      /** What is said of it. */
      words: (p: string) => (all.get(p)?.trash ? "Moved to the trash" : "This file is no longer there"),
      put,
      /** `p` isn't there: the trash is asked what has it. */
      left(p: string) {
        put(p, {});
        api.trashed().then(
          (list) => {
            const trash = list.find((t) => p === t.path || p.startsWith(`${t.path}/`))?.id;
            if (all.has(p) && all.get(p)?.trash !== trash) put(p, { trash });
          },
          () => {},
        );
      },
      /** Whether it was gone; it isn't now. */
      back(p: string) {
        if (!all.delete(p)) return false;
        redraw();
        return true;
      },
      clear() {
        if (!all.size) return;
        all.clear();
        redraw();
      },
    };
  });
  return store;
}

/** What the window does about them; read when something happens, so what it is given is the page's as it is then. */
export function goneNotes(o: {
  gone: ReturnType<typeof useGone>;
  current: () => string | null;
  note: () => NoteData | null;
  plain: () => PlainText | null;
  setNote: (note: NoteData) => void;
  setPlain: (plain: PlainText) => void;
  textOf: (path: string) => string | undefined;
  onDisk: (path: string) => string | undefined;
  liveLeft: (path: string, text: string, file: string, sent: string[], shown: boolean) => void;
  saveAll: (paths: string[]) => Promise<unknown>;
  dropDraft: (path: string) => void;
  load: (path: string, disk: boolean) => void;
  rejoin: () => void;
  moved: (from: string, to: string) => void;
  open: (path: string) => void;
  closeTabs: (paths: string[]) => void;
  setAsk: (ask: Ask) => void;
  fail: (error: unknown) => void;
}) {
  const { gone } = o;
  /** What shows of `p`, else what did, with all that was typed in it. */
  const textOf = (p: string) => o.textOf(p) ?? gone.of(p)?.note?.text ?? gone.of(p)?.plain?.text ?? o.onDisk(p) ?? "";
  /** Whether the file that has `p`'s name by now is the one that was gone: not one that left the trash elsewhere and
   *  isn't it, nor another note. */
  async function same(p: string) {
    const was = gone.of(p);
    if (was?.trash && (await api.trashed()).some((t) => t.id === was.trash)) return false;
    return !was?.note?.props.id || (await api.note(p)).props.id === was.note.props.id;
  }
  /** `p` may be there again (`at`: under another name, as Restore said): what was typed goes into it, merged as in any
   *  save. Nothing goes into another file of its name. */
  async function back(p: string, at?: string) {
    if (at === undefined && !(await same(p).catch(() => false))) {
      const was = gone.of(p);
      if (o.current() === p && was?.note) o.setNote(was.note);
      else if (o.current() === p && was?.plain) o.setPlain(was.plain);
      return;
    }
    at ??= p;
    if (!gone.back(p)) return;
    if (at !== p) o.moved(p, at);
    if (o.textOf(at) !== undefined) await o.saveAll([at]);
    if (o.current() === at) o.load(at, true);
    o.rejoin();
  }
  return {
    back,
    textOf,
    /** `p` was found gone: what shows of it stays on screen, with the text this window had last. */
    went(p: string, had?: Had) {
      gone.left(p);
      if (had) o.liveLeft(p, had.text, had.file, had.sent, o.current() === p);
      const text = o.textOf(p) ?? had?.text ?? o.onDisk(p),
        shown = o.note(),
        note = shown?.path === p ? shown : gone.of(p)?.note,
        plain = o.plain()?.path === p ? o.plain() : gone.of(p)?.plain;
      if (note) {
        const kept = text === undefined ? note : { ...note, text, body: split(text).body };
        gone.put(p, { note: kept });
        if (o.current() === p) o.setNote(kept);
      } else if (plain) {
        const kept = { path: p, text: text ?? plain.text };
        gone.put(p, { plain: kept });
        if (o.current() === p) o.setPlain(kept);
      }
    },
    async restore(p: string, entry: string) {
      try {
        await back(p, (await api.restore(entry)).path); // another path: something else has its name by now
      } catch {
        gone.put(p, { why: "Could not restore it. Use Save as." });
      }
    },
    saveAs(p: string) {
      o.setAsk({
        help: HELP.note,
        title: "Save as",
        label: "File",
        value: p,
        ok: "Save",
        run: (to) =>
          // a name that is taken gets a free one beside it, as an upload does
          void api.upload(to, new Blob([textOf(p)])).then(({ path }) => {
            o.dropDraft(p);
            gone.back(p);
            if (path === p) return o.load(p, true);
            o.closeTabs([p]);
            o.open(path);
          }, o.fail),
      });
    },
  };
}
