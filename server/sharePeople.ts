// Who is signed in to a hub shared with `--share` (share.ts), and who of them has it open now: one `Person` per sign-in,
// with the name they typed and their open pages' event streams. Kept in memory only: a restart signs everybody out.
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import type http from "node:http";
import path from "node:path";
import { broadcast } from "./responses.ts";
import { sha } from "./shareCode.ts";

export const SESSION_MS = 7 * 86400_000;
const NAME_MAX = 60;

/** Someone signed in. `name` is whatever they typed, anyone's text: escape it wherever it is shown. */
export type Person = {
  /** For others to know them by: says nothing of their cookie. */
  id: string;
  color?: number;
  name: string;
  /** When the sign-in ends, and the developer code it was made with (a new code ends it). */
  until: number;
  code: string;
  /** What Paperboat says this person may do (`X-Paperboat-Person-May`). None: a `--share` guest, or a Paperboat that
   *  says it once for everybody (share.ts, `mayRun`). */
  may?: "edit" | "run";
  /** The event streams (`/events`) of their open pages; none: not connected now. */
  streams: Set<http.ServerResponse>;
  /** The results files being written that their pages follow: each ends when they leave. */
  follows: Set<http.ServerResponse>;
};

/** A name as typed, on one line and not endless, without what doesn't show or turns text around, nor the < and > that
 *  Git takes out of an author; "": none (a name has a letter or a digit). */
export const personName = (typed: string) => {
  const name = [
    ...typed
      .normalize("NFC")
      .replace(/[\p{C}\p{Zl}\p{Zp}<>]/gu, " ")
      .replace(/\s+/g, " ")
      .trim(),
  ]
    .slice(0, NAME_MAX)
    .join("")
    .trim();
  return /[\p{L}\p{N}]/u.test(name) ? name : "";
};

/** Each name's colour (1 to 5) as the people here have it: by where it stands in the hub's `.paperboat/people.json`, or
 *  would stand once live.ts puts it there. Read only: live.ts writes that file. */
export function nameColors(root: string): (name: string) => number {
  let list: unknown;
  try {
    list = JSON.parse(fs.readFileSync(path.join(root, ".paperboat", "people.json"), "utf8"));
  } catch {
    /* none yet */
  }
  const names = Array.isArray(list) ? list.filter((n) => typeof n === "string").slice(-500) : [];
  return (name) => ((names.includes(name) ? names.indexOf(name) : names.length) % 5) + 1;
}

export class People {
  readonly gateway = new Map<string, Person>();
  private by = new Map<string, Person>(); // by their token's hash: the token itself is only in their cookie
  private now: () => number;
  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  /** Signs someone in; the token for their cookie. */
  add(name: string, code: string): string {
    const token = randomBytes(32).toString("base64url");
    this.by.set(sha(token).toString("hex"), {
      id: randomBytes(9).toString("base64url"),
      name,
      until: this.now() + SESSION_MS,
      code,
      streams: new Set(),
      follows: new Set(),
    });
    return token;
  }

  /** Whose token it is, while their sign-in holds: made with `code`, the hub's now, and not over. */
  find(token: string, code: string | null): Person | null {
    const p = this.by.get(sha(token).toString("hex"));
    return p && p.until > this.now() && p.code === code ? p : null;
  }

  /** Who has the hub open now. */
  connected(): Person[] {
    return [...this.by.values(), ...this.gateway.values()].filter((p) => p.streams.size || p.follows.size);
  }

  /** The sign-ins that are over (their time, or another code than `code`), taken out. */
  ended(code: string | null): Person[] {
    const over = [...this.by].filter(([, p]) => p.code !== code || p.until <= this.now());
    for (const [k] of over) this.by.delete(k);
    return over.map(([, p]) => p);
  }

  /** Says `e` on the streams of `to`. */
  tell(to: Iterable<Person>, e: Record<string, unknown>) {
    const s = `data: ${JSON.stringify(e)}\n\n`;
    for (const p of to) broadcast(p.streams, s);
  }
}
