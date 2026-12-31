// The page and its server across a short loss (malachite#558): Malachite started again, a network gone for a moment.
// The page keeps asking who answers at its address, and goes on by itself once its own hub does: a new event stream,
// what it shows read again, what is typed saved. Until then it sends nothing, and never anything to another hub: every
// answer to `/api/` says which server it is from, and a request names the one it is for, and the hub. A server that has
// switched hubs leaves the page nowhere to go on: it is loaded again, or waits for its own hub while something in it
// isn't saved. `Disconnected.tsx` is what the user sees. The kit's eventStream follows one server for good, so each
// connection has an address of its own.
import { newId } from "@paperboatlab/ui";
import { goneBy as whoTookOut, hubGoneWords } from "@paperboatlab/ui/gone-words";
import {
  eventStream,
  heardServer,
  type Listen,
  onServerReplaced,
  SERVER_HEADER,
  serverReplaced,
} from "@paperboatlab/ui/workspace";
import { HUB_HEADER, hubTag } from "../shared/hubTag.ts";
import type { Question, Told } from "../shared/otherWindows.ts";
import { appBase, GONE, type Gone, guest, goneBy, sayCells, sharedHub } from "./guest.ts";
import { toast } from "./help.ts";
import { answerWindows, goodbye, heardWindows } from "./otherWindows.ts";

/** "lost": nothing answers; "other": something else does, or another server on another hub; "switched": the server
 *  opened another hub than the page's, or closed it; a guest's: signed out, the hub closed, taken out of it. */
export type Way = "here" | "lost" | "other" | "switched" | "taken-out" | Gone;
type Hub = { hub: string; root: string } | null;

let way: Way = "here",
  since = 0; // when it stopped being "here"
let id: string | undefined; // the server's
let place: string | undefined; // the hub the page is on, as a request names it; "": the Start page
// a guest's `root` is the hub's name, which may change, and their server shares one hub
const placeOf = (h: Hub) => (h ? hubTag(h.hub, guest ? "" : h.root) : "");
/** `h` isn't the hub the page is on. A page on a hub is on that one until it is loaded again. */
const elsewhere = (h: Hub) => !!place && placeOf(h) !== place;
/** The page may show this hub now (null: the Start page): its first, or the one it is on. */
export function showsHub(h: Hub): boolean {
  if (elsewhere(h)) return false;
  place = placeOf(h);
  return true;
}
/** The page's address without what belonged to its hub, for it to be loaded again. */
export function freshUrl(): URL {
  const url = new URL(location.href);
  for (const k of ["open", "mode", "view", "root", "example", "name", "to"]) url.searchParams.delete(k);
  url.hash = "";
  return url;
}

const told = new Set<() => void>(),
  backs = new Set<() => void>(),
  lefts = new Set<() => void>();
const on = (set: Set<() => void>, f: () => void) => {
  set.add(f);
  return () => void set.delete(f);
};
export const onWay = (f: () => void) => on(told, f);
export const wayNow = () => way;
export const lostSince = () => since;
/** The server is back: what the page shows may be old, and what is typed waits to be saved. */
export const onBack = (f: () => void) => on(backs, f);
/** The server is on another hub than the page, or on none. */
export const onLeft = (f: () => void) => on(lefts, f);
/** The page keeps what it has, sending and hearing nothing, until its own hub is open again. */
export const waitForHub = () => {
  missed = true;
  lose("switched");
};

// ── the event stream ──

const hearing = new Set<(e: any) => void>();
let turn = 0,
  opened = 0,
  soon = 0, // how long until the stream is opened again, while it keeps breaking with the server there
  joined = false, // a stream has been open before
  heard = 0, // when anything last came on it: the server says it is there every ten seconds
  spoke = false, // something has come on the stream as it is now
  later: ReturnType<typeof setTimeout> | undefined,
  stop: (() => void) | undefined;
export const windowId = newId(); // a page over plain http has it too
const stream = () => {
  const q = new URLSearchParams({ window: windowId });
  if (turn) q.set("again", String(turn));
  return `${appBase}/events?${q}`;
};
let led: boolean | undefined;
/** Whether the share of another server on this computer leads the notes, as this one said last: maybe before the part of
 *  the page that asks was there. */
export const ledNow = () => led;
/** An event to the page as if the server had sent it. */
export const tell = (e: Record<string, unknown>) => {
  if (e.type === "alive" && !sharedHub()) return;
  // the windows of the hub, before it closes or switches (also while this one waits for another): another one asks what
  // this one holds unsaved, or a round this one asked for is over
  if (e.type === "windows")
    return e.do === "found" ? heardWindows(e as Told) : void answerWindows(e as Question, e.hub === place, windowId);
  if (way === "switched") {
    // what is said now is about the other hub
    if (e.type === "workspace") void look();
    return;
  }
  if (e.type === "joined") {
    // the browser opens a broken stream again by itself, and what was said between the two is lost
    if (joined) {
      missed = true;
      void look();
    }
    joined = true;
    if (sharedHub()) for (const h of [...hearing]) h(e);
    return;
  }
  if (e.type === "signed-out" || e.type === "hub-closed") return refusedAs(e.type);
  if (e.type === "cells") sayCells(String(e.cells));
  if (e.type === "shared") led = !!e.on;
  for (const h of [...hearing]) h(e);
};
function openStream() {
  clearTimeout(later);
  stop?.();
  stop = undefined;
  if (!hearing.size) return;
  opened = heard = Date.now();
  spoke = false;
  const off = [
    onServerReplaced(() => void look(), stream()),
    eventStream(stream())((event) => {
      // Socket edits can continue when the stream carrying write failures stalls.
      heard = Date.now();
      spoke = true;
      tell(event);
    }),
  ];
  stop = () => {
    for (const f of off) f();
  };
}
/** The server has no stream for this window, though the page's may look open (a proxy can hold one that ended): another
 *  one, which says anew what may run from here. A stream that nothing has come on yet is on its way, and waited for. */
function renewStream() {
  if (!spoke) return;
  turn++;
  if (id !== undefined) heardServer(stream(), id);
  openStream();
}
/** The server's events (files, cells, runtimes, the log), over a WebSocket; one stream for the page, whichever connection it is. */
export const listen: Listen = (f) => {
  hearing.add(f);
  if (hearing.size === 1) openStream();
  return () => {
    hearing.delete(f);
    if (!hearing.size) openStream();
  };
};
/** A network that only drops what is sent breaks no stream and ends no request: no word for this long, and the page
 *  asks. A request waits less, and one that does no harm twice (it reads, saves a file, or makes
 *  a version before a save) is given up once nothing answers: what waits for it would wait for ever. */
const SILENT_MS = 25_000,
  SLOW_MS = 10_000;
const silent = () => stop !== undefined && Date.now() - heard > SILENT_MS;
if (typeof window !== "undefined") {
  setInterval(() => way === "here" && silent() && void look(), 5000);
  // the hub's other windows wait for one whose stream broke, not for one that went (one kept to come back to hasn't)
  addEventListener("pagehide", (e) => e.persisted || guest || void goodbye(windowId));
}
const pending = new Set<AbortController>();
/** The name the kit knows the server by now (its settings' requests). */
export const serverName = stream;

// ── who answers ──

let takenBy = ""; // who took this guest out of the hub
export const takenOutBy = () => takenBy;
const takenOutError = () => Object.assign(new Error(hubGoneWords(takenBy).join(" ")), { status: 401 });
/** Paperboat's answer to somebody who was taken out of a shared hub says who did it. */
function takenOut(status: number, body: unknown): boolean {
  const by = guest ? whoTookOut(status, body) : undefined;
  if (by === undefined) return false;
  takenBy = by;
  return true;
}

/** Paperboat refuses a page that isn't signed in by the status alone (Malachite's own share says it too). */
const signedOut = (status: number) => !!guest && status === 401;
/** What a request throws while others' page can't go on. */
const goneError = (g: Gone) => Object.assign(new Error(toast(GONE[g]).title), { id: GONE[g], status: 401 });

/** The hub the page is on, on a request: the server answers for that hub only. */
const onHub = (headers: Headers) => {
  if (place && !guest) headers.set(HUB_HEADER, place);
  return headers;
};

/** Who answers at the page's address, and the server's id; `moved`: the page's server, on another hub by now, `left`:
 *  than the one the page is on. */
async function who(): Promise<{ way: Way; id?: string; moved?: boolean; left?: boolean }> {
  let r: Response, j: { id?: string; workspace?: Hub } | undefined;
  try {
    r = await fetch(appBase + "/api/workspace", {
      cache: "no-store",
      headers: onHub(new Headers()), // so the server keeps the new hub's notices for a page that shows it
      signal: AbortSignal.timeout(5000),
    });
    // what isn't JSON is another's answer; one that breaks off or comes too late is none
    j = await r.json().catch((e) => {
      if (!(e instanceof SyntaxError)) throw e;
    });
  } catch {
    return { way: "lost" };
  }
  const gone = goneBy(j?.id);
  if (gone) return { way: gone };
  if (takenOut(r.status, j)) return { way: "taken-out" };
  if (signedOut(r.status)) return { way: "signed-out" };
  if (r.status >= 500) return { way: "lost" }; // something between here and there, with nothing behind it
  if (!r.ok || !j || j.workspace === undefined) return { way: "other" };
  const server = r.headers.get(SERVER_HEADER) ?? undefined,
    moved = place !== undefined && placeOf(j.workspace) !== place;
  if (moved && (server === undefined || server !== id)) return { way: "other" };
  return { way: "here", id: server, moved, left: elsewhere(j.workspace) };
}

let asking: Promise<void> | undefined,
  timer: ReturnType<typeof setTimeout> | undefined,
  missed = false, // something asked of the server, or said by it, was lost since
  back = 0; // when the server last answered again
/** Asks who answers now; again every second until it is the page's own hub (every five after a minute). */
export function look(): Promise<void> {
  if (asking) return asking;
  clearTimeout(timer);
  asking = who().then((w) => {
    asking = undefined; // what comes of it may ask again
    if (w.left) for (const f of lefts) f();
    else if (w.moved)
      tell({ type: "workspace" }); // a hub opened where there was none, and the page is about to hear it
    else if (w.way === "here") goOn(w.id);
    // who was taken out is told so until they are in again, whatever answers meanwhile
    else lose(way === "taken-out" ? way : w.way);
  });
  return asking;
}
function lose(w: Way) {
  if (way === "here") since = Date.now();
  clearTimeout(timer);
  timer = setTimeout(() => void look(), Date.now() - since < 60_000 ? 1000 : 5000);
  if (w === way) return;
  way = w;
  if (w === "lost" || w === "other" || w === "switched") for (const p of pending) p.abort();
  for (const f of told) f();
}
function goOn(server: string | undefined) {
  const same = way === "here" && server === id;
  id = server;
  if (!same || silent() || serverReplaced(stream())) {
    missed = true;
    // one that breaks as soon as it opens, the server being there, is opened less and less often
    soon = same && Date.now() - opened < soon + 5000 ? Math.min(30_000, soon * 2 || 1000) : 0;
    turn++;
    if (id !== undefined) heardServer(stream(), id);
    clearTimeout(later);
    later = setTimeout(openStream, soon);
  }
  way = "here";
  if (!missed) return; // it only takes its time
  missed = false;
  back = Date.now();
  if (!same) for (const f of told) f();
  for (const f of backs) f();
}
if (typeof window !== "undefined")
  for (const e of ["online", "pageshow", "visibilitychange"])
    (e === "visibilitychange" ? document : window).addEventListener(e, () => way !== "here" && void look());

/** A request the server never answered, or that the page didn't send. `again`: the window says so (Disconnected.tsx),
 *  and reads and saves everything again once the server is back; `read`: so nothing of this one is left to say. */
export class NoAnswer extends Error {
  id = "malachite.msg.not-answering";
  again: boolean;
  read: boolean;
  constructor(again: boolean, read: boolean) {
    super(toast("malachite.msg.not-answering").title);
    this.again = again;
    this.read = read;
  }
}

/** A request the page sends by another way than `ask`'s (a dropped file, which says how far it is), with what `ask` puts
 *  on one: refused at once while the server isn't there, and the server looked for when no answer came. */
export async function askBy(
  input: string,
  send: (url: string, headers: Record<string, string>) => Promise<Response>,
): Promise<Response> {
  if (way === "taken-out") throw takenOutError();
  if (way === "lost" || way === "other" || way === "switched") throw new NoAnswer(true, false);
  if (way !== "here") throw Object.assign(new Error(toast(GONE[way]).title), { id: GONE[way], status: 401 });
  const headers = onHub(new Headers());
  if (id !== undefined) headers.set(SERVER_HEADER, id);
  let r: Response;
  try {
    r = await send(appBase + input, Object.fromEntries(headers));
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    void look();
    throw new NoAnswer(true, false);
  }
  await heardRefusal(r, false);
  return r;
}

/** `fetch` from the page's own server and from no other. `waiting`: asked also by a page that waits for its own hub,
 *  which asks for nothing but what is open and its own hub again (OtherPlace.tsx). */
export async function ask(input: string, init: RequestInit = {}, waiting = false): Promise<Response> {
  const read = (init.method ?? "GET") === "GET";
  if (way === "lost" || way === "other" || (way === "switched" && !waiting)) throw new NoAnswer(true, read);
  if (way === "taken-out") throw takenOutError();
  // "switched" is here only for a request that a waiting window may make
  if (way !== "here" && way !== "switched") throw goneError(way);
  const headers = onHub(new Headers(init.headers));
  if (id !== undefined) headers.set(SERVER_HEADER, id);
  const ctl = new AbortController(),
    slow = setTimeout(() => void look().then(again), SLOW_MS);
  // the server answers others by now, and never this one: it went with a connection that is no more, so once more
  const again = () =>
    setTimeout(() => {
      if (way !== "here" || read || !pending.has(ctl)) return;
      missed = true;
      ctl.abort();
      void look();
    }, 2000);
  if (
    read ||
    init.method === "PUT" ||
    input.startsWith("/api/live/") ||
    /^\/api\/versions\/(keep|checkpoint)$/.test(input)
  )
    pending.add(ctl);
  let r: Response;
  try {
    r = await fetch(appBase + input, { ...init, headers, signal: ctl.signal });
    const body = await r.blob(); // whole, or no answer: the network may go in the middle of it
    r = new Response(body.size ? body : null, { status: r.status, statusText: r.statusText, headers: r.headers });
  } catch {
    // tried again just now, by a server that is there: said as any failure is, and tried less often
    const first = Date.now() - back > 5000;
    missed = true;
    if (ctl.signal.aborted) throw new NoAnswer(true, read);
    if (first) void look();
    else setTimeout(() => void look(), SLOW_MS);
    throw new NoAnswer(first, read);
  } finally {
    clearTimeout(slow);
    pending.delete(ctl);
  }
  const from = r.headers.get(SERVER_HEADER);
  if (from && from !== id) {
    if (id !== undefined) {
      void look();
      throw new NoAnswer(true, read);
    }
    id = from;
  }
  const refused = await heardRefusal(r, read);
  if (refused?.noStream) renewStream();
  return r;
}

/** What a refusal says of the connection itself: the server is on another hub by now, and did nothing (the page hears
 *  it, and holds what was typed), or Paperboat refused somebody who was taken out. Else the refusal's body. */
async function heardRefusal(r: Response, read: boolean) {
  const refused =
    r.status === 409 || r.status === 401
      ? await r
          .clone()
          .json()
          .catch(() => undefined)
      : undefined;
  if (takenOut(r.status, refused)) {
    lose("taken-out");
    throw takenOutError();
  }
  if (signedOut(r.status)) {
    lose("signed-out");
    throw goneError("signed-out");
  }
  if (refused?.id === "malachite.msg.other-hub") {
    missed = true;
    void look();
    throw new NoAnswer(true, read);
  }
  return refused;
}

/** A request refused because the sign-in ended or the hub was closed, or the event stream said so. */
export function refusedAs(g: Gone | undefined) {
  if (guest && g && way !== g && way !== "taken-out") lose(g);
}
