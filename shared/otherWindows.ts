// What a window that is about to close or switch the hub hears of the page's other windows, and says of them
// (malachite#541): the server holds the switch back and names what they hold unsaved, the page asks, and the request
// comes again with the answer. An answer's files are the ones each window itself named.

/** What one window holds unsaved in the hub. */
export type Held = { window: string; files: string[] };
/** `silent`: how many windows didn't answer in time. */
export type Others = { held: Held[]; silent: number };
/** What a request that switches says of the other windows: `check`, the asking window has a question of its own, so
 *  nothing switches and it is told what they hold; `others`, what was answered for what they hold. */
export type Said = { check?: true; others?: { answer: "save" | "drop"; held: Held[] } };
/** What the server asks one window: what it holds, then to save or to drop these files. `hub` is the hub's tag
 *  (hubTag.ts): a page on another one holds nothing of this one. */
export type Asked = { hub: string } & ({ do: "tell" } | { do: "save" | "drop"; files: string[] });
/** As it comes on the window's event stream; its answer names `ask`. */
export type Question = { type: "windows"; ask: number } & Asked;
/** A window's answer: what it holds, or what it still holds after a save, and why. */
export type Answer = { files?: string[]; unsaved?: { file: string; why?: string }[] };
