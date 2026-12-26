// What a window that is about to close or switch the hub hears of the page's other windows, and says of them
// (malachite#541). The server holds the switch back and answers the request at once (409, `asked`): a request that
// waited would hold one of the six connections a browser has for all its tabs, which the answers need. It asks the
// other windows on their event streams and says what they hold on the asking window's; that window asks its user, and
// its request comes again with what was answered. Every answer is followed by another round of questions, and the hub
// goes only when a round finds nothing that isn't named.

/** A file a window holds unsaved, and a mark of its text as it was then (client/otherWindows.ts). */
export type Named = { path: string; stamp: string };
export type Held = { window: string; files: Named[] };
/** What a save left unsaved, and why; `silent`: its window didn't answer. */
export type Left = { file: string; why?: string; silent?: true };
/** What a round of questions found: what the other windows hold, those that didn't answer, what a save left. */
export type Found = { held: Held[]; silent: string[]; left: Left[] };
/** What was answered for what the others hold: what the question named, and the windows it said didn't answer. */
export type Answered = { answer: "save" | "drop"; named: Held[]; silent: string[] };
/** What a request that switches says of the other windows. `check`: the asking window has unsaved files of its own, so
 *  it hears of the others' before anything switches; `others`: the answer; `round`: the round it has seen. */
export type Said = { check?: true; others?: Answered; round?: number };
/** What the server asks one window: what it holds, then to save or to drop some of it. `hub` is the hub's tag
 *  (hubTag.ts): a page on another one holds nothing of this one. */
export type Asked = { hub: string } & (
  | { do: "tell" }
  | { do: "save"; files: string[] }
  | { do: "drop"; files: Named[] }
);
/** As it comes on the window's event stream; its answer names `ask`. */
export type Question = { type: "windows"; ask: number } & Asked;
/** A round's end, on the asking window's event stream. */
export type Told = { type: "windows"; do: "found"; round: number } & Found;
/** One file of one window, in the state it was named in. */
const mark = (window: string, f: Named) => JSON.stringify([window, f.path, f.stamp]);
/** Whether what a round found keeps the hub: a file a save left, or a file or a window that didn't answer that `said`
 *  doesn't name, which with nothing said yet is any at all. */
export function holdsBack(found: Found, said?: Answered): boolean {
  const named = new Set(said?.named.flatMap((h) => h.files.map((f) => mark(h.window, f))));
  return (
    found.left.length > 0 ||
    found.held.some((h) => h.files.some((f) => !named.has(mark(h.window, f)))) ||
    found.silent.some((w) => !said?.silent.includes(w))
  );
}
/** A window's answer: what it holds, or what it still holds after a save, and why. */
export type Answer = { files?: Named[]; unsaved?: { file: string; why?: string }[] };
