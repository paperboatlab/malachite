// A hub that `paperboat share` shares while this server has it open for the user who shares it. A note has one live copy,
// at the share, which runs a server of its own for the others. So this one finds the share (paperboat-collab's share.ts)
// and leads its own pages there: their live requests and their WebSocket are passed on, and what the share says of the
// notes comes to them on the event stream they have. Before and after, the pages save their notes in the file as ever.
import type http from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket } from "ws";
import { findShare, passOn, passUpgrade, type RunningShare } from "@paperboatlab/collab/share";
import { runtimeDir } from "./control.ts";
import { real } from "./shareCode.ts";

/** How often a share is looked for while a page is open, and how long until a stream that broke is opened again. */
const LOOK_MS = 2000;
/** Where a page says which file it shows, for the list of who is on the hub in any app. The share itself keeps that. */
const PLACE = "/api/live/workspace";

type Page = {
  id: string;
  res: http.ServerResponse;
  /** Its stream at the share, and when that was opened last. */
  line?: WebSocket;
  since: number;
  /** The share answered that stream. */
  on: boolean;
  /** The page was told that its hub is shared. */
  told: boolean;
};

export class HostShare {
  private readonly pages = new Map<string, Page>();
  private readonly root: () => string | undefined;
  private share: RunningShare | undefined;
  private looking: Promise<void> | undefined;
  /** The streams being opened: a note joins once its page has one. */
  private readonly opening = new Set<Promise<void>>();
  private readonly timer = setInterval(() => void (this.pages.size && this.look()), LOOK_MS).unref();

  /** `root`: the folder of the open hub. */
  constructor(root: () => string | undefined) {
    this.root = root;
  }

  /** Whether the open hub is shared on this computer now. */
  async shared(): Promise<boolean> {
    await this.look();
    return !!this.share;
  }

  /** A page's event stream is open; `id` is the page's own name for its window. */
  open(res: http.ServerResponse, id: string | null) {
    if (!id) return;
    this.close(id);
    const page: Page = { id, res, since: 0, on: false, told: false };
    this.pages.set(id, page);
    res.once("close", () => this.pages.get(id) === page && this.close(id));
    // it may have been told before this stream, or by the server that ran here before
    void this.look().then(() => this.share || tell(page, { type: "shared", on: false }));
  }
  private close(id: string) {
    const page = this.pages.get(id);
    this.pages.delete(id);
    page?.line?.terminate();
  }

  private look(): Promise<void> {
    this.looking ??= this.find().finally(() => {
      this.looking = undefined;
    });
    return this.looking;
  }
  private async find() {
    const root = this.root(),
      found = root === undefined ? undefined : await findShare(runtimeDir(), root);
    // a share that ends can't be found any more, and goes on until what is typed is written: then the streams end
    const ending = !found && [...this.pages.values()].some((p) => p.on) && this.share?.root === real(root ?? "");
    if (!ending && found?.socket !== this.share?.socket) {
      this.share = found;
      for (const p of this.pages.values()) {
        p.line?.terminate();
        if (!found && p.told) tell(p, { type: "shared", on: (p.told = false) });
      }
    }
    if (!ending && this.share)
      for (const p of this.pages.values())
        if (!p.line && Date.now() - p.since > LOOK_MS / 2) this.connect(p, this.share);
  }

  private async runs(share: RunningShare) {
    return (await findShare(runtimeDir(), share.root))?.socket === share.socket;
  }

  private connect(p: Page, share: RunningShare) {
    p.since = Date.now();
    const line = new WebSocket(`ws+unix:${share.socket}:/malachite/events?window=${encodeURIComponent(p.id)}`);
    p.line = line;
    const opened = new Promise<void>((done) => {
      // the share's first message says that the stream is there; a refusal closes the socket instead
      line.once("message", () => {
        tell(p, { type: "shared", on: (p.on = p.told = true) });
        done();
      });
      let rest = "";
      line.on("message", (some) => {
        const events = (rest + String(some)).split("\n\n");
        rest = events.pop()!;
        for (const e of events) {
          const type = typeOf(e);
          // a share that ends lets go of every note: they aren't gone, and the page goes on with them alone
          if (type === "live-gone") void this.runs(share).then((yes) => yes && write(p, e));
          else if (type === "who" || type === "replaced" || type.startsWith("live-")) write(p, e);
        }
      });
      line.on("error", () => {});
      line.on("close", () => {
        done();
        if (p.line !== line) return;
        p.line = undefined;
        p.on = false;
        void this.look(); // the share has ended, or let only this stream go, which is opened again then
      });
    });
    this.opening.add(opened);
    void opened.then(() => this.opening.delete(opened));
  }

  /** Answers a page's request `/api/live/…` with the share's answer; false: no share runs. */
  async pass(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
    await this.looking;
    await Promise.all(this.opening);
    if (!this.share) return false;
    passOn(this.share, req.url === PLACE ? "/auth/workspace" : `/malachite${req.url}`, req, res);
    return true;
  }
  upgrade(req: http.IncomingMessage, socket: Duplex, head: Buffer) {
    if (!this.share || !/^\/api\/live\/socket\?window=[\w-]+$/.test(req.url ?? "")) return socket.destroy();
    passUpgrade(this.share, `/malachite${req.url}`, req, socket, head);
  }

  stop() {
    clearInterval(this.timer);
    for (const id of [...this.pages.keys()]) this.close(id);
  }
}

const write = (p: Page, event: string) => {
  if (!p.res.writableEnded && !p.res.destroyed) p.res.write(`${event}\n\n`);
};
const tell = (p: Page, e: Record<string, unknown>) => write(p, `data: ${JSON.stringify(e)}`);
/** What an event of the share is about: a page hears of the notes, who is in them, and a Keep mine that wrote over
 *  somebody's lines. The rest its own server says. */
function typeOf(event: string): string {
  if (!event.startsWith("data: ")) return "";
  return String((JSON.parse(event.slice("data: ".length)) as { type?: unknown }).type);
}
