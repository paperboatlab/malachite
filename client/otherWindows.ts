// What this window answers when another window of the hub is about to close or switch it (malachite#541): the files it
// holds unsaved, by useDraft's own list of them, which it then saves or drops as that window was told.
import { useEffect, useRef } from "react";
import type { Answer, Question } from "../shared/otherWindows.ts";
import { appBase } from "./guest.ts";

export type Holder = {
  unsavedFiles: () => string[];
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

/** A question from the server, answered as the window `window`. `here`: it is about the hub the page is on (else the
 *  page holds nothing of it). Sent with a plain fetch: a page that waits for another hub sends nothing else. */
export async function answerWindows(q: Question, here: boolean, window: string) {
  const h = here ? holder?.current : undefined;
  if (q.do === "drop") {
    for (const p of q.files) h?.dropDraft(p);
    return;
  }
  const holds = (paths: string[]) => (h ? h.unsavedFiles().filter((p) => paths.includes(p)) : []);
  let answer: Answer = { files: h?.unsavedFiles() ?? [] };
  if (q.do === "save") {
    await h?.saveAll(holds(q.files));
    answer = { unsaved: holds(q.files).map((file) => ({ file, why: h?.whyNot(file) })) };
  }
  await fetch(appBase + "/api/windows/answer", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ask: q.ask, window, ...answer }),
  }).catch(() => {}); // the server isn't there any more: it asks nobody
}
