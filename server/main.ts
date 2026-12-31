// The Malachite app server: `malachite [<hub>] [--port N]`. Serves the page (dist/), a JSON API over the
// hub it works in (switched at runtime: open, new, close; none is the Start page), the shared store
// (`recent.json`, `settings.json`), and the events of what changes (files, cells, runtimes), over a WebSocket. It listens on 127.0.0.1 only
// and answers only the programs of the user it runs as, and of these only requests addressed to it (Host) from its own
// page (Origin), so a web page elsewhere can't drive it.
import fs from "node:fs";
import http from "node:http";
import { randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  closeUpgraded,
  eventUpgrade,
  isTrustedHub,
  ownUserOnly,
  PAGE_ROUTE,
  PBR_ROUTE,
  pbrRelay,
  serverHello,
  servePage,
  socketOnly,
} from "@paperboatlab/ui/app-server";
import { holdWindows } from "@paperboatlab/ui/window-server";
import { checkWritable, removeWithin, WriteError, writeWhole } from "@paperboatlab/ui/write-server";
import { SITE_ROUTE, serveSite } from "./site.ts";
import { Control, ControlError } from "./control.ts";
import { Index } from "./noteIndex.ts";
import { isResultsEvent, NoSession, Sessions } from "./sessions.ts";
import { Edits, FILES, LINES } from "./edits.ts";
import { HostShare } from "./hostShare.ts";
import { Windows } from "./windows.ts";
import { Live, type LiveTimes } from "./live.ts";
import { kept, notKept as notWritten } from "./kept.ts";
import { hold, isBusy, LONG_MS, whenFree, withLock } from "./fileLock.ts";
import { CLOSED_CHANGES, finishPacks, History, historyLock, plainGit } from "./history.ts";
import { saveExport } from "./exportFile.ts";
import { exampleAt, Hub, HubError, isViewPath, launched, Moved, NoStream, peek } from "./hub.ts";
import { addRecent, hubAbove, remember, settings, watchSettings } from "./knownHubs.ts";
import { REPLACED, asksVersions, mayAsk, sharer, sharerVersions, shares, sharesNot } from "./sharing.ts";
import { say } from "../shared/messages.ts";
import { HUB_HEADER, hubTag } from "../shared/hubTag.ts";
import { diskFull } from "./disk.ts";
import { broadcast, refusal, send, stream, TYPES } from "./responses.ts";
import { ANSWERED, type Ctx, type Handler, type HubCtx, type Open, Reply, type Workspace } from "./routes/context.ts";
import { cellRoutes } from "./routes/cellRoutes.ts";
import { workspaceRoutes } from "./routes/workspaceRoutes.ts";
import { fileRoutes } from "./routes/fileRoutes.ts";
import { liveRoutes } from "./routes/liveRoutes.ts";
import { hubRoutes } from "./routes/hubRoutes.ts";
import { exampleRoutes } from "./routes/exampleRoutes.ts";
import { makeRoutes } from "./routes/makeRoutes.ts";
import { readerRoutes } from "./routes/readerRoutes.ts";
import { siteRoutes } from "./routes/siteRoutes.ts";
import type { Who } from "./who.ts";
import {
  type Guest,
  isEventStream,
  Share,
  sharedJulia,
  SHARE_HELP,
  shareArgs,
  shareTo,
  type ShareTo,
  shareWords,
  untold,
} from "./share.ts";
import { codeFile, newCode, spoken } from "./shareCode.ts";

export const DEFAULT_PORT = 30474; // Malachite's home port (paperboat/apps.toml); other hubs get --port from the CLI (30500–30599)
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
/** The API, by `"METHOD /path"`: what works without a hub, and what works in the open one. */
const WITHOUT_HUB = new Map(Object.entries<Handler<Ctx>>({ ...workspaceRoutes, ...exampleRoutes }));
const IN_HUB = new Map(
  Object.entries<Handler<HubCtx>>({
    ...cellRoutes,
    ...makeRoutes,
    ...hubRoutes,
    ...readerRoutes,
    ...siteRoutes,
    ...fileRoutes,
    ...liveRoutes,
  }),
);
const UPLOAD_MAX = 2 ** 31; // 2 GiB: a video from a lab camera, not a disk image
/** A live request's JSON (live.ts): steps made in one go, never a whole hub. */
const LIVE_MAX = 8 << 20;
/** How long the files stay still before an idle version: a burst of edits is one version, not one per keystroke. */
const HISTORY_IDLE_MS = 120_000;
/** How long until a version is tried again that couldn't be made while another program worked on the hub's history. */
const AGAIN_MS = 2_000;
/** What a person asks for and isn't done before a version is made: it waits for the hub's history, a few seconds. */
const NEED_HISTORY: ReadonlySet<string> = new Set(["POST /api/versions/keep", "POST /api/versions/restore"]);

export type { Workspace };

/** `share`: the hub also on another address, for others (`--share`, share.ts). `ask`: a plain folder the page offers to make a hub (NotAHub) instead of making it one unasked. `historyIdleMs`:
 *  how long the hub's files must be still before the idle version (two minutes; the tests take less, so they need
 *  not wait). `writeMs`: how long after the last change a live note's file is written (the tests take less, so they
 *  need not wait). `soonMs`: how long a person waits for a hub's history that another program works on (the tests take
 *  less). `live`: the tests' own times and limits for it. */
/** Which server an answer is from, and a request is for (the kit's SERVER_HEADER). */
const SERVER_HEADER = "x-paperboat-server";

export function serve(
  hubDir: string | null,
  port = DEFAULT_PORT,
  control = new Control(),
  ask?: string,
  {
    historyIdleMs = HISTORY_IDLE_MS,
    share: to,
    writeMs,
    soonMs,
    live: times,
    windows: held,
  }: {
    historyIdleMs?: number;
    share?: ShareTo;
    writeMs?: number;
    soonMs?: number;
    live?: LiveTimes;
    /** This server's session in paperboatd's list and its windows' count (the kit's holdWindows; the malachite
     *  command's): Paperboat ends the server once its last window has closed. */
    windows?: Pick<ReturnType<typeof holdWindows>, "request" | "upgrade" | "close">;
  } = {},
) {
  const gateway = process.env.PAPERBOAT_GATEWAY_TOKEN;
  if (gateway !== undefined && (gateway.length < 32 || to)) throw Error("Invalid gateway configuration");
  const sharing = !!(to || gateway);
  const clients = new Set<http.ServerResponse>();
  const windows = new Windows();
  let share: Share | undefined;
  let shared: Share | undefined; // the same, for what was made before it
  let live: Live | undefined;
  /** The hub shared by another server, `paperboat share`'s: this one's own pages edit their notes there. */
  const hostShare = new HostShare(() => cur?.hub.root);
  const emit = (e: Record<string, unknown>) => {
    broadcast(clients, `data: ${JSON.stringify(e)}\n\n`);
    share?.emit(e);
  };
  // until a hub's sessions take them
  control.onEvent = (e) => {
    if (!isResultsEvent(e)) emit({ type: "runtime", event: e });
  };
  // who this server is, first on each /events connection (the kit's ServerHello; ServerGone in the page, QA U2)
  const own = serverHello();
  // then that this is a new connection: the page reads again what it may not have heard since the last one
  const hello = `${own}data: ${JSON.stringify({ type: "joined" })}\n\n`;
  // and in every answer to /api/, where a request that names another server is refused: a window opened from one that
  // stopped writes nothing here before it knows that this one has its hub (client/connection.ts, malachite#558)
  const serverId = (JSON.parse(own.slice("data: ".length)) as { id: string }).id;
  // the folders this server's make wrote, by their real path: Install it for me now and Save as .pbpkg… take only these,
  // so the page installs or packs nothing but what it just made (as Simplicial's and Articula's servers)
  const madeHere = new Set<string>();
  const real = (p: string) => {
    try {
      return fs.realpathSync(p);
    } catch {
      return path.resolve(p);
    }
  };
  const madeFolder = (p: string) => {
    if (!path.isAbsolute(p) || !madeHere.has(real(p)))
      throw new HubError(say("malachite.msg.not-made-here", { path: p }), 400);
    return real(p);
  };

  const VERSIONS = "versions of this hub";
  const notKept = (what: string) => say("malachite.msg.not-kept", { what });
  /** What is kept beside the hub: with no room for it the hub opens all the same, and says so (malachite#535). */
  const keep = (hub: Hub, what: string, write: () => void) => {
    try {
      write();
    } catch (e) {
      if (!diskFull(e)) throw e;
      hub.notice(notKept(what));
    }
  };

  /** Opens a hub: its settings (made on a plain folder), the history, the index, the sessions, the watcher. */
  const work = (dir: string): Open => {
    // what the open does, for the page's Start (its words show past 2 s; sent before each long step, which
    // holds the event loop)
    const doing = (detail: string) => emit({ type: "opening", detail });
    const hub = new Hub(dir);
    // $PAPERBOAT_HOME/hubs.toml: every app's list of hubs (an example: never)
    keep(hub, "this hub in your list of hubs", () => remember(hub.id, hub.root));
    // while this serves the hub, `paperboat hub move` refuses to move it from under us (an example is no hub to move)
    const serving = path.join(hub.root, ".paperboat", "serving.pid");
    if (!hub.example) writeWhole(serving, String(process.pid), { within: hub.root });
    // the history: other machines' pasts first, then what changed while no Malachite was watching
    doing("Reading the history");
    const history = new History(hub, 0);
    if (history.full) hub.notice(notKept(VERSIONS));
    const edits = sharing && !hub.example ? new Edits(hub, history) : undefined;
    // another server shares this hub: what changed in it is for that one to make versions of, with the names (sharing.ts)
    const elsewhere = () => !edits && !!sharer(hub);
    const left = elsewhere();
    keep(hub, VERSIONS, () => {
      if (left) return;
      history.merge();
      history.save(history.versions(".", 1).length ? CLOSED_CHANGES : undefined);
    });
    let packTimer: NodeJS.Timeout | undefined, saveTimer: NodeJS.Timeout | undefined;
    // one version, now: whatever changed since the last one (null when nothing did)
    const save = (rest?: Who) => (edits ? edits.version(rest) : history.save());
    let saidFull = false; // no version for want of room: said once, until one is made again
    let failure: unknown; // why the last version couldn't be made
    let again: NodeJS.Timeout | undefined; // it is tried again: another program works on the history
    const commit = (rest?: Who) => {
      clearTimeout(again);
      const waited = isBusy(failure);
      try {
        failure = undefined;
        const id = save(rest);
        if (id) saidFull = false;
        if (id && !packTimer)
          packTimer = setTimeout(() => {
            packTimer = undefined;
            history.packSoon(notPacked);
          }, 5 * 60_000).unref();
        return id;
      } catch (e) {
        failure = e ?? new Error("no version");
        if (isBusy(e)) again = setTimeout(due, Math.min(historyIdleMs, AGAIN_MS)).unref();
        if (!isBusy(e) || !waited) console.error(`malachite: history: ${(e as Error).message}`);
        if (diskFull(e) && !saidFull) {
          saidFull = true;
          emit({ type: "notices", notices: [notKept(VERSIONS)] });
        }
        return null;
      }
    };
    let closed = false;
    const theirs = async () => !edits && (await sharerVersions(hub));
    /** The version nobody asked for: none by this server while another shares the hub. */
    const due = () => {
      if (!elsewhere()) return void commit();
      void theirs().then((made) => made || closed || commit());
    };
    const saveSoon = (ms = historyIdleMs) => {
      // a version once the files have been still for a while; the bundle every few minutes after that
      clearTimeout(saveTimer);
      saveTimer = setTimeout(due, ms).unref(); // never what keeps the process up: closing saves anyway
    };
    /** A version now, not when the idle time is over: what the timer had pending is committed, not dropped. */
    const flushHistory = (rest?: Who) => {
      clearTimeout(saveTimer);
      saveTimer = undefined;
      return commit(rest);
    };
    const keepNow = (rel?: string, over?: () => string | undefined) => {
      flushHistory();
      if (rel !== undefined && kept(history)(rel)) return;
      if (rel === undefined && failure !== undefined && !diskFull(failure)) throw plainGit(failure);
      if (failure !== undefined || !history.ok || rel !== undefined)
        throw notWritten(rel ?? ((history.ok && over?.()) || ""), history, failure);
    };
    // what was trashed longer ago than the hub's keep leaves (Settings › Hub › Keep history)
    try {
      hub.clearTrash();
    } catch (e) {
      console.error(`malachite: trash: ${(e as Error).message}`);
    }
    const index = new Index(hub);
    index.build((n) => doing(`Indexing ${n.toLocaleString("en").replace(/,/g, " ")} files`));
    hub.onEvent = (e) => emit({ type: "log", event: e });
    const sessions = new Sessions(hub, control, emit, (l, from) => index.resolve(l, from));

    // the index follows the files: whoever changed them (this server, an editor, git)
    let pending = new Set<string>(),
      timer: NodeJS.Timeout | undefined;
    const watcher = hub.watch((rel) => {
      pending.add(rel);
      clearTimeout(timer);
      timer = setTimeout(() => {
        const changed = [...pending];
        pending = new Set();
        // what changed, with its items: the page patches its tree and index instead of asking for them again
        // a views/ that comes back while the hub is open (a sync from a computer with 0.7.3): its views move now,
        // not at the next open, so none is listed twice
        // a live note's file that changed is another program's or a route's: the note is read again (live.ts)
        const l = live;
        if (l && shared?.root === real(hub.root) && changed.some((p) => l.has(p))) l.settle();
        const old = changed.some((p) => p === "views" || (isViewPath(p) && p.startsWith("views/")));
        const moved = old ? hub.moveViews() : [];
        emit({ type: "files", changed, ...index.news(changed) });
        if (moved.length || changed.some(isViewPath)) emit({ type: "views" }); // a view still in views/
        saveSoon();
      }, 120);
    });
    // the Views page's files in .paperboat/views/, which the tree's watch leaves out (a dot folder)
    let viewsTimer: NodeJS.Timeout | undefined;
    const viewsWatcher = hub.watchViews(() => {
      clearTimeout(viewsTimer);
      viewsTimer = setTimeout(() => {
        emit({ type: "views" });
        saveSoon();
      }, 120);
    });
    // the notes' slides files, in .paperboat/malachite/slides/: the pages read the one they show again
    let slidesTimer: NodeJS.Timeout | undefined;
    const slidesWatcher = hub.watchSlides(() => {
      clearTimeout(slidesTimer);
      slidesTimer = setTimeout(() => {
        emit({ type: "slides" });
        saveSoon();
      }, 120);
    });
    if (left) saveSoon();
    const end = (stopping: boolean) => {
      closed = true;
      if (live && shared?.root === real(hub.root)) live.close(); // what was typed in the live notes is written
      watcher.close();
      viewsWatcher.close();
      slidesWatcher.close();
      clearTimeout(viewsTimer);
      clearTimeout(slidesTimer);
      clearTimeout(timer);
      clearTimeout(saveTimer);
      clearTimeout(again);
      clearTimeout(packTimer);
      sessions.stop(); // this hub's sessions end; the daemon connection stays for the next hub
      try {
        if (!elsewhere()) save();
        if (stopping) history.pack();
        else history.packSoon(notPacked);
      } catch {
        /* the next open saves it */
      }
      if (edits) sharesNot(hub);
      try {
        if (!hub.example && fs.readFileSync(serving, "utf8") === String(process.pid)) removeWithin(hub.root, serving);
      } catch {
        /* gone */
      }
    };
    // `stopping`: the server goes, and nothing runs after it: its last version waits for another program's work on the
    // history, as nobody waits for an answer; else the window waits for this close, not for the bundle
    const close = (stopping = false) => {
      let free = () => {};
      if (stopping && history.ok)
        try {
          free = hold(history.lock, LONG_MS);
        } catch {
          /* the next open saves it */
        }
      try {
        end(stopping);
      } finally {
        free();
      }
    };
    const holdSave = () => clearTimeout(saveTimer);
    return {
      hub,
      history,
      edits,
      index,
      sessions,
      saveSoon,
      holdSave,
      flushHistory,
      keepNow,
      theirs,
      close,
      get live() {
        return live && shared?.root === real(hub.root) ? live : undefined;
      },
    };
  };

  let cur: Open | null = null;
  const notPacked = (e: Error) => console.error(`malachite: history: ${e.message}`);
  process.on("exit", () => {
    cur?.close(true);
    finishPacks(notPacked);
  });
  // an example says so: the page is read-only there and shows its banner, however it was opened
  const workspace = (): Workspace =>
    cur
      ? {
          kind: "hub",
          root: cur.hub.root,
          name: cur.hub.name,
          hub: cur.hub.id,
          ...(cur.hub.example ? { example: cur.hub.example } : {}),
        }
      : null;
  let listens = 0; // the port, once it does
  /** Other programs on this computer ask this server for the versions of the hub it shares (sharing.ts). */
  const says = () => {
    if (cur?.edits && listens) shares(cur.hub, listens);
  };
  /** Another program is about to make a version: those of who wrote until now come first. */
  const versionsFirst = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    const open = cur;
    if (!mayAsk(req) || !open?.edits) return send(res, 403, { made: false });
    // or another window's Keep mine, saved by that program: the windows here are told (sharing.ts)
    if (req.url === REPLACED) {
      const e = await json(req, 4096);
      if (e?.type === "replaced") emit(e);
      return send(res, 200, {});
    }
    const done = open.live?.hold(); // what is typed in the live notes is written, and is in their versions too
    try {
      await whenFree([open.history.lock], () => open.keepNow(), soonMs);
      send(res, 200, { made: true });
    } catch (e) {
      send(res, 500, { made: false, error: (e as Error).message });
    } finally {
      done?.();
    }
  };
  /** The new hub opens before the old one closes, so one that can't open leaves the page where it was. */
  const swap = (dir: string | null, going?: () => void) => {
    const next = dir ? work(dir) : null;
    going?.();
    cur?.close();
    cur = next;
    ask = undefined;
    says();
    if (cur) {
      const { hub } = cur;
      keep(hub, "this hub in your recent files", () => addRecent({ kind: "hub", path: hub.root, hub: hub.id }));
    }
    emit({ type: "workspace" });
  };
  /** The lock of the history of the hub in `dir`: none for a folder that is no hub yet, and for an example. */
  const lockOf = (dir: string) => {
    const id = exampleAt(dir) ? undefined : peek(dir)?.id;
    return id ? [historyLock(id)] : [];
  };
  let switching: Promise<unknown> = Promise.resolve();
  /** Switches the hub at runtime (null: none, the Start page), once no other program works on the histories of the two;
   *  the open one answers meanwhile. One switch after the other, in the order they were asked for. */
  const switchTo = (dir: string | null, going?: () => void): Promise<void> => {
    const turn = switching.then(async () => {
      if (dir && cur && fs.realpathSync(dir) === cur.hub.root) return;
      const old = cur,
        opens = dir ? lockOf(dir) : [],
        closes = old?.history.ok ? [old.history.lock] : [];
      try {
        await whenFree([...opens, ...closes], () => swap(dir, going), soonMs);
      } catch (e) {
        // the old hub closes without its last version: the next open makes it. A shared one stays open: what was typed
        // in it live, and by whom, is known here alone
        if (!isBusy(e) || !closes.includes(e.lock) || old?.edits) throw e;
        await whenFree(opens, () => swap(dir, going), soonMs);
      }
    });
    switching = turn.catch(() => {}); // who asked for this one goes on before the next one starts
    return turn;
  };
  const need = (): Open => {
    if (!cur) throw new HubError(say("malachite.msg.no-hub-open"), 409);
    return cur;
  };
  /** The open hub, for a request that may name the one it is for (a page on a hub does): no other answers it. */
  const mine = (req: http.IncomingMessage): Open => {
    const open = need(),
      named = req.headers[HUB_HEADER];
    if (named !== undefined && named !== hubTag(open.hub.id, open.hub.root))
      throw new HubError(say("malachite.msg.other-hub"), 409);
    return open;
  };
  if (hubDir) {
    // nobody is answered yet, so this waits with the whole process
    const [lock] = lockOf(hubDir);
    if (lock) withLock(lock, () => swap(hubDir));
    else swap(hubDir);
  }

  const host = () => [
    `127.0.0.1:${server.address() && (server.address() as any).port}`,
    `localhost:${(server.address() as any)?.port}`,
  ];

  /** A socket carries changes, and a browser lets any site open one: it has to say it is from this server's page. */
  const ownPage = (req: http.IncomingMessage) =>
    host().includes(req.headers.host ?? "") && host().some((h) => req.headers.origin === `http://${h}`);

  /** The requests of others for results files, let in by share.ts and allowed by shareRoutes.ts. */
  const letIn = new WeakSet<http.IncomingMessage>();
  /** Answers a request: this computer's own page's, or a `guest`'s, which share.ts has let in (its Host and Origin,
   *  its session, its route). */
  const answer = async (req: http.IncomingMessage, res: http.ServerResponse, guest?: Guest) => {
    // a refusal as whoever asked may read it; one that comes before the whole request was read ends the connection
    // with it, since the rest of the body would be read as the next request
    const no = (status: number, r: { error: string; id?: string; moved?: string }) => {
      if (!req.complete) res.setHeader("connection", "close");
      send(res, status, guest ? guest.plain(r) : r);
    };
    try {
      const url = new URL(req.url ?? "/", "http://x");
      if (!guest) {
        if (!host().includes(req.headers.host ?? "")) return send(res, 421, refusal(say("malachite.msg.wrong-host")));
        if (req.method !== "GET" && req.headers.origin && !host().some((h) => req.headers.origin === `http://${h}`))
          return send(res, 403, refusal(say("malachite.msg.wrong-origin")));
        if (held?.request(req, res)) return;
      }
      // a web page in the hub, for the user's browser (the kit's Open in browser): sandboxed. Its scripts run, and read
      // the hub's files only in a hub the user trusts
      if (url.pathname.startsWith(PAGE_ROUTE))
        return servePage(req, res, cur?.hub.root, url.pathname, {
          scripts: isTrustedHub(cur?.hub.id, cur?.hub.root),
        });
      // the open hub's last site export, read-only, as a static server shows it (the export's Open in browser)
      if (url.pathname.startsWith(SITE_ROUTE)) return serveSite(req, res, cur?.hub, url.pathname);
      const results = url.pathname.startsWith(PBR_ROUTE);
      if (!results && !url.pathname.startsWith("/api/") && url.pathname !== "/events")
        return file(res, url.pathname, {
          guest,
          shared: !!share || (distPath(url.pathname).endsWith("index.html") && (await hostShare.shared())),
        });
      // an event stream holds none of the browser's connections to this address: it is read over a socket only
      if (url.pathname === "/events" && socketOnly(res)) return;
      if (url.pathname === "/events" && guest) return guest.listen();
      if (url.pathname === "/events") {
        res.writeHead(200, {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          connection: "keep-alive",
        });
        res.write(": malachite\n\n");
        res.write(hello);
        clients.add(res);
        windows.open(res, url.searchParams.get("window"));
        res.once("close", () => {
          clients.delete(res);
          windows.closed(res);
          live?.closed(res);
        });
        live?.open(res, url.searchParams.get("window"), null);
        if (!sharing) hostShare.open(res, url.searchParams.get("window"));
        return;
      }
      res.setHeader(SERVER_HEADER, serverId);
      if (![undefined, serverId].includes(req.headers[SERVER_HEADER] as string | undefined))
        throw new HubError(say("malachite.msg.other-server"), 409);
      // a results file (`.pbr`) a note shows, by Paperboat's pbr service: the relay's own answer
      if (results) {
        guest?.check(url, {});
        mine(req);
        if (guest) letIn.add(req);
        return void pbr(req, res);
      }
      const q = (k: string) => {
        const v = url.searchParams.get(k);
        if (v === null) throw new HubError(say("malachite.msg.bad-request", { why: `missing ${k}` }));
        return v;
      };
      // a file's bytes (a picture dropped in a note, an edited picture): before the JSON body is read
      if (req.method === "POST" && url.pathname === "/api/upload") {
        guest?.check(url, {});
        const { hub, index, edits, flushHistory, live: l } = mine(req);
        hub.writable();
        // only the file it uploads waits for the live notes: an upload may take minutes
        const done = l?.hold([hub.rel(hub.resolve(q("path")))]);
        const fresh = url.searchParams.get("new") === "1";
        const put = async () => {
          try {
            // a file dropped on Files: a new one under this name or none
            if (fresh) return await hub.addFile(q("path"), req, UPLOAD_MAX).finally(() => req.resume());
            const on = (k: string) => url.searchParams.get(k) === "1";
            return await upload(req, hub, q("path"), on("replace"), on("there"), on("copy"));
          } finally {
            done?.();
          }
        };
        const p = await (edits ? edits.change("POST /api/upload", undefined, flushHistory, put) : put());
        index.update(p);
        return send(res, 200, fresh ? { path: p, expect: hub.stamp(p) } : { path: p });
      }
      // a note's export the window made, written where Save asked: bytes too
      if (req.method === "POST" && url.pathname === "/api/reader/export-file") {
        guest?.check(url, {});
        return send(res, 200, await saveExport(req, mine(req).hub.root, q("to")));
      }
      if (!sharing && url.pathname.startsWith("/api/live/") && mine(req) && (await hostShare.pass(req, res))) return;
      // a change is sent as JSON (an upload, above, as what its file is)
      const sent = req.headers["content-type"]?.split(";")[0].trim().toLowerCase();
      if (req.method !== "GET" && req.method !== "HEAD" && sent !== "application/json")
        throw new HubError(say("malachite.msg.bad-request", { why: "not sent as application/json" }), 415);
      const body =
        req.method === "GET" ? {} : await json(req, url.pathname.startsWith("/api/live/") ? LIVE_MAX : undefined);
      guest?.check(url, body);
      const route = `${req.method} ${url.pathname}`;
      const c: Ctx = {
        body,
        url,
        q,
        req,
        res,
        route,
        emit,
        workspace,
        switchTo,
        windows,
        need: () => mine(req),
        current: () => cur,
        ask,
        control,
        madeHere,
        madeFolder,
        real,
      };
      // what works without a hub: the workspace, the hubs, the shared store, About, the examples; the rest needs one
      const others = guest?.answers.get(route);
      if (others) return respond(res, await others({ ...c, ...need() }));
      const free = WITHOUT_HUB.get(route);
      if (free) return respond(res, await free(c));
      const open = mine(req),
        inHub = IN_HUB.get(route);
      if (inHub) {
        const { edits, flushHistory, live: l, history } = open;
        const saved = LINES.get(route)?.(url, body);
        // a route that writes the hub's files waits for the live notes (live.ts): what was typed in them is written
        // first, and one whose file the route changed is read again when it has run
        // It starts before the change is recorded (edits.change), which reads the file it is made on.
        const answered = async () => {
          const held =
            l && (saved || FILES.has(route))
              ? l.hold(saved ? [open.hub.rel(open.hub.resolve(String(saved.file ?? "")))] : undefined)
              : undefined;
          try {
            const run = () => inHub({ ...c, ...open });
            return await (edits ? edits.change(route, saved, flushHistory, run) : run());
          } finally {
            held?.();
          }
        };
        if (!NEED_HISTORY.has(route) || !history.ok) return respond(res, await answered());
        const kept = () => {
          if (cur !== open) throw new HubError(say("malachite.msg.other-hub"), 409); // another one opened meanwhile
          return answered();
        };
        await open.theirs(); // before this server takes the history: the other one needs it
        return respond(res, await whenFree([history.lock], kept, soonMs));
      }
      return send(res, 404, refusal(say("malachite.msg.bad-request", { why: `no ${route}` })));
    } catch (e) {
      if (res.destroyed || res.socket?.destroyed) return; // the window went away before the answer: nothing to say, and no error
      // a refusal names its catalogue message (shared/messages.ts): the page's toast offers Learn more on its page
      if (e instanceof HubError) {
        // what failed inside, and why, is for the terminal here: others get the sentence that says so
        if (guest && e.status === 500 && e.id === "malachite.msg.server-failed") {
          console.error(`malachite: share: ${e.message}`);
          return no(500, untold());
        }
        const more = e instanceof Moved ? { moved: e.to } : e instanceof NoStream && { noStream: true };
        return no(e.status, { error: e.message, id: e.id, ...more });
      }
      if (e instanceof ControlError) return no(503, { error: e.message, id: e.id });
      if (e instanceof NoSession) return no(409, { error: e.message, id: e.id });
      // a file not saved (read-only, a full disk): the kit's words name it, and it is as it was
      if (e instanceof WriteError)
        return no(e.status, refusal(say("malachite.msg.write-refused", { error: e.message })));
      // a disk that takes no write, in plain words (the file is as it was: every write is whole or not at all); only for
      // the system's bare line: one that already says what failed (the trash: "a.csv couldn't go to the trash: …") stays
      const bare = String((e as Error).message).startsWith(`${(e as NodeJS.ErrnoException).code}:`);
      const code = bare ? (e as NodeJS.ErrnoException).code : "";
      // (Git's words for a full disk are that too)
      if (code === "ENOSPC" || code === "EDQUOT" || diskFull({ stderr: (e as { stderr?: unknown }).stderr }))
        return send(res, 507, refusal(say("malachite.msg.disk-full")));
      if (code === "EACCES" || code === "EPERM" || code === "EROFS")
        return send(res, 403, refusal(say("malachite.msg.write-denied")));
      console.error(e);
      if (guest) return no(500, untold());
      return no(500, refusal(say("malachite.msg.server-failed", { error: String((e as Error).message ?? e) })));
    }
  };
  const handle = (req: http.IncomingMessage, res: http.ServerResponse) => {
    if (asksVersions(req)) void versionsFirst(req, res);
    else if (gateway) void shared!.gateway(req, res, gateway);
    else void answer(req, res);
  };
  const server = http.createServer(handle);
  ownUserOnly(server, "Malachite");
  closeUpgraded(server); // close() waits for the event sockets too
  // the open hub's results files, to read: nothing of the page's or of others' writes one here
  const pbr = pbrRelay(server, {
    folder: () => cur?.hub.root,
    write: false,
    letIn: (req) => letIn.has(req),
    ...control.pbr,
  });
  if (sharing) {
    live = new Live({
      hub: () => (cur && shared && real(cur.hub.root) === shared.root ? cur.hub : undefined),
      edits: () => (cur && shared && real(cur.hub.root) === shared.root ? cur.edits : undefined),
      commit: () => cur?.flushHistory(),
      moved: (from, to) => emit({ type: "moved", from, to }),
      writeMs,
      ...times,
    });
    // The host grants note execution independently of Julix. A hub file or
    // browser request cannot turn this on, and an unrelated launch stays closed.
    // Paperboat says it for each person with their requests; this one flag is for
    // a Paperboat from before that (share.ts, mayRun).
    const hub = need().hub;
    const cells = !!gateway && sharedJulia(process.env.PAPERBOAT_SHARE_CELLS, hub);
    shared = share = new Share(to ?? { at: [], cells }, hub.root, {
      hello,
      maxPayload: LIVE_MAX,
      hub: () => cur?.hub,
      isPage: (p) => !!distFile(p),
      answer,
      narrowed: () => cur?.sessions.withdraw(),
      live,
    });
    if (gateway) shared.attachGateway(server, handle, gateway);
    else shared.attachOwn(server, handle, ownPage, clients);
  } else
    server.on("upgrade", (req, s, head) => {
      if (!ownPage(req)) return s.destroy();
      if (held?.upgrade(req, s, head)) return;
      if (isEventStream(req)) return eventUpgrade(req, s, head, handle);
      hostShare.upgrade(req, s, head);
    });

  server.once("listening", () => {
    listens = (server.address() as AddressInfo).port;
    says();
  });
  server.listen(port, "127.0.0.1");
  // settings.json changed (another app, the Launcher, another window): every page takes it at once
  // a page that hears nothing for a while asks whether the server is still there (client/connection.ts, malachite#560)
  const alive = setInterval(() => emit({ type: "alive" }), 10_000).unref();
  const unwatch = watchSettings(() => emit({ type: "settings", settings: settings() }));
  server.on("close", () => {
    unwatch();
    clearInterval(alive);
    live?.stop();
    hostShare.stop();
    share?.close();
    cur?.close(true);
    finishPacks(notPacked);
    cur = null;
    control.close();
    for (const c of clients) c.end();
    held?.close();
  });
  return {
    server,
    share,
    get hub() {
      return cur?.hub;
    },
    workspace,
    /** A cell is running, or waits its turn. */
    busy: () => !!cur?.sessions.running.size,
  };
}

function json(req: http.IncomingMessage, max = 32 << 20): Promise<any> {
  return new Promise((resolve, reject) => {
    let s = "";
    req.setEncoding("utf8");
    req.on("data", (d) => {
      s += d;
      if (s.length > max) {
        // the rest isn't read: the refusal goes out at once, and the connection ends with it (answer's `no`)
        req.pause();
        reject(new HubError(say("malachite.msg.too-large"), 413));
      }
    });
    req.on("end", () => {
      try {
        resolve(s ? JSON.parse(s) : {});
      } catch {
        reject(new HubError(say("malachite.msg.bad-request", { why: "bad JSON" })));
      }
    });
    req.on("error", reject);
  });
}

/** A path's file in dist/; a folder's page: / is the app, /reader/ Malachite reader. */
const distPath = (p: string) => `${decodeURIComponent(p).replace(/^\/+/, "")}${p.endsWith("/") ? "index.html" : ""}`;
function distFile(p: string): string | null {
  const abs = path.resolve(DIST, distPath(p));
  return abs.startsWith(DIST + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile() ? abs : null;
}

/** `shared`: the hub is open to others too (`--share`), which this computer's own page is told (client/guest.ts). */
function file(res: http.ServerResponse, p: string, { guest, shared }: { guest?: Guest; shared: boolean }) {
  const rel = distPath(p),
    abs = distFile(p);
  if (!abs) return send(res, 404, refusal(say("malachite.msg.file-not-found", { path: rel })));
  // the page's first frame in the user's theme (a picked light or dark; system: the browser's own), before its script
  if (rel === "index.html" || rel === "reader/index.html") {
    const html = fs.readFileSync(abs, "utf8"),
      t = guest ? undefined : settings().theme;
    res.writeHead(200, { "content-type": TYPES[".html"], "cache-control": "no-store" });
    if (guest) return res.end(guest.page(html));
    const has = `${t === "light" || t === "dark" ? ` data-theme="${t}"` : ""}${shared ? " data-shared" : ""}`;
    return res.end(html.replace(/<html\b/, `<html${has}`));
  }
  stream(res, fs.openSync(abs, "r"), { "content-type": TYPES[path.extname(abs)] ?? "application/octet-stream" });
}

/** A route's result as the response: its JSON (200 unless a `Reply` says otherwise), or nothing when the route has
 *  answered itself. */
function respond(res: http.ServerResponse, out: unknown) {
  if (out === ANSWERED) return;
  return out instanceof Reply ? send(res, out.status, out.body) : send(res, 200, out);
}

/** A file written from the request's bytes: to a temporary name, then renamed, so a cut-off upload leaves
 *  nothing half-written. `replace` sends what was there to the trash (it can come back) once the new file is whole; otherwise
 *  a taken name becomes "<name> (2)". `there`: an edit of the file at `rel` (a picture's), so one renamed, moved or gone
 *  since isn't made again. Returns the path written. */
async function upload(
  req: http.IncomingMessage,
  hub: Hub,
  rel: string,
  replace: boolean,
  there: boolean,
  copy: boolean,
): Promise<string> {
  let to = rel;
  // a file brought in has its type. A copy (Save as: `replace`, or `copy` where it takes no file's place) has the name
  // typed, which may have no ending: LICENSE
  if ((!path.extname(to) && !replace && !copy) || /(^|\/)\./.test(to))
    throw new HubError(say("malachite.msg.upload-name", { path: rel }));
  // such a name may be a folder's, and a folder is no file to replace: it would go to the trash, all that is in it
  if (replace && fs.statSync(hub.resolve(to), { throwIfNoEntry: false })?.isDirectory()) {
    req.resume();
    throw new HubError(say("malachite.msg.file-exists", { path: rel }), 409);
  }
  if (there && !fs.existsSync(hub.resolve(to))) {
    req.resume(); // read and let go, so the refusal reaches the page
    const now = hub.movedTo(to);
    throw now ? new Moved(to, now) : new HubError(say("malachite.msg.file-not-found", { path: rel }), 404);
  }
  fs.mkdirSync(path.dirname(hub.resolve(to)), { recursive: true });
  let claimed = false;
  const replacing = replace && fs.existsSync(hub.resolve(to));
  if (!replacing) {
    // the free name claimed with an exclusive create, so two uploads at once never take the same one
    const ext = path.extname(to),
      stem = to.slice(0, to.length - ext.length);
    for (let n = 2; ; n++) {
      try {
        fs.closeSync(fs.openSync(hub.resolve(to), "wx"));
        claimed = true;
        break;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
        to = `${stem} (${n})${ext}`;
      }
    }
  }
  const abs = hub.resolve(to),
    // a name nobody knows beforehand, and a file made anew (`wx`): the bytes go into no file but the upload's own
    tmp = `${abs}.${randomBytes(6).toString("hex")}.upload.tmp`;
  // The bytes come as a stream (up to 2 GiB), which the kit's writeWhole doesn't take: written beside the file here, by
  // its rules. A read-only picture is refused before a byte of the new one is kept, and one replaced keeps its mode
  let mode: number | undefined;
  try {
    mode = replacing ? checkWritable(abs) : undefined;
  } catch (e) {
    req.resume(); // read and let go, so the refusal reaches the page
    throw e;
  }
  try {
    await new Promise<void>((resolve, reject) => {
      let n = 0;
      const out = fs.createWriteStream(tmp, { flags: "wx" });
      // the replaced file's mode is set on the open file
      if (mode !== undefined)
        out.once("open", (fd) => {
          try {
            fs.fchmodSync(fd, mode);
          } catch (e) {
            out.destroy(e as Error);
          }
        });
      req.on("data", (d: Buffer) => {
        n += d.length;
        if (n > UPLOAD_MAX) {
          req.destroy();
          out.destroy();
          reject(new HubError(say("malachite.msg.upload-too-large"), 413));
        }
      });
      req.on("error", reject);
      out.on("error", (e) => {
        req.unpipe(out);
        req.resume(); // the rest is read and let go, so the refusal reaches the page
        reject(e);
      });
      out.on("finish", () => resolve());
      req.pipe(out);
    });
    // the old one goes to the trash only once the new one is whole, and comes back if that can't take its place
    const old = replacing ? hub.trash(to) : null;
    try {
      fs.renameSync(tmp, abs);
    } catch (e) {
      if (old) hub.restore(old.id);
      throw e;
    }
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    if (claimed) fs.rmSync(abs, { force: true });
    throw e;
  }
  hub.log(replace && to === rel ? "file.replaced" : "file.added", to, { bytes: fs.statSync(abs).size });
  return to;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const args = process.argv.slice(2);
  const pi = args.indexOf("--port");
  const port = pi >= 0 ? Number(args.splice(pi, 2)[1]) : Number(process.env.MALACHITE_PORT ?? DEFAULT_PORT);
  const { share: address, asked, cells, fresh } = shareArgs(args);
  const dir = args[0];
  if (args.includes("--help") || args.includes("-h")) {
    console.log(
      "usage: malachite [<hub folder>] [--port N] [--version]\n  Serves Malachite on 127.0.0.1, in the hub the folder is in, or on the Start page (a plain folder: it asks to make it a hub).\n       malachite hub site …  what `paperboat hub site` runs; the other hub commands are Paperboat's own (`paperboat hub …`)" +
        SHARE_HELP,
    );
    process.exit(0);
  }
  if (args.includes("--version")) {
    console.log(
      `malachite ${JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).version}`,
    );
    process.exit(0);
  }
  // one hub folder, and the options above: anything else is said, never served (`malachite export <hub> <folder>` made a
  // folder named export and ran until it was ended, malachite#772)
  if (args.length > 1 || dir?.startsWith("-")) {
    const what = args.find((a) => a.startsWith("-")) ?? args.join(" ");
    console.error(`malachite: ${what} is not a command or an option · malachite --help lists them`);
    process.exit(2);
  }
  if (dir) fs.mkdirSync(dir, { recursive: true });
  // the package changes Malachite makes through paperboat say so in the Launcher's bell; `app open` sets it
  process.env.PAPERBOAT_FROM ||= "malachite";
  // `paperboat example open` says the folder is an example (PAPERBOAT_EXAMPLE): it opens as the hub, as it
  // is; else a folder in a hub opens that hub, and a plain one is the Start page, asking to make it one
  const failed = (e: Error) => {
    console.error(`malachite: ${e.message}`);
    process.exit(1);
  };
  let root: string | null = null;
  try {
    root = dir ? (launched(dir) ? path.resolve(dir) : hubAbove(dir)) : null;
  } catch (e) {
    if (!(e instanceof HubError)) throw e;
    failed(e);
  }
  let to: ShareTo | undefined;
  if (asked || cells || fresh)
    try {
      if (!root)
        throw new HubError(say("malachite.msg.share-address", { why: "sharing is of one hub: give its folder" }));
      if (!asked && cells)
        throw new HubError(say("malachite.msg.share-address", { why: "--share-cells goes with --share <address>" }));
      if (asked) to = await shareTo(address, port, cells);
      if (fresh) {
        const code = newCode(root);
        // a Malachite that shares this hub now takes it at once, so there is no other to start
        if (!asked) {
          console.log(
            process.stdout.isTTY ? `new developer code: ${spoken(code)}` : `new developer code: in ${codeFile(root)}`,
          );
          process.exit(0);
        }
      }
    } catch (e) {
      failed(e as Error);
    }
  // held before anything is started, so what is started ends with the session; a shared hub's server is not held,
  // closing a window ends nothing there
  let app: ReturnType<typeof serve> | undefined;
  const windows =
    to || process.env.PAPERBOAT_GATEWAY_TOKEN !== undefined
      ? undefined
      : holdWindows({
          app: "malachite",
          port,
          // another hub can be opened in the same server
          project: () => app?.hub?.root ?? root ?? "",
          running: () => !!app?.busy(),
          env: process.env,
        });
  try {
    app = serve(root, port, undefined, dir && !root ? path.resolve(dir) : undefined, { share: to, windows });
  } catch (e) {
    // a hub that can't be opened says why in its own words, not with a stack
    if (!to && !(e instanceof HubError)) throw e;
    failed(e as Error);
  }
  const { server, hub, share } = app!;
  server.on("listening", () => {
    console.log(`Malachite: ${hub ? `${hub.name} (${hub.root})` : "no hub"} on http://127.0.0.1:${port}/`);
    share?.listen(port).then(() => console.log(shareWords(share, !!process.stdout.isTTY)), failed);
  });
  server.on("error", failed);
  for (const s of ["SIGINT", "SIGTERM"])
    process.on(s, () => {
      server.close();
      process.exit(0);
    });
}
