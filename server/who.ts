// Who a request is from, for what the hub keeps of it: its log, its versions, a new note's author. Only someone signed in
// to a shared hub (share.ts) has a name of their own here; anything else is the hub's author, as ever. It follows the
// request through what it starts (a cell's run), so nothing has to hand it on.
import { AsyncLocalStorage } from "node:async_hooks";

/** `name`: as they typed it at sign-in, anyone's text. `guest`: their sign-in's id, so that someone who signs in under
 *  another's name, or the hub's author's, can be told apart. */
export type Who = { name: string; guest: string };

const now = new AsyncLocalStorage<Who>();
export const actAs = <T>(who: Who, run: () => T): T => now.run(who, run);
/** Who acts now; undefined: the hub's author. */
export const whoActs = (): Who | undefined => now.getStore();
