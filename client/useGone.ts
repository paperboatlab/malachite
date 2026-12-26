// The open files that aren't there any more: somebody put one in the trash, or it was deleted. Its text stays in the
// window, with what can be done about it (GoneBanner.tsx), and nothing is written to it until it is back.
import type { Ask } from "@paperboatlab/ui";
import { baseName } from "@paperboatlab/ui/workspace";
import { useReducer, useState } from "react";
import { asAnother, split } from "../shared/frontmatter.ts";
import { api, askedAt, type NoteData, type Trashed } from "./api.ts";
import { extOf } from "./files.tsx";
import { HELP } from "./help.ts";
import type { PlainText } from "./hubLoad.ts";
import type { Had } from "./useLive.ts";

export type Gone = {
  /** What it showed, with what had been typed in it by then (what is typed since is its draft, asked first). */
  text: string;
  /** The note as it showed: its title and cells. */
  note?: NoteData;
  /** The trash entry that took it; none: deleted, or the trash hasn't answered. */
  trash?: Trashed;
  /** It is said: at once of one in the trash, else after a moment, in which a program that writes it anew has. */
  said?: boolean;
  /** Why Restore didn't bring it back. */
  why?: string;
};

export function useGone() {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [store] = useState(() => {
    const all = new Map<string, Gone>();
    return {
      of: (p: string) => all.get(p),
      has: (p: string) => all.has(p),
      paths: () => [...all.keys()],
      /** What is said of it. */
      words: (p: string) => (all.get(p)?.trash ? "Moved to the trash" : "This file is no longer there"),
      put(p: string, what: Partial<Gone>) {
        all.set(p, { text: "", ...all.get(p), ...what });
        redraw();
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

/** The trash entry that took `p`: one made since this window had it (at `since`), not an older one of its name. */
const taking = (p: string, since: number) =>
  api.trashed().then(
    (list) => list.find((t) => (p === t.path || p.startsWith(`${t.path}/`)) && t.age <= Date.now() - since),
    () => undefined,
  );

/** What the window does about them; read when something happens, so what it is given is the page's as it is then. */
export function goneNotes(o: {
  gone: ReturnType<typeof useGone>;
  current: () => string | null;
  note: () => NoteData | null;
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
  /** What shows of `p`, with all that was typed in it. */
  const textOf = (p: string) => o.textOf(p) ?? gone.of(p)?.text ?? o.onDisk(p) ?? "";
  /** What `p` showed, on screen when it is the shown file: never another's editor under its name. */
  function show(p: string) {
    const was = gone.of(p);
    if (!was || o.current() !== p) return;
    const text = textOf(p);
    if (extOf(p) !== "md") return o.setPlain({ path: p, text });
    const none = { title: baseName(p), cells: [], sealed: false, versions: false, outputs: {} };
    o.setNote({ ...none, ...was.note, path: p, text, ...split(text) });
  }
  /** Whether the file that has `p`'s name by now is the one that was gone: there, not one that left the trash
   *  elsewhere and isn't it, nor another note. */
  async function same(p: string) {
    const was = gone.of(p);
    if (was?.trash && (await api.trashed()).some((t) => t.id === was.trash!.id)) return false;
    if (extOf(p) !== "md") return api.text(p).then(() => true);
    const id = was && split(was.text).props.id,
      now = await api.note(p);
    return !id || now.props.id === id;
  }
  /** `p` may be there again (`at`: under another name, as Restore said): what was typed goes into it, merged as in any
   *  save. Nothing goes into another file of its name. */
  async function back(p: string, at?: string) {
    if (at === undefined && !(await same(p).catch(() => false))) return show(p);
    at ??= p;
    if (!gone.back(p)) return;
    if (at !== p) o.moved(p, at);
    if (o.textOf(at) !== undefined) await o.saveAll([at]);
    if (o.current() === at) o.load(at, true);
    o.rejoin();
  }
  /** Says that `p` is gone. A file that is away for a moment only, as git or a synced drive leaves it, is not. */
  async function say(p: string) {
    // as it was when `p` was found gone: another file of its name may be asked for meanwhile
    const since = askedAt.get(p) ?? performance.timeOrigin;
    let trash = await taking(p, since);
    if (!trash) {
      await new Promise((r) => setTimeout(r, 1500));
      if (!gone.has(p)) return;
      await back(p); // it may be there again, with no word of it since
      trash = await taking(p, since);
    }
    if (gone.has(p)) gone.put(p, { trash, said: true });
  }
  return {
    back,
    textOf,
    /** `p` was found gone, or is shown again: what showed of it stays, with the text this window had last. */
    went(p: string, had?: Had) {
      if (had) o.liveLeft(p, had.text, had.file, had.sent, o.current() === p);
      const was = gone.of(p),
        shown = o.note();
      const text = o.textOf(p) ?? had?.text ?? was?.text ?? o.onDisk(p) ?? "";
      gone.put(p, { text, note: shown?.path === p ? shown : was?.note });
      show(p);
      if (!was) void say(p);
    },
    async restore(p: string, trash: Trashed) {
      try {
        const to = (await api.restore(trash.id)).path; // another path: something else has its name by now
        // all that the entry had: a folder's brings back each note of it that was open
        for (const q of gone.paths())
          if (gone.of(q)?.trash?.id === trash.id) await back(q, to + q.slice(trash.path.length));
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
          void api.upload(to, new Blob([extOf(p) === "md" ? asAnother(textOf(p)) : textOf(p)])).then(({ path }) => {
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
