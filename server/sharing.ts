// Who wrote what in a shared hub is known only to the server that shares it (edits.ts), until it has made their
// versions. Another program that makes one first (a second Malachite, a restore from the command line) puts all of it
// under the owner's name, and then it stands there twice (malachite#687). So that server says where it is, in a file
// beside the hub's history, and the others ask it for the versions before they make their own. One that was killed
// doesn't answer: they go on without it. `paperboat hub restore` asks too, in the same way (hub_history.cpp in
// Paperboat): the two change together.
import { randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import type http from "node:http";
import path from "node:path";
import { alive } from "./fileLock.ts";
import type { Hub } from "./hub.ts";
import { paperboatHome } from "./knownHubs.ts";
import { real } from "./shareCode.ts";

/** The server's process and port, the folder of the hub (a copied one keeps the id), and what a request has to carry. */
type Sharing = { pid: number; port: number; root: string; key: string };
const KEY = "x-paperboat-versions";
const ROUTE = "/api/versions/checkpoint";
/** Another server tells this one of a Keep mine in a window of its own, for the windows here (malachite#562). */
export const REPLACED = "/api/versions/replaced";
/** A save wrote over another window's lines (fileRoutes.ts): `version` has the file as it was before. */
export type Replaced = { type: "replaced"; path: string; version: string; window: string };
/** How long the versions may take: a server that is stopped, not killed, takes the request and never answers. */
const ANSWER_MS = 15_000;
const own = randomBytes(16).toString("hex");

export const sharingFile = (id: string) => path.join(paperboatHome(), "hubs", id, "sharing.json");
function read(id: string): Sharing | undefined {
  try {
    const at = JSON.parse(fs.readFileSync(sharingFile(id), "utf8"));
    return Number.isInteger(at?.pid) && Number.isInteger(at.port) && typeof at.key === "string" ? at : undefined;
  } catch {
    return undefined;
  }
}

/** This server shares `hub`, and answers on `port`. */
export function shares(hub: Hub, port: number) {
  const file = sharingFile(hub.id),
    tmp = `${file}.${process.pid}.tmp`,
    at: Sharing = { pid: process.pid, port, root: real(hub.root), key: own };
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(at), { mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    console.error(`malachite: ${file}: ${(e as Error).message}`); // the others make their versions as if nobody shared it
  }
}
/** It doesn't any more. */
export function sharesNot(hub: Hub) {
  if (read(hub.id)?.key === own) fs.rmSync(sharingFile(hub.id), { force: true });
}
/** Whether a request to this server is another program's, for the versions. */
export const asksVersions = (req: http.IncomingMessage) => req.headers[KEY] !== undefined;
export function mayAsk(req: http.IncomingMessage): boolean {
  const key = Buffer.from(String(req.headers[KEY]));
  return (
    req.method === "POST" &&
    (req.url === ROUTE || req.url === REPLACED) &&
    key.length === own.length &&
    timingSafeEqual(key, Buffer.from(own))
  );
}

/** The server that shares `hub`, as far as can be told without asking it: its process is there. */
export function sharer(hub: Hub): Sharing | undefined {
  const at = read(hub.id);
  return at && alive(at.pid) && at.root === real(hub.root) ? at : undefined;
}
/** Has the server that shares `hub` make the versions of who wrote in it. False: none does, or it can't. */
export async function sharerVersions(hub: Hub): Promise<boolean> {
  const at = sharer(hub);
  if (!at) return false;
  try {
    const r = await fetch(`http://127.0.0.1:${at.port}${ROUTE}`, {
      method: "POST",
      headers: { [KEY]: at.key },
      signal: AbortSignal.timeout(ANSWER_MS),
    });
    return ((await r.json()) as { made?: unknown }).made === true;
  } catch (e) {
    // nobody listens there: it was killed, and another program has its number
    if (((e as Error).cause as NodeJS.ErrnoException | undefined)?.code === "ECONNREFUSED")
      if (read(hub.id)?.key === at.key) fs.rmSync(sharingFile(hub.id), { force: true });
    return false;
  }
}

/** Has the server that shares `hub` tell its windows of `e` too; none does, or it is gone: nothing to tell. */
export async function tellSharer(hub: Hub, e: Replaced): Promise<void> {
  const at = sharer(hub);
  if (!at) return;
  try {
    await fetch(`http://127.0.0.1:${at.port}${REPLACED}`, {
      method: "POST",
      headers: { [KEY]: at.key, "content-type": "application/json" },
      body: JSON.stringify(e),
      signal: AbortSignal.timeout(ANSWER_MS),
    });
  } catch {
    /* it has stopped: its windows with it */
  }
}
