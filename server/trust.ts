// Hubs you trust: a hub's own packages (`hub.toml [packages]`, `{ path =
// "packages/<name>" }`) install silently when it opens only in a hub you trust: one made on this computer (`hub new`),
// or one you marked trusted (`hub trust`, Settings › Hub). Kept in your settings, `$PAPERBOAT_HOME/trusted-hubs.json`,
// never in the hub, so a hub can't trust itself. Keyed on the hub's canonical folder together with its id: a hub.toml
// can claim any id, and a copy of a trusted hub in another folder is not trusted.
import fs from "node:fs";
import path from "node:path";
import { writeWhole } from "@paperboatlab/ui/write-server";
import { withLock } from "./fileLock.ts";
import { paperboatHome } from "./hub.ts";

export type Trusted = { id: string; path: string; at: number };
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

function read(): { hubs: Trusted[]; asked: Asked[] } {
  let j: any;
  try {
    j = JSON.parse(fs.readFileSync(file(), "utf8"));
  } catch {
    j = null;
  }
  const ok = (x: any) => !!x && typeof x.id === "string" && typeof x.path === "string";
  return {
    hubs: Array.isArray(j?.hubs) ? j.hubs.filter(ok) : [],
    asked: Array.isArray(j?.asked) ? j.asked.filter(ok) : [],
  };
}

function write(hubs: Trusted[], asked = read().asked) {
  writeWhole(file(), `${JSON.stringify({ version: 1, hubs, asked }, null, 2)}\n`);
}
const save = (hubs: Trusted[]) => write(hubs);

/** The hubs you trust, as kept. */
export const trustedHubs = (): Trusted[] => read().hubs;

/** You were asked about this hub's own package at this version (in this folder). */
export function askedBefore(id: string, root: string, name: string, version: string): boolean {
  const at = canonical(root);
  return read().asked.some((a) => a.id === id && a.path === at && a.name === name && a.version === version);
}
/** You were asked about these: not again until a new version comes. */
export function markAsked(id: string, root: string, list: { name: string; version: string }[]) {
  const at = canonical(root);
  withHubLists(() => {
    const { hubs, asked } = read();
    const kept = asked.filter((a) => !(a.id === id && a.path === at && list.some((x) => x.name === a.name)));
    write(hubs, [...kept, ...list.map((x) => ({ id, path: at, name: x.name, version: x.version }))]);
  });
}

/** The hub in `root` claiming `id` is one you trust: both match, the folder as it really is. */
export function isTrusted(id: string, root: string): boolean {
  const at = canonical(root);
  return trustedHubs().some((h) => h.id === id && h.path === at);
}

/** Trust the hub in `root` claiming `id` (once). */
export function trust(id: string, root: string) {
  const at = canonical(root);
  withHubLists(() =>
    save([
      ...trustedHubs().filter((h) => !(h.id === id && h.path === at)),
      { id, path: at, at: Math.floor(Date.now() / 1000) },
    ]),
  );
}

/** Trust the hub in `root` no more; `id` given, only its entry for that folder. */
export function untrust(root: string, id?: string) {
  const at = canonical(root);
  withHubLists(() => save(trustedHubs().filter((h) => !(h.path === at && (id === undefined || h.id === id)))));
}

/** A hub Malachite moved: its trust goes with it, from its old folder to its new one. */
export function moveTrust(id: string, from: string, to: string) {
  const was = path.resolve(from);
  withHubLists(() => {
    const list = trustedHubs();
    if (!list.some((h) => h.id === id && (h.path === was || h.path === canonical(from)))) return;
    save([
      ...list.filter((h) => !(h.id === id && (h.path === was || h.path === canonical(from)))),
      { id, path: canonical(to), at: Math.floor(Date.now() / 1000) },
    ]);
  });
}
