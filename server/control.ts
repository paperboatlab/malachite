// paperboat-control/0 (paperboat/docs/control.md): one JSON object per line to paperboatd over its Unix
// socket. Started on demand, as the CLI does: paperboatd beside `paperboat` on PATH, or $PAPERBOATD.
// A lease belongs to the connection that acquired it, so Malachite keeps one connection for its life.
import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { paperboatHome } from "./hub.ts";
import { say, type MessageId, type Said } from "../shared/messages.ts";

export type Lease = {
  id: string;
  runtime: string;
  mode: string;
  owner: string;
  backend: string;
  state: "starting" | "running" | "idle" | "exited" | "failed";
  error?: string;
  ipc: string;
  digest?: string;
  verified?: string;
  uptime_s?: number;
  idle_s?: number;
  project?: string;
  /** A read-only project (an example's), and the folder the runtime works in and may write. */
  readonly?: boolean;
  work?: string;
  /** In a writable project, the paths kept read-only (`.paperboat`): a container's; none natively (paperboat 0.6.0). */
  readonly_paths?: string[];
};
/** paperboatd's refusal, or no paperboatd: in the catalogue's words (shared/messages.ts), with its id. */
export class ControlError extends Error {
  readonly id: MessageId;
  constructor(said: Said) {
    super(said.title);
    this.id = said.id;
  }
}

export function socketPath(env = process.env): string {
  return path.join(runtimeDir(env), "control.sock");
}

/** paperboat's runtime dir, as paperboat/src/lib/paths.cpp resolves it (an empty variable counts as unset). */
export function runtimeDir(env = process.env): string {
  if (env.PAPERBOAT_RUNTIME_DIR) return env.PAPERBOAT_RUNTIME_DIR;
  if (process.platform === "win32") return path.join(paperboatHome(env), "run");
  return env.XDG_RUNTIME_DIR
    ? path.join(env.XDG_RUNTIME_DIR, "paperboat")
    : path.join(os.tmpdir(), `paperboat-${process.getuid?.() ?? 0}`);
}

function daemonPath(env = process.env): string | null {
  if (env.PAPERBOATD) return env.PAPERBOATD;
  for (const dir of (env.PATH ?? "").split(path.delimiter)) {
    const p = path.join(dir, "paperboatd");
    try {
      fs.accessSync(p, fs.constants.X_OK);
      return p;
    } catch {
      /* next */
    }
  }
  return null;
}

/** Paperboat's version for About (`paperboatd --version`, without starting it); null when it isn't installed. */
export function paperboatVersion(): Promise<string | null> {
  const d = daemonPath();
  return new Promise((resolve) => {
    if (!d) return resolve(null);
    execFile(d, ["--version"], { timeout: 5000 }, (err, out) =>
      resolve(err ? null : out.trim().split(/\s+/).pop() || null),
    );
  });
}

const connect = (sock: string) =>
  new Promise<net.Socket>((resolve, reject) => {
    const s = net.connect(sock);
    s.once("connect", () => {
      s.off("error", reject);
      resolve(s);
    });
    s.once("error", reject);
  });

export class Control {
  private sock?: net.Socket;
  private buf = "";
  private next = 1;
  private wait = new Map<number, { resolve: (r: any) => void; reject: (e: Error) => void }>();
  private opening?: Promise<void>;
  private following?: NodeJS.Timeout;
  private closed = false;
  /** There was no paperboatd for a while: Paperboat's list may have changed unheard. */
  private missed = false;
  onEvent: (e: Record<string, unknown>) => void = () => {};
  onClose: () => void = () => {};

  private path: string;
  private autostart: boolean;
  constructor(sock = socketPath(), autostart = true) {
    this.path = sock;
    this.autostart = autostart;
  }

  get connected() {
    return !!this.sock;
  }

  /** Where paperboatd's pbr service listens, beside its own socket, and the environment to start paperboatd with when it
   *  isn't there: one that finds none when this one starts none. */
  get pbr(): { socket: string; env: NodeJS.ProcessEnv } {
    const { PATH, PAPERBOATD, ...rest } = process.env;
    return { socket: path.join(path.dirname(this.path), "pbr.sock"), env: this.autostart ? process.env : rest };
  }

  private async open() {
    let s: net.Socket;
    try {
      s = await connect(this.path);
    } catch (e) {
      if (!this.autostart) throw new ControlError(say("malachite.msg.paperboatd-not-running", { socket: this.path }));
      const d = daemonPath();
      if (!d) throw new ControlError(say("malachite.msg.paperboatd-not-found"));
      fs.mkdirSync(path.dirname(this.path), { recursive: true });
      const log = fs.openSync(path.join(path.dirname(this.path), "paperboatd.log"), "a");
      // a $PAPERBOATD that isn't there (or can't run) fails the spawn: say so at once (unhandled, it ended the server)
      let failed: Error | undefined;
      spawn(d, ["--socket", this.path], { detached: true, stdio: ["ignore", log, log] })
        .on("error", (err) => {
          failed = err;
        })
        .unref();
      let last = e;
      for (let i = 0; i < 200; i++) {
        // up to 20 s: a first start probes podman and docker
        await new Promise((r) => setTimeout(r, 100));
        if (failed)
          throw new ControlError(say("malachite.msg.paperboatd-start-failed", { path: d, error: failed.message }));
        try {
          s = await connect(this.path);
          break;
        } catch (err) {
          last = err;
        }
      }
      if (!s!)
        throw new ControlError(
          say("malachite.msg.paperboatd-no-answer", {
            error: String(last),
            log: path.join(path.dirname(this.path), "paperboatd.log"),
          }),
        );
    }
    await this.take(s);
  }

  /** The connection from here on, told every event. */
  private async take(s: net.Socket) {
    if (this.closed) return void s.destroy(); // closed while it was being opened
    s.setEncoding("utf8");
    s.on("data", (d: string) => this.data(d));
    s.on("close", () => {
      this.sock = undefined;
      this.missed = true;
      for (const w of this.wait.values()) w.reject(new ControlError(say("malachite.msg.paperboatd-went-away")));
      this.wait.clear();
      this.onClose();
    });
    s.on("error", () => {});
    this.sock = s;
    await this.call("subscribe");
    if (this.missed) this.onEvent({ event: "list.changed" });
    this.missed = false;
  }

  private data(d: string) {
    this.buf += d;
    for (let i: number; (i = this.buf.indexOf("\n")) >= 0; ) {
      const line = this.buf.slice(0, i);
      this.buf = this.buf.slice(i + 1);
      let m: any;
      try {
        m = JSON.parse(line);
      } catch {
        continue;
      }
      if (m.event) {
        this.onEvent(m);
        continue;
      }
      const w = this.wait.get(m.id);
      if (!w) continue;
      this.wait.delete(m.id);
      m.ok
        ? w.resolve(m.result)
        : w.reject(new ControlError(say("malachite.msg.paperboatd-refused", { error: m.error ?? "request failed" })));
    }
  }

  async call<T = any>(op: string, args: Record<string, unknown> = {}): Promise<T> {
    if (!this.closed && !this.sock && op !== "subscribe")
      await (this.opening ??= this.open().finally(() => (this.opening = undefined)));
    // after `close` nothing is written, and no paperboatd is looked for or started: the leases went with the connection
    if (this.closed) throw new ControlError(say("malachite.msg.paperboatd-went-away"));
    const id = this.next++;
    return new Promise<T>((resolve, reject) => {
      this.wait.set(id, { resolve, reject });
      this.sock!.write(JSON.stringify({ id, op, args }) + "\n");
    });
  }

  /** paperboatd's events are heard from here on, now or once one runs: it starts none, and looks again every 5 s. */
  async follow(everyMs = 5000): Promise<void> {
    if (this.closed) return;
    this.following ??= setInterval(() => void this.follow(), everyMs).unref();
    if (this.sock || this.opening) return;
    const s = await connect(this.path).catch(() => undefined);
    if (!s) this.missed = true;
    if (this.sock || this.opening || !this.following)
      s?.destroy(); // a call connected meanwhile, or the server ends
    else if (s) await this.take(s).catch(() => {});
  }

  /** Ends the connection for good. */
  close() {
    this.closed = true;
    clearInterval(this.following);
    this.following = undefined;
    this.sock?.end();
  }
}
