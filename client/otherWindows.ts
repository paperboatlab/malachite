// Closing or switching the hub closes it for every window of it (malachite#541, shared/otherWindows.ts). This window's
// side of both ends: what it answers when another one asks (the files it holds unsaved, by useDraft's own list of them,
// which it then saves or drops as it was told), and what it hears of the others when it is the one that asks.
import { useEffect, useRef } from "react";
import type { Answer, Found, Named, Question, Told } from "../shared/otherWindows.ts";
import { appBase } from "./guest.ts";
import { toast } from "./help.ts";

export type Holder = {
  unsavedFiles: () => string[];
  textOf: (path: string) => string | undefined;
  saveAll: (paths: string[]) => Promise<boolean>;
  dropDraft: (path: string) => void;
  /** Why `path`'s last save didn't work. */
  whyNot: (path: string) => string | undefined;
};

let holder: { current: Holder } | undefined;

/** The page's unsaved text, for the questions of other windows. */
export function useOtherWindows(h: Holder) {
  const latest = useRef(h);
  latest.current = h;
  useEffect(() => {
    holder = latest;
    return () => {
      if (holder === latest) holder = undefined;
    };
  }, []);
}

/** A mark of a text (its length and its FNV-1a): Don't save drops the text that was named, and no later words. */
export function stamp(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}.${h >>> 0}`;
}

/** What this window says of itself to the server. */
const post = (body: object, keepalive?: boolean) =>
  fetch(appBase + "/api/windows/answer", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    keepalive,
  }).catch(() => {}); // the server isn't there any more: it asks nobody

/** The page goes away. A window whose event stream only breaks is still waited for (server/windows.ts). */
export const goodbye = (window: string) => post({ window, gone: true }, true);

/** A question from the server, answered as the window `window`. `here`: it is about the hub the page is on (else the
 *  page holds nothing of it). Sent with a plain fetch: a page that waits for another hub sends nothing else. */
export async function answerWindows(q: Question, here: boolean, window: string) {
  const h = here ? holder?.current : undefined;
  const named = (path: string): Named => ({ path, stamp: stamp(h?.textOf(path) ?? "") });
  if (q.do === "drop") {
    for (const f of q.files) if (h && named(f.path).stamp === f.stamp) h.dropDraft(f.path);
    return;
  }
  const holds = (paths: string[]) => (h ? h.unsavedFiles().filter((p) => paths.includes(p)) : []);
  let answer: Answer = { files: h?.unsavedFiles().map(named) ?? [] };
  if (q.do === "save") {
    await h?.saveAll(holds(q.files));
    answer = { unsaved: holds(q.files).map((file) => ({ file, why: h?.whyNot(file) })) };
  }
  await post({ ask: q.ask, window, ...answer });
}

// ── this window asks ──

/** A round that was over before the request that started it was answered. */
const over = new Map<number, Found>();
const waiting = new Map<number, (found: Found) => void>();
/** Longer than a round takes: a save, then a question. */
const ROUND_MS = 15_000;

/** A round's end, off the event stream. */
export function heardWindows({ round, held, silent, left }: Told) {
  const found = { held, silent, left },
    done = waiting.get(round);
  if (done) done(found);
  else over.set(round, found);
}

/** What the round `round` found; thrown, when its end never comes (the stream broke). */
export function roundOf(round: number): Promise<Found> {
  const found = over.get(round);
  over.delete(round);
  if (found) return Promise.resolve(found);
  return new Promise((done, fail) => {
    const end = () => {
      clearTimeout(timer);
      waiting.delete(round);
    };
    const timer = setTimeout(() => {
      end();
      fail(new Error(toast("malachite.msg.not-answering").title));
    }, ROUND_MS);
    waiting.set(round, (f) => {
      end();
      done(f);
    });
  });
}
