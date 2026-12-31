// The routes that work without a hub: what is open and switching it, the hubs this machine knows, recent files,
// the shared settings, About, the apps and the sessions running.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { HubError, SCHEMA, UnreadHub, exampleAbove } from "../hub.ts";
import {
  addRecent,
  defaultFolder,
  dropRecent,
  hubAbove,
  infos,
  known,
  readConfigFile,
  recent,
  settings,
  tilde,
} from "../knownHubs.ts";
import { broughtBy, removeBrought } from "../hubPackages.ts";
import { appReopen, paperboat, registryApps } from "../paperboatCli.ts";
import { paperboatVersion } from "../control.ts";
import { say } from "../../shared/messages.ts";
import { HUB_HEADER, hubTag } from "../../shared/hubTag.ts";
import type { Answered, Named } from "../../shared/otherWindows.ts";
import { type Ctx, list, type Routes, Reply, refusal } from "./context.ts";

/** The hub `folder` is in, or null. The one that is open (`open`) stays the one while its hub.toml can't be read. */
function hubOrOpen(folder: string, open?: string): string | null {
  try {
    return hubAbove(folder);
  } catch (e) {
    if (open && e instanceof UnreadHub && fs.realpathSync(e.dir) === open) return open;
    throw e;
  }
}

/** A plain folder becomes a hub by `paperboat hub new`, which takes what the folder's apps had in their own trash into
 *  the hub's. The command trusts the hub it makes; a folder may be another's, so it is trusted no more at once.
 *  Returns what the command had to leave in the old trash. */
async function makeHub(folder: string): Promise<{ path: string; why: string }[]> {
  const own = path.join(folder, ".paperboat");
  if (fs.lstatSync(own, { throwIfNoEntry: false })?.isSymbolicLink())
    throw new HubError(say("malachite.msg.hub-folder-link", { path: own }));
  // the folder's name, without what no hub's name has, and never an option
  const name = path
    .basename(folder)
    .replace(/\s*["\\\n]+\s*/g, " ")
    .replace(/^[\s-]+/, "")
    .trim();
  const made = await paperboat(["hub", "new", name || "Hub", "--in", folder]);
  // A Paperboat before 0.17.0 has no `hub untrust`: taking the hub off its list takes the trust too, and opening it
  // lists it again
  await paperboat(["hub", "untrust", folder]).catch(() => paperboat(["hub", "remove", folder]));
  return Array.isArray(made.trashLeft) ? made.trashLeft : [];
}

/** The files a window names, as a request or an answer gives them. */
const namedIn = (v: unknown): Named[] => list(v).map((f) => ({ path: String(f?.path), stamp: String(f?.stamp) }));
/** What a request says was answered for what the other windows hold. */
const answeredIn = (v: any): Answered | undefined =>
  v
    ? {
        answer: v.answer === "drop" ? "drop" : "save",
        named: list(v.named).map((h) => ({ window: String(h?.window), files: namedIn(h?.files) })),
        silent: list(v.silent).map(String),
      }
    : undefined;

/** Before the hub goes for the one in `to` (null: none), for every window of it: what the page's other windows hold
 *  unsaved (malachite#541). A 409 says they are asked, which the page hears the end of on its event stream; its request
 *  comes again, and goes on once a round found nothing it doesn't name, with what to do as the hub goes. A request
 *  that names no window (a script's) asks no one. */
function othersFirst({ body, current, windows, real }: Ctx, to: string | null): { no: Reply } | { going?: () => void } {
  const open = current(),
    from = body.window;
  if (!open || typeof from !== "string" || (to !== null && real(to) === open.hub.root)) return {};
  const hub = hubTag(open.hub.id, open.hub.root),
    said = answeredIn(body.others);
  const going = said?.answer === "drop" ? () => windows.drop(said.named, hub) : undefined;
  if (body.check !== true && !windows.others(from).length) return { going };
  if (typeof body.round === "number" && windows.lets(body.round, from, hub, said)) return { going };
  const asked = windows.ask(from, hub, said);
  return { no: new Reply(409, { ...refusal(say("malachite.msg.windows-asked")), asked }) };
}

export const workspaceRoutes: Routes<Ctx> = {
  "GET /api/workspace": async ({ workspace, ask, current, req }) => {
    const hub = current()?.hub,
      named = req.headers[HUB_HEADER];
    return {
      workspace: workspace(),
      home: os.homedir(),
      // what the open hub has to say once (a line it added to its .gitignore), in the catalogue's words; kept for a
      // page on that hub, not said to one still on another
      notices: hub && (named === undefined || named === hubTag(hub.id, hub.root)) ? hub.takeNotices() : [],
      ...(ask && { notHub: { name: path.basename(ask), path: ask } }),
    };
  },
  // { id }: a known hub; { path }: a folder or a file (its hub), { path, make: true }: a plain folder made a hub; {}: close
  "POST /api/workspace": async (c) => {
    const { body, workspace, switchTo, current } = c;
    if (typeof body.id === "string") {
      const h = infos().find((x) => x.id === body.id);
      if (!h) throw new HubError(say("malachite.msg.no-such-hub"), 404);
      // with a `problem` the folder is there: its hub.toml says why it can't be opened
      if (h.missing && !h.problem)
        throw new HubError(say("malachite.msg.hub-folder-missing", { name: h.name, path: h.shown }), 410);
      const first = othersFirst(c, h.path);
      if ("no" in first) return first.no;
      await switchTo(h.path, first.going);
      return { workspace: workspace() };
    }
    if (typeof body.path !== "string") {
      const first = othersFirst(c, null);
      if ("no" in first) return first.no;
      await switchTo(null, first.going);
      return { workspace: null };
    }
    const typed = body.path.trim();
    if (!/^(\/|~(\/|$)|[A-Za-z]:[\\/])/.test(typed)) throw new HubError(say("malachite.msg.whole-path"));
    const abs = path.resolve(typed.replace(/^~(?=$|[\\/])/, os.homedir()));
    if (!fs.existsSync(abs)) {
      dropRecent({ kind: "hub", path: abs });
      dropRecent({ kind: "file", path: abs });
      throw new HubError(say("malachite.msg.path-not-there", { path: tilde(abs) }), 404);
    }
    const isFile = fs.statSync(abs).isFile(),
      folder = isFile ? path.dirname(abs) : abs;
    const inExample = exampleAbove(folder),
      hub = hubOrOpen(folder, current()?.hub.root);
    if (!hub && body.make === true && inExample)
      throw new HubError(
        say("malachite.msg.folder-in-example", { name: path.basename(folder), example: inExample.id }),
        403,
      );
    // Malachite works in hubs only: a plain folder asks to become one (the page's NotAHub)
    if (!hub && body.make !== true)
      return new Reply(409, {
        ...refusal(say("malachite.msg.folder-not-a-hub", { name: path.basename(folder) })),
        notHub: { name: path.basename(folder), path: folder },
      });
    const first = othersFirst(c, hub ?? folder);
    if ("no" in first) return first.no;
    const left = hub ? [] : await makeHub(folder);
    await switchTo(hub ?? folder, first.going);
    if (left.length)
      current()!.hub.notice(
        say("malachite.msg.old-trash-left", { left: left.map((t) => `${t.path} (${t.why})`).join(", ") }),
      );
    const open = isFile
      ? path.relative(current()!.hub.root, fs.realpathSync(abs)).split(path.sep).join("/")
      : undefined;
    if (open) addRecent({ kind: "file", path: path.join(current()!.hub.root, open), hub: current()!.hub.id });
    return { workspace: workspace(), open };
  },
  "GET /api/hubs": async () => infos(),
  // removing a hub from the list: what only it brought is offered first; the removal takes away the packages ticked,
  // then `paperboat hub remove` forgets the hub and its trust
  "POST /api/hubs/brought": async ({ body }) => {
    const id = String(body.id),
      k = known().find((h) => h.id === id);
    return k ? await broughtBy(id, k.path, (a) => paperboat(a, undefined, 60_000)) : { remove: [], stays: [] };
  },
  "POST /api/hubs/remove": async ({ body }) => {
    const id = String(body.id),
      k = known().find((h) => h.id === id);
    const names = Array.isArray(body.packages) ? body.packages.map(String) : [];
    const done =
      k && names.length
        ? await removeBrought(id, k.path, (a) => paperboat(a, undefined, 30 * 60_000), names)
        : { removed: [], failed: [] };
    if (k) await paperboat(["hub", "remove", k.path], undefined, 60_000); // off the list, and trusted no more
    return done;
  },
  // what a window holds unsaved, or still does after saving: its answer to the server's question; or `gone`, its
  // goodbye (windows.ts)
  "POST /api/windows/answer": async ({ body, windows }) => {
    if (body.gone === true) windows.left(String(body.window));
    else
      windows.answered(Number(body.ask), String(body.window), {
        files: namedIn(body.files),
        unsaved: list(body.unsaved).map((u) => ({
          file: String(u?.file),
          ...(typeof u?.why === "string" && { why: u.why }),
        })),
      });
    return {};
  },
  "POST /api/hubs/new": async (c) => {
    const { body, workspace, switchTo } = c;
    // New hub…: Paperboat makes it (`hub new`: one made here is trusted), in ~/Documents/paperboat/<name>, and Malachite
    // works in it
    const name = String(body.name ?? "").trim();
    const dir = defaultFolder(name);
    if (fs.existsSync(dir)) throw new HubError(say("malachite.msg.hub-folder-exists", { path: dir }), 409);
    // `paperboat` takes a word that begins with -- for an option, and has nothing that ends its options
    if (name.startsWith("--"))
      throw new HubError(say("malachite.msg.bad-request", { why: "A hub's name can't begin with --" }));
    const first = othersFirst(c, dir);
    if ("no" in first) return first.no;
    await paperboat(["hub", "new", name, "--in", dir], undefined, 60_000);
    await switchTo(dir, first.going);
    return { workspace: workspace() };
  },
  "GET /api/recent": async () => ({ version: 1, recent: recent() }),
  "POST /api/recent": async ({ body, need }) => {
    // a file the page opened, in the open hub
    const { hub } = need();
    addRecent({ kind: "file", path: hub.resolve(String(body.path)), hub: hub.id });
    return {};
  },
  "POST /api/recent/clear": async () => {
    dropRecent();
    return {};
  },
  "GET /api/settings": async () => settings(),
  // a patch, the keys that changed: `paperboat settings set` merges it under the lock every app's writes share
  // (another app's keys stay; last writer wins per key); the kit's schema checks the values as the page reads them
  "PUT /api/settings": async ({ body }) => {
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw new HubError(say("malachite.msg.bad-request", { why: "a patch: the settings that changed" }));
    return await paperboat(["settings", "set"], JSON.stringify(body), 10_000);
  },
  "GET /api/config": async () => {
    return readConfigFile(); // malachite.toml: the editor settings and Files' choice as kept before settings.json, read once to move them
  },
  // About: the hub format and Paperboat's version (null: not installed); never starts paperboatd
  "GET /api/about": async () => ({ format: SCHEMA, paperboat: await paperboatVersion() }),
  "POST /api/launcher": async ({ body }) => {
    // Manage runtimes…; Show in Packages (a package made); an app that isn't installed or is too old; Paperboat's
    // own update, where that comes first
    const page = ["packages", "apps"].includes(body.page) ? body.page : "runtimes";
    await paperboat(["launcher", ...(body.page === "update" ? ["--update"] : ["--page", page])]);
    return {};
  },
  // everything the manifests offer, installed or not, for Ctrl K, and from here on when it changes; null: a Paperboat
  // before 0.16.1 has no list
  "GET /api/list": async ({ control }) => {
    await control.follow();
    return await paperboat(["list"], undefined, 10_000).catch(() => null);
  },
  // dry run or run of updating or installing an app while it is open (`paperboat app update|install <app> --reopen`)
  "POST /api/apps/reopen": async ({ body }) => {
    const action = body.action;
    const app = typeof body.app === "string" ? body.app : "";
    const example = typeof body.example === "string" ? body.example : "";
    const dry = body.dry === true;
    if ((action !== "update" && action !== "install") || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(app))
      throw new HubError(say("malachite.msg.bad-request", { why: "action (update or install) and app" }), 400);
    if (example && (example.startsWith("-") || /[\x00-\x1f\x7f]/.test(example)))
      throw new HubError(say("malachite.msg.bad-request", { why: "an example id" }), 400);
    return await appReopen(action, app, { dry, ...(example ? { example } : {}) });
  },
  // another app's page on the open hub, else on its Start page
  "POST /api/apps/page": async ({ body, current }) => {
    const app = String(body.app);
    if (!(await registryApps()).some((a) => a.name === app && a.installed))
      throw new HubError(say("malachite.msg.app-not-installed", { app }), 409);
    const s = await paperboat(["app", "open", app, current()?.hub.root ?? "--start", "--no-open"]);
    return { url: s.url.replace(/\/?$/, "/") };
  },
  "GET /api/apps": async ({ url }) => await registryApps(url.searchParams.has("fresh")).catch(() => []),
  "GET /api/sessions": async () => {
    return await paperboat(["session", "list"], undefined, 10_000).catch(() => []); // what runs now: Switch app…
  },
};
