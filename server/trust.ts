// Hubs you trust: a hub's own packages (`hub.toml [packages]`, `{ path = "packages/<name>" }`) install silently when it
// opens only in a hub you trust: one made on this computer (`hub new`, New hub…), or one you marked trusted (`hub trust`,
// Settings › Hub). Only there, too, the scripts of a hub's web pages and of its site export (`/page/`, `/site/`) read the
// hub's files: elsewhere they run and read none. Paperboat keeps the list, `$PAPERBOAT_HOME/trusted-hubs.json`, by a
// hub's real folder together with its id: Malachite asks it to trust a hub (`paperboat hub trust`), and reads it by the
// kit's `isTrustedHub`. In the same file Malachite keeps the versions of a hub's own packages you were asked about.
import fs from "node:fs";
import path from "node:path";
import { writeWhole } from "@paperboatlab/ui/write-server";
import { say } from "../shared/messages.ts";
import { withLock } from "./fileLock.ts";
import { HubError, paperboatHome } from "./hub.ts";

/** A hub's own package at a version you were asked about (asked once per new version). */
export type Asked = { id: string; path: string; name: string; version: string };

const file = () => path.join(paperboatHome(), "trusted-hubs.json");

/** Holds the lock of the list of hubs and the list of trusted ones while `fn` reads, changes and writes one of them: two
 *  at once would each write the list without the other's change. `paperboat hub` takes the same lock. */
export const withHubLists = <T>(fn: () => T): T => withLock(path.join(paperboatHome(), "hubs.lock"), fn);

/** A folder as trust keys it: links resolved, no trailing separator; as it is when it doesn't exist (yet). */
export function canonical(p: string): string {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

/** The file as it is: empty when there is none, null when it can't be read. */
function read(): Record<string, unknown> | null {
  let text: string;
  try {
    text = fs.readFileSync(file(), "utf8");
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "ENOENT" ? { version: 1, hubs: [] } : null;
  }
  try {
    const j = JSON.parse(text);
    return j && typeof j === "object" && !Array.isArray(j) ? j : null;
  } catch {
    return null;
  }
}
const askedIn = (j: Record<string, unknown> | null): Asked[] =>
  (Array.isArray(j?.asked) ? j.asked : []).filter(
    (x) => !!x && typeof x.id === "string" && typeof x.path === "string",
  ) as Asked[];

/** You were asked about this hub's own package at this version (in this folder). */
export function askedBefore(id: string, root: string, name: string, version: string): boolean {
  const at = canonical(root);
  return askedIn(read()).some((a) => a.id === id && a.path === at && a.name === name && a.version === version);
}
/** You were asked about these: not again until a new version comes. The rest of the file stays as it is; one that can't
 *  be read is left alone, and the question comes again. */
export function markAsked(id: string, root: string, list: { name: string; version: string }[]) {
  const at = canonical(root);
  withHubLists(() => {
    const j = read();
    if (!j) return;
    const kept = askedIn(j).filter((a) => !(a.id === id && a.path === at && list.some((x) => x.name === a.name)));
    const asked = [...kept, ...list.map((x) => ({ id, path: at, name: x.name, version: x.version }))];
    writeWhole(file(), `${JSON.stringify({ ...j, asked }, null, 2)}\n`);
  });
}

/** Trusts the hub in `root`, or trusts it no more, as Paperboat does it. One before 0.17.0 has no command for it: then
 *  nothing changes, and the words say so. */
export async function setTrusted(root: string, trusted: boolean, run: (args: string[]) => Promise<unknown>) {
  try {
    await run(["hub", trusted ? "trust" : "untrust", root]);
  } catch (e) {
    const msg = (e as { extra?: { msg?: unknown } }).extra?.msg;
    if (msg !== "paperboat.msg.no-command-in-group") throw e;
    throw new HubError(say("malachite.msg.trust-needs-paperboat", { needs: "0.17.0" }), 501);
  }
}
