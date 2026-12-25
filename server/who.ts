// Who a request is from, for what the hub keeps of it: its log, its versions, a new note's author. Only someone signed in
// to a shared hub (share.ts) has a name of their own here; anything else is the hub's author, as ever. It follows the
// request through what it starts (a cell's run), so nothing has to hand it on. And what they may not change goes with
// them: a route that writes more files than it is given asks here for each.
import { AsyncLocalStorage } from "node:async_hooks";

/** `name`: as they typed it at sign-in, anyone's text. `guest`: their sign-in's id, so that someone who signs in under
 *  another's name, or the hub's author's, can be told apart. */
export type Who = { name: string; guest: string; color?: number };
/** Throws when they may not change the file or folder `rel` (`move`: nor what is under it), or not `read` it. */
export type Check = (rel: string, how: "read" | "write" | "move") => void;

/** Whether a cell of theirs may still start; `runs`: whether one that runs already may go on. */
export type Permit = (runs?: boolean) => boolean;
const now = new AsyncLocalStorage<{ who: Who; check: Check; julia?: Permit }>();
/** Present only for an explicitly authorised request through the hub gateway. */
export const juliaPermit = () => now.getStore()?.julia;
export const actAs = <T>(who: Who, check: Check, run: () => T, julia?: Permit): T =>
  now.run({ who, check, julia }, run);
/** A delayed save by the hub's author may run inside another person's request. */
export const asAuthor = <T>(run: () => T): T => now.exit(run);
/** Who acts now; undefined: the hub's author. */
export const whoActs = (): Who | undefined => now.getStore()?.who;
/** Refuses a change of `rel` that who acts now may not make. The hub's author may make every one. */
export const checkWho: Check = (rel, how) => now.getStore()?.check(rel, how);
const may = (how: "read" | "write") => (rel: string) => {
  try {
    checkWho(rel, how);
    return true;
  } catch {
    return false;
  }
};
/** Whether who acts now may change `rel`, for what is left as it is when they may not. */
export const mayWrite = may("write");
/** Whether who acts now may read `rel`, for a name that isn't said to them when they may not. */
export const mayRead = may("read");
