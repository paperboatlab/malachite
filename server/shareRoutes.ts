// What someone on another computer may do in a hub shared with `--share` (server/share.ts): every route of the server is
// in one of three lists here, and one in none is refused, so a new route stays closed to others until someone adds it
// (test/shareRoutes.test.ts fails while one is in no list). An open route names its fields that hold a path in the hub:
// those are checked here before the route runs. And what a route answers others instead of its own answer, where its
// own says where things are on the computer.
import fs from "node:fs";
import path from "node:path";
import { say } from "../shared/messages.ts";
import { type Event, Hub, HubError, configFile, isViewPath, OWN_FILES } from "./hub.ts";
import { conflictsIn } from "./knownHubs.ts";
import { fileRoutes } from "./routes/fileRoutes.ts";
import type { HubCtx, Routes } from "./routes/context.ts";

/** An open route's fields (in its body, or its query) that hold a path in the hub, or a list of them. `read`: what
 *  Files shows. `write`: also not in a package of the hub's own. `move`: also not a folder that holds one. `never`:
 *  fields that reach outside the hub, refused when they are given. */
export type Fields = { read?: string[]; write?: string[]; move?: string[]; never?: string[] };

/** "GET page": the app's own page, its scripts, styles and fonts (dist/). */
export const OPEN: Record<string, Fields> = {
  "GET page": {},
  "GET /events": {},
  "GET /api/workspace": {},
  "GET /api/hub": {},
  "GET /api/about": {},
  // notes and files
  "GET /api/tree": {},
  "GET /api/index": {},
  "GET /api/note": { read: ["path"] },
  "PUT /api/note": { write: ["path"] },
  "POST /api/note": { write: ["dir"], never: ["template"] }, // a template is a file outside the hub
  "POST /api/create": { write: ["path"] },
  "POST /api/create/undo": { move: ["paths", "dirs"] },
  "POST /api/folder": { write: ["path"] },
  "POST /api/icon": { write: ["path"] },
  "POST /api/move": { move: ["from", "to"] },
  "POST /api/prop": { write: ["path"] },
  "POST /api/seal": { write: ["path"] },
  "GET /api/links": { read: ["path"] },
  "GET /api/link-impact": { read: ["path"] },
  "POST /api/rewrite-links": { write: ["from", "to"] },
  "GET /api/raw": { read: ["path"] },
  "GET /api/station": { read: ["path"] },
  "POST /api/upload": { write: ["path"] },
  "GET /api/log": {},
  // the views: their routes take a view file's path and no other
  "GET /api/views": {},
  "PUT /api/view": {},
  "POST /api/view/trash": {},
  "POST /api/view/rename": {},
  // the trash and the versions
  "POST /api/trash": { move: ["path", "prune"] },
  "GET /api/trash": {},
  "POST /api/trash/restore": { move: ["to"] },
  "POST /api/trash/delete": {},
  "POST /api/trash/empty": {},
  "GET /api/versions": { read: ["path"] },
  "GET /api/version-diff": { read: ["path"] },
  "POST /api/versions/checkpoint": {},
  "POST /api/versions/restore": { write: ["path"] },
  // Malachite reader, and a note as one page, sent back (never written to a folder)
  "GET /api/reader/conf": {},
  "GET /api/reader/contents": {},
  "GET /api/reader/page": {},
  "GET /api/reader/search": {},
  "POST /api/reader/note-html": { read: ["path"], never: ["to"] },
};

/** Code on this computer: open only with `--share-cells`. */
export const CELLS: Record<string, Fields> = {
  "POST /api/run": { read: ["path"] },
  "POST /api/run-all": { read: ["path"] },
  "POST /api/clear": { read: ["path"] },
  "POST /api/interrupt": {},
  "POST /api/restart": {},
  "GET /api/runtimes": {},
  "POST /api/ask": {},
};

/** Only from this computer: other folders and hubs, its settings, its packages and apps, what is outside the hub. */
export const CLOSED: readonly string[] = [
  "GET /page/", // a web page of the hub, with its scripts
  "GET /site/", // the site export, a folder outside the hub
  "POST /api/workspace",
  "GET /api/hubs",
  "POST /api/hubs/brought",
  "POST /api/hubs/remove",
  "POST /api/hubs/new",
  "GET /api/recent",
  "POST /api/recent",
  "POST /api/recent/clear",
  "GET /api/settings",
  "PUT /api/settings",
  "GET /api/config",
  "POST /api/launcher",
  "GET /api/apps",
  "POST /api/apps/open",
  "GET /api/sessions",
  "GET /api/examples",
  "POST /api/examples/open",
  "POST /api/examples/plan",
  "POST /api/examples/install",
  "POST /api/examples/copy",
  "POST /api/hub/config",
  "POST /api/hub/reader",
  "POST /api/hub/packages/open",
  "POST /api/hub/packages/check",
  "POST /api/hub/trust",
  "POST /api/hub/packages/answer",
  "POST /api/hub/packages/ask",
  "POST /api/hub/packages/install",
  "GET /api/packages/installed",
  "POST /api/hub/packages/add",
  "POST /api/hub/packages/takeoff",
  "GET /api/templates",
  "POST /api/make/files",
  "POST /api/make/dry",
  "POST /api/make",
  "POST /api/make/install",
  "POST /api/make/pack",
  "GET /api/reader/export",
  "POST /api/reader/export",
  "POST /api/reader/export/reveal",
  "POST /api/reveal",
  "POST /api/machine",
];

/** What `route` takes from another computer, or the refusal: closed, unknown, or a cell's without `cells`. */
export function openRoute(route: string, cells: boolean): Fields {
  if (Object.hasOwn(OPEN, route)) return OPEN[route];
  if (!Object.hasOwn(CELLS, route)) throw new HubError(say("malachite.msg.share-closed"), 403);
  if (!cells) throw new HubError(say("malachite.msg.share-cells-off"), 403);
  return CELLS[route];
}

const LISTS = new Set(["paths", "dirs", "prune"]);

/** A request's fields, each path in them checked: one that isn't what Files shows, or that a change may not touch, is
 *  refused. The query and the body both, whichever the route reads. */
export function checkFields(f: Fields, url: URL, body: unknown, hub: Hub) {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  for (const k of f.never ?? [])
    if ((b[k] !== undefined && b[k] !== null) || url.searchParams.has(k))
      throw new HubError(say("malachite.msg.share-closed"), 403);
  for (const how of ["read", "write", "move"] as const)
    for (const k of f[how] ?? []) {
      const given = [...url.searchParams.getAll(k), ...(LISTS.has(k) && Array.isArray(b[k]) ? b[k] : [b[k]])];
      for (const p of given) {
        if (p === undefined || p === null) continue;
        // the route makes a string of it, which may read as another path than the one checked here
        if (typeof p !== "string") throw new HubError(say("malachite.msg.bad-request", { why: `${k} is a path` }));
        checkPath(hub, p, how);
      }
    }
}

const under = (p: string, dir: string) => p === dir || p.startsWith(`${dir}/`);

/** The folders of the hub's own packages, in lower case: Malachite installs them on the computer (without asking, in a
 *  hub you trust), so others change nothing in them. `packages/`, and every folder hub.toml names. */
function ownPackages(hub: Hub): string[] {
  let toml = "";
  try {
    toml = fs.readFileSync(configFile(hub.root), "utf8");
  } catch {
    /* none */
  }
  const named = [...toml.matchAll(/path"?\s*=\s*(["'])(.*?)\1/g)].map((m) =>
    path.relative(hub.root, path.resolve(hub.root, m[2])).split(path.sep).join("/"),
  );
  return ["packages", ...named].map((p) => p.toLowerCase()).filter((p) => p && !p.startsWith(".."));
}

/** A path from another computer: in the hub (`resolve`), and never a hidden one, as it is written or where a link
 *  leads: `.git` and `.env` are not the hub's notes, and what is written in `.git` runs on the computer. The hub's own
 *  files that Files shows (its settings, its views) can be read. */
export function checkPath(hub: Hub, p: string, how: "read" | "write" | "move") {
  const abs = hub.resolve(p);
  for (const rel of new Set([hub.rel(abs), hub.rel(hub.real(abs))])) {
    const hidden = rel.split("/").some((s) => s.startsWith("."));
    const shown = how === "read" && (OWN_FILES.some((f) => rel === `.malachite/${f}`) || isViewPath(rel));
    if (hidden && !shown) throw new HubError(say("malachite.msg.share-hidden", { path: p }), 403);
    if (how === "read" || !rel) continue;
    const low = rel.toLowerCase();
    if (ownPackages(hub).some((d) => under(low, d) || (how === "move" && under(d, low))))
      throw new HubError(say("malachite.msg.share-packages", { path: p }), 403);
  }
}

const outside = (v: unknown) => typeof v === "string" && /^([/~]|[A-Za-z]:[\\/])/.test(v);

/** A line of the hub's log without the places outside the hub it names (where a file was copied to). */
export function plainEvent(e: Event | { damaged: string }): Event | { damaged: string } {
  if ("damaged" in e) return { damaged: e.damaged.split(":")[0] };
  if (!e.details) return e;
  return { ...e, details: Object.fromEntries(Object.entries(e.details).filter(([, v]) => !outside(v))) };
}

/** What these routes answer another computer: the hub by its name, never by its folder; the log's lines plain. */
export const ANSWERS: Routes<HubCtx> = {
  "GET /api/workspace": async ({ hub }) => ({
    workspace: {
      kind: "hub",
      root: hub.name,
      name: hub.name,
      hub: hub.id,
      ...(hub.example ? { example: hub.example } : {}),
    },
    home: "",
  }),
  "GET /api/hub": async ({ hub }) => ({
    ...hub.conf,
    root: hub.name,
    shown: hub.name,
    place: "local",
    conflicts: conflictsIn(hub.root),
    ...(hub.example ? { example: hub.example } : {}),
  }),
  "GET /api/log": async ({ url, hub }) => hub.events(Number(url.searchParams.get("limit") ?? 200)).map(plainEvent),
  "GET /api/links": async (c) => {
    const r = (await fileRoutes["GET /api/links"](c)) as { history: (Event | { damaged: string })[] };
    return { ...r, history: r.history.map(plainEvent) };
  },
};

/** A server event as another computer hears it, or null: the hub's files, views, log and outputs, a session's state
 *  where cells run; nothing of the computer's (its settings, its packages, its container engine, a hub opening). */
export function plainMessage(e: Record<string, unknown>, cells: boolean): Record<string, unknown> | null {
  if (e.type === "files" || e.type === "views" || e.type === "cell") return e;
  if (e.type === "log") return { type: "log", event: plainEvent(e.event as Event) };
  if (e.type === "session" && cells) return e;
  return null;
}
