// The open files that aren't there any more: somebody put one in the trash, or it was deleted. Its text stays in the
// window, with what can be done about it (the kit's GoneBanner), and nothing is written to it until it is back.
import type { Ask } from "@paperboatlab/ui";
import { goneTitle, tookFile } from "@paperboatlab/ui/files";
import { baseName } from "@paperboatlab/ui/workspace";
import { useReducer, useState } from "react";
import { split } from "../shared/frontmatter.ts";
import { under } from "../shared/paths.ts";
import { api, askedAt, type NoteData, type Trashed } from "./api.ts";
import { copyOf, extOf, readAsText } from "./files.tsx";
import { HELP } from "./help.ts";
import type { PlainText } from "./hubLoad.ts";
import type { Had } from "./liveSession.ts";

export type Gone = {
  /** Its name when it was found gone: a folder's new name moves what the window has of it, not the trash's entry. */
  from: string;
  /** What it showed, with what had been typed in it by then (what is typed since is its draft, asked first). */
  text: string;
  /** The note as it showed: its title and cells. */
  note?: NoteData;
  /** A file that is no text, as it was read; none: it was too big to keep. */
  bytes?: Blob;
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
      words: (p: string) => goneTitle(!!all.get(p)?.trash),
      put(p: string, what: Partial<Gone>) {
        all.set(p, { text: "", from: p, ...all.get(p), ...what });
        redraw();
      },
      /** A file or a folder is called `to` now. */
      moved(from: string, to: string) {
        for (const [p, mark] of [...all])
          if (under(p, from)) {
            all.delete(p);
            all.set(to + p.slice(from.length), mark);
            redraw();
          }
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

/** The trash entry that took `p`, which this window had at `since`. */
const taking = (p: string, since: number) =>
  api.trashed().then(
    (list) => tookFile(list, p, since),
    () => undefined,
  );

/** Where a Restore put what a trash entry held, by the hub's log (the newest first). None did: the trash was emptied. */
async function restoredTo(t: Trashed) {
  for (const e of await api.log()) {
    if ("damaged" in e) continue;
    if (e.details?.trash === t.id) return;
    if (e.action === "file.restored" && (e.details?.was ?? e.target) === t.path) return e.target;
  }
}

/** What the window does about them; read when something happens, so what it is given is the page's as it is then. */
export function goneNotes(o: {
  gone: ReturnType<typeof useGone>;
  current: () => string | null;
  note: () => NoteData | null;
  setNote: (note: NoteData) => void;
  setPlain: (plain: PlainText) => void;
  textOf: (path: string) => string | undefined;
  /** The drawing open as `path`, as its surface holds it, saved or not. */
  drawn: (path: string) => string | undefined;
  onDisk: (path: string) => string | undefined;
  liveLeft: (path: string, text: string, file: string, sent: string[], shown: boolean) => void;
  saveAll: (paths: string[]) => Promise<unknown>;
  dropDraft: (path: string) => void;
  load: (path: string, disk: boolean) => void;
  rejoin: () => void;
  moved: (from: string, to: string) => void;
  open: (path: string) => void;
  closeTabs: (paths: string[]) => void;
  /** Asks what becomes of the words held for `path` (Save, Don't save, Cancel), then `then`. */
  ask: (path: string, then: () => void) => void;
  /** Another file has `path`'s name: its editor and history go. */
  forget: (path: string) => void;
  setAsk: (ask: Ask) => void;
  fail: (error: unknown) => void;
}) {
  const { gone } = o;
  /** What shows of `p`, with all that was typed in it. */
  const textOf = (p: string) => o.textOf(p) ?? gone.of(p)?.text ?? o.onDisk(p) ?? "";
  /** Whether there is something of `p` to save as or download. */
  const copies = (p: string) => readAsText(p) || !!gone.of(p)?.bytes;
  /** What Save as and Download write: a text as it is on screen, a drawing too; another file's bytes. */
  const file = (p: string) => (readAsText(p) ? api.asFile(p, o.drawn(p) ?? textOf(p)) : gone.of(p)!.bytes!);
  /** What `p` showed, on screen when it is the shown file: never another's editor under its name. */
  function show(p: string) {
    const was = gone.of(p);
    if (!was || o.current() !== p || !readAsText(p)) return;
    const text = textOf(p);
    if (extOf(p) !== "md") return o.setPlain({ path: p, text });
    const none = { title: baseName(p), cells: [], sealed: false, versions: false, outputs: {} };
    o.setNote({ ...none, ...was.note, path: p, text, ...split(text) });
  }
  /** The name under which the gone note is there now. None: it isn't, or what has its name is another file: of one
   *  that went to the trash, only what a Restore brought, or has the same id or text, is it. */
  async function found(p: string) {
    const was = gone.of(p);
    if (!was) return;
    const { trash } = was;
    if (trash) {
      if ((await api.trashed()).some((t) => t.id === trash.id)) return;
      const to = await restoredTo(trash);
      if (to !== undefined) return to + was.from.slice(trash.path.length);
    }
    // one that is no text isn't read: of one that went to the trash, what has its name now is another file
    if (!readAsText(p)) return api.there(p).then(() => (trash ? undefined : p));
    const note = extOf(p) === "md" ? await api.note(p) : undefined,
      text = note ? note.text : await api.text(p),
      id = note && split(was.text).props.id;
    if (id) return note.props.id === id ? p : undefined;
    if (!trash || text === was.text || text === o.onDisk(p)) return p;
  }
  /** `p` may be there again (`at`: under this name, as Restore said): what was typed goes into it, merged as in any
   *  save. Nothing goes into another file of its name. */
  async function back(p: string, at?: string) {
    at ??= await found(p).catch(() => undefined);
    if (at === undefined) return show(p);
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
    copies,
    file,
    /** `p` was found gone, or is shown again: what showed of it stays, with the text this window had last. */
    went(p: string, had?: Had) {
      if (had) o.liveLeft(p, had.text, had.file, had.sent, o.current() === p);
      const was = gone.of(p),
        shown = o.note();
      const text = o.textOf(p) ?? had?.text ?? was?.text ?? o.onDisk(p) ?? "";
      // the bytes as they were when it was first found gone: another file of its name may be read meanwhile
      gone.put(p, { text, note: shown?.path === p ? shown : was?.note, bytes: was ? was.bytes : api.held(p) });
      show(p);
      if (!was) void say(p);
    },
    async restore(p: string, trash: Trashed) {
      try {
        const to = (await api.restore(trash.id)).path; // another path: something else has its name by now
        // all that the entry had: a folder's brings back each note of it that was open
        for (const q of gone.paths()) {
          const was = gone.of(q);
          if (was?.trash?.id === trash.id) await back(q, to + was.from.slice(trash.path.length));
        }
      } catch {
        if (gone.has(p)) gone.put(p, { why: "Could not restore it. Use Save as." });
      }
    },
    /** A press in Files on a gone file's name. It is that file again, or another has the name by now, which shows once
     *  the words held for the old one are settled. */
    async pick(p: string, open: () => void) {
      await back(p);
      const taken =
        gone.has(p) &&
        (await api.there(p).then(
          () => true,
          () => false,
        ));
      if (!taken) return open();
      const another = () => {
        o.dropDraft(p);
        gone.back(p);
        o.forget(p);
        open();
      };
      if (o.textOf(p) === undefined && o.drawn(p) === undefined) another();
      else o.ask(p, another);
    },
    /** The words of `p` into another file (a name that is taken gets a free one beside it), which then shows; `then`
     *  instead, for what was closing it. */
    saveAs(p: string, then?: () => void) {
      o.setAsk({
        help: HELP.note,
        title: "Save as",
        label: "File",
        value: p,
        ok: "Save",
        run: (to) =>
          void copyOf(p, file(p))
            .then((copy) => api.upload(to, copy, "copy"))
            .then(({ path }) => {
              o.dropDraft(p);
              gone.back(p);
              if (then) return then();
              if (path === p) {
                o.load(p, true);
                return o.rejoin(); // under its name again: edited together as before
              }
              o.closeTabs([p]);
              o.open(path);
            }, o.fail),
      });
    },
  };
}
