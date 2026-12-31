// The app server's API (server/main.ts), typed for the page.
import { appBase } from "./guest.ts";
import type { MakeDry } from "@paperboatlab/ui/packages";
import { sha256Hex } from "@paperboatlab/ui/pbr/node";
import type { Ask, Brought, Installed } from "./hubAsk.ts";
import type { HubNeedRow } from "./hubNotice.ts";
import type { TemplateShelf } from "./templateWords.ts";
import type { Example, RuntimeSession } from "@paperboatlab/ui";
import { editorFromToml } from "@paperboatlab/ui/editor";
import { shownIn } from "./filesShown.ts";
import type { Arranged, SlideFile, SlideSettings } from "../shared/slides.ts";
import { withoutBom } from "../shared/text.ts";
import type { Said } from "../shared/otherWindows.ts";
import type { HubPlace } from "@paperboatlab/ui/hub";
import type { FileOpReason, FileOps, Stamp } from "@paperboatlab/ui/files";
import { httpSettingsIO, type SettingsIO, type AppSession, type RecentStore } from "@paperboatlab/ui/workspace";
import type { RegistryApp } from "./files.tsx";
import { ask, askBy, listen, NoAnswer, refusedAs, serverName, windowId } from "./connection.ts";
import { goneBy, guest, guestSettings, noCells, unasked } from "./guest.ts";
import { docsUrl } from "./help.ts";
import type { Contents } from "../shared/reader/contents.ts";
import type {
  Cell,
  Entry,
  Item,
  Lang,
  LinkImpact,
  LinksRewritten,
  Made,
  Output,
  Props,
  ReaderConf,
  ReaderKey,
  Run,
  StaleLinks,
  StationInfo,
  Trashed,
  VersionDiffResponse,
  ViewFile,
} from "../shared/types.ts";

export { listen, NoAnswer };
export type { Cell, Entry, Item, Lang, Made, Output, Props, Run, StaleLinks, Trashed };
/** A hub's packages as it opens (server/hubPackages.ts's Opened). */
export type HubPackages = {
  hub: string;
  author: string;
  trusted: boolean;
  installed: Installed[];
  failed: { name: string; version: string; why: string }[];
  ask: Ask[];
  clash: { name: string; have: string | null; from: string | null }[];
  notice: HubNeedRow[];
};
/** A station package (.pst), and the flows in the hub that use its station. */
export type Station = StationInfo & { flows: string[] };
export type NoteData = {
  path: string;
  text: string;
  props: Props;
  body: string;
  title: string;
  cells: Cell[];
  sealed: boolean;
  intact?: boolean;
  /** false: the file isn't UTF-8, and `text` has � where it isn't. */
  utf8?: false;
  /** The hub keeps versions. */
  versions: boolean;
  outputs: Record<string, Run>;
};
export type LogEvent =
  | { time: string; actor: string; color?: number; action: string; target?: string; details?: Record<string, unknown> }
  | { damaged: string };
export type Links = {
  links: { link: string; path: string | null }[];
  backlinks: { path: string; count: number; title: string; context: string }[];
  history: LogEvent[];
};
export type Session = RuntimeSession & {
  runtime: string;
  lang: Lang;
  running: { note: string; title?: string; path?: string; since?: string }[];
};
/** The open hub's settings (.paperboat/hub.toml) and where it is. */
export type HubConf = {
  id: string;
  name: string;
  schema: number;
  author: string;
  created: string;
  keep: "90d" | "1y" | "always";
  ignore: string;
  root: string;
  shown: string;
  place: Place;
  conflicts: string[];
};
/** A hub this machine knows ($PAPERBOAT_HOME/hubs.toml). */
export type Place = Exclude<HubPlace, "remote" | "server">;
export type KnownHub = {
  id: string;
  path: string;
  shown: string;
  place: Place;
  name: string;
  missing?: boolean;
  /** With `missing`: the folder is there and is no hub. */
  notHub?: boolean;
  /** With `missing`: the folder is there and its hub.toml can't be read: why. */
  problem?: string;
  conflicts?: string[];
  notes?: number;
};
/** What Malachite works in (the kit's `Workspace`): a hub, or nothing (the Start page). `example`: an example opened where it
 *  is (paperboat-examples), read-only: the server refuses every change. The server knows it however the window was opened
 *  (paperboat's PAPERBOAT_EXAMPLE). */
export type Workspace = {
  kind: "hub";
  root: string;
  name: string;
  hub: string;
  example?: { id: string; name?: string };
};
/** Opening a workspace: the hub, and the file to open in it (a file opened from outside). */
export type Entered = { workspace: Workspace | null; open?: string };
/** `color`: the person's (1 to 5). `outside`: the changes were made outside Malachite, by nobody Malachite knows. */
export type Version = { id: string; time: string; author: string; what: string; color?: number; outside?: boolean };
export type Peek = { sessions: Session[]; runtimes: { name: string; version: string }[] };

/** A refusal's HTTP status as undo in Files reads it (the kit's FileOpReason): something in the way, the file gone,
 *  its trash entry gone; anything else the server's usual refusal. */
const REASONS: Record<number, FileOpReason> = { 409: "taken", 404: "missing", 410: "trash-gone" };

async function call<T>(method: string, url: string, body?: unknown, waiting = false, keepalive = false): Promise<T> {
  const none = unasked(method, url); // from another computer (guest.ts): what it would be refused
  if (none !== undefined) return none as T;
  const r = await ask(
    url,
    {
      method,
      // the server takes a change only as JSON, one that says nothing more included
      headers: method === "GET" ? {} : { "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      keepalive, // of a request that must outlive its page
    },
    waiting,
  );
  const j = await r.json().catch(() => ({ error: r.statusText }));
  // a refusal names its catalogue message (shared/messages.ts): its toast offers Learn more on the docs' page
  if (!r.ok) throw refused(r, j);
  return j as T;
}
/** A refusal, as the page throws it. */
function refused(r: Response, j: { error?: string; id?: string; install?: unknown; needs_app?: unknown }) {
  refusedAs(goneBy(j.id));
  return Object.assign(new Error(j.error ?? r.statusText), {
    body: j,
    status: r.status,
    reason: REASONS[r.status] ?? "refused",
    install: j.install,
    needs_app: j.needs_app,
    ...(j.id ? { id: j.id, help: docsUrl(j.id) } : {}),
  });
}
const q = (p: string) => encodeURIComponent(p);

// the kit's own SHA-256: `crypto.subtle` is there on localhost and https only, and a save works on plain http too
const textHash = (text: string) => sha256Hex(new TextEncoder().encode(withoutBom(text)));

/** The new name of a file a request was refused for, because a rename or a move took it there (server's Moved). */
export const wentTo = (e: unknown): string | undefined => {
  const to = (e as { body?: { moved?: unknown } }).body?.moved;
  return (e as { status?: number }).status === 409 && typeof to === "string" ? to : undefined;
};
/** A save refused because the file moved on (server's MovedOn): the text it holds now. */
export const movedOn = (e: unknown): string | undefined => {
  const t = (e as { status?: number; body?: { text?: unknown } }).body?.text;
  return (e as { status?: number }).status === 409 && typeof t === "string" ? t : undefined;
};

/** When this window last asked for each file it then had: a trash entry older than that took another of its name. */
export const askedAt = new Map<string, number>();
async function asked<T>(p: string, answer: Promise<T>): Promise<T> {
  const at = Date.now(),
    got = await answer;
  askedAt.set(p, at);
  return got;
}

/** `write` at a file's name; one renamed or moved since the page last heard is written under its new name. */
async function following<T>(p: string, write: (p: string) => Promise<T>): Promise<T> {
  try {
    return await write(p);
  } catch (e) {
    const to = wentTo(e);
    if (to === undefined) throw e;
    return following(to, write);
  }
}

/** A file as it is on the disk, whole. */
const raw = (p: string) =>
  asked(
    p,
    ask(`/api/raw?path=${q(p)}`).then(async (r) => {
      if (!r.ok) throw refused(r, await r.json().catch(() => ({})));
      return r;
    }),
  );

/** Bytes into the hub: a new file gets a free name; `replace` sends the old one to the trash first, "there" is refused
 *  besides when that one was renamed, moved or is gone, and "copy" is a new file under the name typed (Save as). */
async function upload(p: string, body: Blob, replace: boolean | "there" | "copy" = false) {
  const over = replace === "copy" ? "&copy=1" : replace ? `&replace=1${replace === "there" ? "&there=1" : ""}` : "";
  const r = await ask(`/api/upload?path=${q(p)}${over}`, { method: "POST", body });
  const j = await r.json().catch(() => ({ error: r.statusText }));
  if (!r.ok) throw refused(r, j);
  return j as { path: string };
}

/** A file dropped on Files, into a new one at `p`: `send` posts it (the kit's sendFile). Refused as "taken" where a
 *  name is, and the kit takes the next free one. */
async function addFile(p: string, send: (url: string, headers: Record<string, string>) => Promise<Response>) {
  const r = await askBy(`/api/upload?path=${q(p)}&new=1`, send);
  const j = await r.json().catch(() => ({ error: r.statusText }));
  if (!r.ok) throw refused(r, j);
  return j as { path: string; expect?: Stamp };
}
/** What a drop makes anew is "taken" only where the name is, and then tried under the next one: any other 409 (no hub
 *  open, another server at this address) is said. */
function onlyName(e: unknown): never {
  const x = e as { id?: string; reason?: string };
  if (x.reason === "taken" && x.id !== "malachite.msg.file-exists") x.reason = "refused";
  throw e;
}

/** What each file read as text was last read from: a text whose file has gone is copied from these bytes. */
const readFrom = new Map<string, { text: string; bytes: Blob }>();
/** The file that is no text, as it was last read while it showed: what a copy of it takes, should it go. */
let held: { path: string; bytes?: Blob } | undefined;
/** A bigger one isn't kept: a film plays as it comes, and isn't fetched whole beside that. */
const HELD_MAX = 25 << 20;

export const api = {
  addFile: (p: string, send: Parameters<typeof addFile>[1]) => addFile(p, send).catch(onlyName),
  addFolder: (p: string) =>
    call<{ path: string; expect?: Stamp }>("POST", "/api/folder", { path: p, new: true }).catch(onlyName),
  hub: () => call<HubConf>("GET", "/api/hub"),
  hubs: () => call<KnownHub[]>("GET", "/api/hubs"),
  hubSet: (key: "name" | "author" | "keep" | "ignore", value: string) =>
    call<HubConf>("POST", "/api/hub/config", { key, value }),
  /** How Malachite reader shows the hub (.paperboat/reader.toml): Settings › Hub › Reader. */
  readerConf: () => call<ReaderConf>("GET", "/api/reader/conf"),
  /** One of its keys set; "" (or its default) takes it out of the file. */
  readerSet: (key: ReaderKey, value: string) => call<ReaderConf>("POST", "/api/hub/reader", { key, value }),
  /** The hub's packages as it opens: its own installed for you when you trust it, else the question. */
  hubPackagesOpen: () => call<HubPackages>("POST", "/api/hub/packages/open", {}),
  hubPackagesAnswer: (a: { install: string[]; trust: boolean; asked: { name: string; version: string }[] }) =>
    call<{ installed: Installed[]; failed: { name: string; version: string; why: string }[]; notice: HubNeedRow[] }>(
      "POST",
      "/api/hub/packages/answer",
      a,
    ),
  /** The NeedsNotice's rows checked again, and its Install: the hub's own from its folder (`path`), else from an index. */
  hubPackagesCheck: () => call<{ notice: HubNeedRow[]; trusted: boolean }>("POST", "/api/hub/packages/check", {}),
  /** Trust this hub: its own packages install and update without asking, its web pages read the hub's files (kept in
   *  your settings). */
  hubTrust: (trusted: boolean) => call<{ trusted: boolean }>("POST", "/api/hub/trust", { trusted }),
  /** Make a package: `paths` as listed (taken or not), else the hub's files something takes. */
  makeFiles: (paths?: string[]) =>
    call<{ path: string; takes: string | null; kind: string | null }[]>(
      "POST",
      "/api/make/files",
      paths ? { paths } : {},
    ),
  /** The dry run (`package make --dry-run`) as the kit's MakePackage takes it, with `installed`: the package of that
   *  name you have already, else null. `to`: the folder it would go in, none the hub's packages/; `there` says whether
   *  the package's folder is in it already. */
  makeDry: (name: string, files: string[], to?: string) =>
    call<MakeDry>("POST", "/api/make/dry", { name, files, folder: to }),
  makePackage: (o: { name: string; files: string[]; licence: string; where: "hub" | "folder"; folder?: string }) =>
    call<Made>("POST", "/api/make", o),
  /** Install it for me now: a folder this server's make wrote; how many add-ons it installed. */
  installMade: (folder: string) => call<{ installed: number }>("POST", "/api/make/install", { folder }),
  /** Save as .pbpkg… (`package pack`): into that folder. */
  packPackage: (folder: string, to: string) => call<{ file?: string }>("POST", "/api/make/pack", { folder, to }),
  /** Show in Packages: the Launcher on its Packages page. */
  showPackages: () => call<{}>("POST", "/api/launcher", { page: "packages" }),
  /** The Launcher on its Apps page, where an app is installed or updated. */
  showApps: () => call<{}>("POST", "/api/launcher", { page: "apps" }),
  /** The Launcher at Paperboat's update, where a newer app or package wants that first. */
  showUpdate: () => call<{}>("POST", "/api/launcher", { page: "update" }),
  /** Dry run of updating or installing an app while it is open (`paperboat app update|install <app> --reopen --dry-run`). */
  planAppReopen: (action: "install" | "update", app: string) =>
    call<unknown>("POST", "/api/apps/reopen", { action, app, dry: true }),
  /** Update or install an app while it is open and open the example afterwards (`--reopen --example`). */
  runAppReopen: (action: "install" | "update", app: string, example: string) =>
    call<unknown>("POST", "/api/apps/reopen", { action, app, example }),
  /** What a hub's need would update too (its install's dry run): from an index, or the hub's own folder (`path`). */
  hubPackagesPlan: (a: { package: string; version: string; path?: string }, opts?: { reopen?: boolean }) =>
    call<unknown>("POST", "/api/hub/packages/install", { ...a, dry: true, ...(opts?.reopen ? { reopen: true } : {}) }),
  /** Paperboat's list (`paperboat list`): what the manifests offer, installed or not; null from an older Paperboat. */
  list: () => call<unknown>("GET", "/api/list"),
  /** The packages you have (`paperboat package list`): Add to this hub…'s choices. */
  installedPackages: () => call<{ name: string; version: string }[]>("GET", "/api/packages/installed"),
  /** Add to this hub…: `name = "^<version you have>"` in hub.toml [packages]; the table's rows again. */
  hubPackageAdd: (name: string) => call<{ notice: HubNeedRow[] }>("POST", "/api/hub/packages/add", { package: name }),
  /** ×: the entry off hub.toml [packages], never an uninstall; the table's rows again. */
  hubPackageTakeOff: (name: string) =>
    call<{ notice: HubNeedRow[] }>("POST", "/api/hub/packages/takeoff", { package: name }),
  /** `ask`: the hub's own in a hub you don't trust, not installed: its question again. */
  hubPackagesInstall: (i: { package: string; version: string; path?: string }, opts?: { reopen?: boolean }) =>
    call<{ ask?: HubPackages }>("POST", "/api/hub/packages/install", {
      ...i,
      ...(opts?.reopen ? { reopen: true } : {}),
    }),
  /** Install all's hub packages: the question again, unless you trust the hub. */
  hubPackagesAsk: (packages: string[]) => call<HubPackages>("POST", "/api/hub/packages/ask", { packages }),
  workspace: () =>
    call<{
      workspace: Workspace | null;
      home: string;
      notHub?: { name: string; path: string };
      notices?: { id: string; title: string; detail?: string }[];
    }>("GET", "/api/workspace"),
  /** { id }: a known hub; { path }: a folder or a file (a plain folder throws with `body.notHub`), `make` makes it a hub; {}: close. */
  // `said`: what was answered for what the page's other windows hold unsaved (shared/otherWindows.ts)
  enter: (to: { id: string } | { path: string; make?: boolean } | Record<string, never>, said?: Said) =>
    call<Entered>("POST", "/api/workspace", { ...to, window: windowId, ...said }),
  hubNew: (name: string, said?: Said) => call<Entered>("POST", "/api/hubs/new", { name, window: windowId, ...said }),
  /** For a window that waits for its own hub (OtherPlace.tsx): what is open now, and its hub opened again. */
  openNow: () => call<{ workspace: Workspace | null }>("GET", "/api/workspace", undefined, true),
  goBack: (path: string, said?: Said) =>
    call<Entered>("POST", "/api/workspace", { path, window: windowId, ...said }, true),
  recent: () => call<RecentStore>("GET", "/api/recent"),
  opened: (p: string) => call("POST", "/api/recent", { path: p }),
  clearRecent: () => call("POST", "/api/recent/clear", {}),
  /** malachite.toml, where the editor settings and Files' choice were kept before settings.json: its path as shown and its text (null while there is none), read once to move them. */
  config: () => call<{ path: string; text: string | null }>("GET", "/api/config"),
  hubForget: (id: string, packages: string[] = []) =>
    call<{ removed: string[]; failed: { name: string; why: string }[] }>("POST", "/api/hubs/remove", { id, packages }),
  /** What removing a hub from the list offers to remove too: what only it brought. */
  hubBrought: (id: string) => call<Brought>("POST", "/api/hubs/brought", { id }),
  /** The registry's apps: the types each opens (apps.toml `opens`) and whether it is installed. */
  apps: (fresh = false) => call<RegistryApp[]>("GET", fresh ? "/api/apps?fresh=1" : "/api/apps"),
  openIn: (app: string, p: string, copy: boolean) =>
    call<{ url: string; folder: string; file: string }>("POST", "/api/apps/open", { app, path: p, copy }),
  /** Another app's page on the open hub, else on its Start page. */
  appPage: (app: string) => call<{ url: string }>("POST", "/api/apps/page", { app }),
  /** What runs now (`paperboat session list`): Switch app… keeps this hub's. */
  sessions: () => call<AppSession[]>("GET", "/api/sessions"),
  versions: (p: string) =>
    call<{ ok: boolean; example?: boolean; full?: boolean; versions: Version[] }>("GET", `/api/versions?path=${q(p)}`),
  restoreVersion: (id: string, p: string) =>
    call<{ id: string | null }>("POST", "/api/versions/restore", { id, path: p }),
  /** What a version would bring back, against the files now: the changed files, and one file's text on both sides.
   *  A file, a folder or (no path) the whole hub. */
  versionDiff: (id: string, p?: string) =>
    call<VersionDiffResponse>("GET", `/api/version-diff?id=${q(id)}${p ? `&path=${q(p)}` : ""}`),
  /** A version now, whatever the idle time left pending (the note switch, an explicit save): its id, or null when
   *  nothing had changed. */
  checkpointHistory: () => call<{ id: string | null }>("POST", "/api/versions/checkpoint", {}),
  /** The file as it is on disk is in a version; refused, with why, when none can have it. */
  keepVersion: (p: string) => call<{}>("POST", "/api/versions/keep", { path: p }),
  about: () => call<{ format: number; paperboat: string | null }>("GET", "/api/about"),
  tree: () => call<Entry[]>("GET", "/api/tree"),
  index: () => call<Item[]>("GET", "/api/index"),
  note: (p: string) => asked(p, call<NoteData>("GET", `/api/note?path=${q(p)}`)),
  text: (p: string) =>
    raw(p).then(async (r) => {
      const bytes = await r.blob(),
        text = await bytes.text();
      readFrom.set(p, { text, bytes });
      return text;
    }),
  /** A file's bytes, as a copy of it takes them. */
  bytes: (p: string) => raw(p).then((r) => r.blob()),
  /** Refused when no file is at `p`; nothing of it is read. */
  there: (p: string) => raw(p).then((r) => void r.body?.cancel()),
  /** Reads `p`, a file that is no text, as it shows; refused when it isn't there. */
  hold: (p: string) =>
    raw(p).then(async (r) => {
      if (Number(r.headers.get("content-length")) > HELD_MAX) {
        held = { path: p };
        void r.body?.cancel();
      } else held = { path: p, bytes: await r.blob() };
    }),
  /** What `hold` kept of `p`. */
  held: (p: string) => (held?.path === p ? held.bytes : undefined),
  /** `text` as a file of `p`'s: the very bytes it was read from, while it is still what was read. */
  asFile: (p: string, text: string) => {
    const had = readFrom.get(p);
    return had?.text === text ? had.bytes : new Blob([text]);
  },
  /** A .pst a note embeds: what it holds (server/station.ts) and the hub's flows on it. */
  station: (p: string) => call<Station>("GET", `/api/station?path=${q(p)}`),
  /** What holds for all of a note's slides (server/slides.ts), and a change of it: what stands after it comes back. */
  slides: (p: string) => call<SlideFile>("GET", `/api/slides?path=${q(p)}`),
  setSlides: (
    p: string,
    set: Partial<SlideSettings> | { arrange: Arranged } | { unarrange: number },
    leaving = false,
  ) => call<SlideFile>("PUT", `/api/slides?path=${q(p)}`, set, false, leaving),
  /** The Views page's files with their text: `.paperboat/views/*.toml` and any still in `views/` (server/hub.ts). */
  views: () => call<{ home: string; files: ViewFile[] }>("GET", "/api/views"),
  /** Writes a view file: the views' own write, the only one that may write in `.paperboat/views/`. */
  saveView: (p: string, text: string) => call<Record<string, never>>("PUT", `/api/view?path=${q(p)}`, { text }),
  /** A view's delete: to the hub's trash (Restore in Trash, or the toast's Undo, brings it back). */
  trashView: (path: string) => call<{ id: string; path: string }>("POST", "/api/view/trash", { path }),
  /** A view's rename: its file `from` becomes `to` (never over a file), named `name`; the rest of it as the file holds it. */
  renameView: (from: string, to: string, name: string) =>
    call<{ path: string }>("POST", "/api/view/rename", { from, to, name }),
  /** Writes the file; `mtime` is the one it has now (its watcher event says the same). `base`: the text the new one
   *  was made on; refused (409, `movedOn` reads the text there now) when the file holds another by now. `over`: it
   *  writes over another's lines, as Keep mine was answered, and the other windows are told. */
  save: (p: string, text: string, base?: string, over?: boolean) =>
    asked(
      p,
      call<{ mtime?: number }>("PUT", `/api/note?path=${q(p)}`, {
        text,
        ...(base !== undefined ? { base: textHash(base) } : {}),
        ...(over && { over: windowId }),
      }),
    ),
  /** A drawing's file, under the name it has by now. `base`: the text it was drawn on, so a file changed meanwhile is
   *  refused (409, `movedOn`; `at` on the error is the name asked); none: a new drawing, written where there is none. */
  saveDrawing: (p: string, text: string, base?: string, over?: boolean) =>
    following(p, (at) =>
      asked(
        at,
        call("PUT", `/api/note?path=${q(at)}`, {
          text,
          ...(base !== undefined && { base: textHash(base) }),
          ...(over && { over: windowId }),
        }),
      ).then(
        () => at,
        (e) => {
          throw Object.assign(e, { at });
        },
      ),
    ),
  /** A file a link names, not written yet, from its starter (shared/starters.ts). */
  createFile: (p: string) => call<{ path: string; dirs: string[]; expect?: Stamp }>("POST", "/api/create", { path: p }),
  create: (dir: string, title: string, kind = "note") =>
    call<{ path: string; expect?: Stamp }>("POST", "/api/note", { dir, title, kind }),
  /** New note from a template: the installed ones, by package; a note made from one. */
  templates: () => call<TemplateShelf[]>("GET", "/api/templates"),
  createFrom: (dir: string, title: string, template: { name: string; file: string }) =>
    call<{ path: string; expect?: Stamp }>("POST", "/api/note", { dir, title, template }),
  folder: (p: string) => call<{ path: string; expect?: Stamp }>("POST", "/api/folder", { path: p }),
  /** `expect` and `undone`: undo in Files (fileOps). What the move carried (a note's diagrams) and the links it
   *  rewrote (`links`: what named the file now names it where it is) come back. */
  /** A folder's icon (an emoji; undefined: Reset icon), its line of .paperboat/icons.toml. */
  setIcon: (path: string, icon?: string) =>
    call<{ icons: Record<string, string> }>("POST", "/api/icon", { path, icon }),
  move: (from: string, to: string, expect?: Stamp, undone = false) =>
    call<{
      path: string;
      expect: Stamp;
      changed: boolean;
      carried: { moved: { from: string; to: string }[]; copied: { path: string }[] };
      links: LinksRewritten;
    }>("POST", "/api/move", { from, to, expect, undone }),
  /** What renaming `path` would rewrite now, and the links that still name it by an old name (renamed outside
   *  Malachite); without one, the latter for the whole hub. */
  linkImpact: (p?: string) => call<LinkImpact>("GET", `/api/link-impact${p ? `?path=${q(p)}` : ""}`),
  /** Rewrite links to this note: the file is at `to`, and links that still name `from` are written to name `to`.
   *  `undo` takes that back. */
  rewriteLinks: (from: string, to: string, undo = false) =>
    call<{ links: LinksRewritten }>("POST", "/api/rewrite-links", { from, to, undo }),
  /** `prune`: folders made for it, removed after it while empty (undo of a linked file's create). */
  trash: (p: string, expect?: Stamp, prune: string[] = [], undone = false) =>
    call<{ id: string; path: string; changed: boolean }>("POST", "/api/trash", { path: p, expect, prune, undone }),
  trashed: () => call<(Trashed & { age: number })[]>("GET", "/api/trash"),
  /** Back where it was, or to `to`; beside a newcomer as "name (restored)". */
  restore: (id: string, to?: string, undone = false) =>
    call<{ path: string; expect?: Stamp }>("POST", "/api/trash/restore", { id, to, undone }),
  purge: (id: string) => call("POST", "/api/trash/delete", { id }),
  emptyTrash: () => call("POST", "/api/trash/empty", {}),
  seal: (p: string) => call("POST", "/api/seal", { path: p }),
  prop: (p: string, key: string, from: string, value: string) =>
    call("POST", "/api/prop", { path: p, key, from, value }),
  reveal: (p: string) => call("POST", "/api/reveal", { path: p }),
  links: (p: string) => call<Links>("GET", `/api/links?path=${q(p)}`),
  /** The hub's contents from its toctree blocks (Malachite reader's, and the editor's Contents card's checks). */
  readerContents: () => call<Contents>("GET", "/api/reader/contents"),
  /** Where this hub was last exported as a site on this machine (null: never). */
  siteFolder: () => call<{ folder: string | null; shown?: string }>("GET", "/api/reader/export"),
  /** Exports the hub as a site to `folder` (a full path); remembered as the last. */
  exportSite: (folder: string) =>
    call<{ folder: string; shown: string; pages: number; files: number }>("POST", "/api/reader/export", { folder }),
  /** Shows the last export's folder in the system's file manager. */
  revealSite: () => call("POST", "/api/reader/export/reveal", {}),
  /** The note's slides as one page. `laid`: for each slide, where each block stands, by its place in the note. */
  slidesExport: (p: string, laid: Record<string, number[]>[]) =>
    call<{ name: string; html: string }>("POST", "/api/slides/export", { path: p, laid }),
  /** The note as one self-contained page: written to `to` (a full path), else sent back to download. */
  noteHtml: (p: string, to?: string) =>
    call<{ name: string; html?: string; to?: string; shown?: string }>("POST", "/api/reader/note-html", {
      path: p,
      to,
    }),
  /** A note's PDF, or the page of its slides, written to `to` (a full path), where Save asked. */
  exportFile: async (to: string, made: Blob) => {
    const r = await ask(`/api/reader/export-file?to=${q(to)}`, { method: "POST", body: made });
    const j = await r.json().catch(() => ({ error: r.statusText }));
    if (!r.ok) throw refused(r, j);
    return j as { to: string; shown: string };
  },
  log: () => call<LogEvent[]>("GET", "/api/log?limit=300"),
  run: (p: string, hash: string) => call<Run>("POST", "/api/run", { path: p, hash }),
  /** Every cell of the note, in order; after one fails the rest are skipped. */
  runAll: (p: string) => call<Run[]>("POST", "/api/run-all", { path: p }),
  /** A run card's Clear output: its saved runs gone, it shows as never run. */
  clear: (p: string, file: string) => call("POST", "/api/clear", { path: p, file }),
  interrupt: (lang: Lang) => call("POST", "/api/interrupt", { lang }),
  restart: (lang: Lang) => call("POST", "/api/restart", { lang }),
  /** Makes the container engine's virtual machine (a Mac's Podman), on the key of the engine's toast. */
  makeMachine: () => call("POST", "/api/machine"),
  /** Manage runtimes…: the Paperboat Launcher on its Runtimes page. */
  manageRuntimes: () => call("POST", "/api/launcher", {}),
  /** The examples Paperboat has for Malachite (paperboat example list); [] without the CLI. */
  examples: () => call<Example[]>("GET", "/api/examples"),
  /** Open example: where it is, in a new Paperboat window whose banner offers to copy it to `to` (left out: the
   *  open hub's parent folder; null: none, the banner asks where). */
  openExample: (id: string, to?: string | null) => call("POST", "/api/examples/open", { id, to }),
  /** What installing a package would add (its install's dry run), for the kit's offers. */
  examplePlan: (pkg: string) => call<unknown>("POST", "/api/examples/plan", { package: pkg }),
  /** Install a package for you; the examples again, its own now among them. */
  installExamplePackage: (pkg: string, version?: string) =>
    call<Example[]>("POST", "/api/examples/install", { package: pkg, version }),
  /** The banner's Copy: into <to>/<its folder>, a hub of its own, opened in a new window. */
  copyExample: (id: string, to: string) => call<{ path: string }>("POST", "/api/examples/copy", { id, to }),
  runtimes: () => call<Peek>("GET", "/api/runtimes"),
  running: () => call<{ langs: string[] }>("GET", "/api/running"),
  ask: (lang: Lang, op: string, args: Record<string, unknown>) => {
    const why = noCells();
    return why ? Promise.reject(new Error(why)) : call<unknown>("POST", "/api/ask", { lang, op, args });
  },
  /** A file's bytes; `v` (its mtime) makes a changed file load again. */
  raw: (p: string, v?: number) => appBase + `/api/raw?path=${q(p)}${v ? `&v=${Math.round(v)}` : ""}`,
  upload,
  /** A picture's editor writes over the file it opened, whatever it holds by now: under its new name if it was renamed or
   *  moved since, refused (404) if it is gone. */
  uploadOver: (p: string, body: Blob) => following(p, (at) => upload(at, body, "there")),
};

/** settings.json through the kit, from the server as it is named now (connection.ts). */
const shared = () =>
  httpSettingsIO({
    server: serverName(),
    listen,
    // malachite.toml's [editor], [themes.*] and [files] show, what the user set there: moved into settings.json once
    legacy: () =>
      api.config().then((c) => ({
        ...editorFromToml(c.text),
        ...(c.text && /^\s*\[files\]/m.test(c.text) ? { "malachite.files": shownIn(c.text) } : {}),
      })),
    legacyName: "malachite.toml", // moved once, then never read again
  });
/** settings.json (every app's settings, the kit's schema), live: the server pushes it as it changes anywhere. */
export const settingsIO: SettingsIO = guest
  ? guestSettings
  : {
      ...shared(),
      get: () => shared().get(),
      put: (patch) => shared().put(patch),
      flush: (patch) => shared().flush?.(patch),
    };

/** The index with a watcher event's changes: items updated or added, paths gone; the order stays the server's. */
export function patchItems(items: Item[], updated: Item[], gone: string[]): Item[] {
  const upd = new Map(updated.map((i) => [i.path, i])),
    out = new Set(gone);
  const next = items
    .filter((i) => !out.has(i.path))
    .map((i) => {
      const u = upd.get(i.path);
      upd.delete(i.path);
      return u ?? i;
    });
  return upd.size ? [...next, ...upd.values()].sort((a, b) => a.path.localeCompare(b.path)) : next;
}

/** Undo in Files' three operations (the kit's FileOps), on this server; every call is an undo or a redo. `prune`
 *  says which folders a created file's undo removes after it, while they are empty (createFiles). */
export function fileOps(prune: Map<string, string[]>): FileOps {
  return {
    move: (from, to, expect) => api.move(from, to, expect, true),
    trash: (p, expect) => api.trash(p, expect, prune.get(p) ?? [], true),
    restore: (id, to) => api.restore(id, to, true),
  };
}
