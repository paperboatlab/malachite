// Who may run code in a shared hub, said for each person (server/share.ts): Paperboat sends a person's May with every
// request; `--share`, and a Paperboat from before that, say it once for everybody. Here the gateway is the test itself.
import assert from "node:assert/strict";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { after, before, test } from "node:test";
import { socketChannel, WebSocketAsk } from "@paperboatlab/collab/websocket";
import { Fragment, Slice } from "prosemirror-model";
import { ReplaceStep } from "prosemirror-transform";
import WebSocket from "ws";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { cliIdle } from "../server/paperboatCli.ts";
import { readCode, spoken } from "../server/shareCode.ts";
import { parse, schema } from "../shared/noteDocument.ts";
import { makeHub, tempDir } from "./browser.ts";
import { fakeDaemon, fakeRuntime } from "./fakes.ts";
import { standInCli } from "./standIn.ts";
import { openStream } from "./stream.ts";

const THERE = "127.0.0.2";
const skip = process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it";
const KEY = "k".repeat(48);
const tmp = tempDir("mlc-rights-");
const was = { ...process.env };
before(() => {
  const home = path.join(tmp, "home");
  Object.assign(process.env, {
    PAPERBOAT_HOME: home,
    XDG_CONFIG_HOME: path.join(tmp, "config"),
    PAPERBOAT_BIN: standInCli(tmp, [], home),
  });
});
after(async () => {
  await cliIdle();
  process.env = was;
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const NOTE = "# Pump\n\none\n\ntwo\n\n```julia\nslow\n```\n\n```julia\nsecond\n```\n";
const until = async (ok: () => boolean | Promise<boolean>, ms = 6000) => {
  for (const end = Date.now() + ms; !(await ok()) && Date.now() < end; ) await new Promise((r) => setTimeout(r, 20));
  assert.ok(await ok(), "waited for something that didn't come");
};
/** The step that types `add` right after `word`, in the note `text`. */
function typed(text: string, word: string, add: string) {
  let at = -1;
  parse(text).descendants((node, pos) => {
    if (at < 0 && node.isText && node.text!.includes(word)) at = pos + node.text!.indexOf(word) + word.length;
  });
  return new ReplaceStep(at, at, new Slice(Fragment.from(schema.text(add)), 0, 0)).toJSON();
}

type May = "run" | "edit" | undefined;
let n = 0;
/** A shared hub as Paperboat starts Malachite for it, on a stand-in daemon and runtime. `flag`: the one flag of the
 *  whole share (PAPERBOAT_SHARE_CELLS). */
async function rig({ flag = false } = {}) {
  const dir = path.join(tmp, `${++n}`),
    ipc = path.join(dir, "ipc"),
    calls: { op: string; args: any }[] = [],
    evals: string[] = [];
  fs.mkdirSync(ipc, { recursive: true });
  const root = fs.realpathSync(makeHub(path.join(dir, "hub"), { id: `h_rights${n}`, name: "Furuta Lab" }));
  fs.writeFileSync(path.join(root, "a.md"), NOTE);
  const id = `h_rights${n}`;
  const daemon: Parameters<typeof fakeDaemon>[2] = { calls };
  const runtime = fakeRuntime(path.join(ipc, "runtime.sock"), evals),
    paperboatd = fakeDaemon(path.join(dir, "control.sock"), ipc, daemon);
  const set = {
    PAPERBOAT_GATEWAY_TOKEN: KEY,
    PAPERBOAT_SHARE_CELLS: flag ? JSON.stringify({ root, hub: id, execute: "julia" }) : undefined,
  };
  for (const [k, v] of Object.entries(set))
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  const app = serve(root, 0, new Control(path.join(dir, "control.sock"), false), undefined, { writeMs: 50 });
  delete process.env.PAPERBOAT_GATEWAY_TOKEN;
  delete process.env.PAPERBOAT_SHARE_CELLS;
  await once(app.server, "listening");
  const url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
  const open: (() => void)[] = [];

  /** Someone in the hub, whose requests carry what Paperboat says of them now. `session`: their sign-in's. */
  const person = (name: string, may: May, session = `s-${name}`) => {
    const headers = (): Record<string, string> => ({
      "x-paperboat-gateway": KEY,
      "x-paperboat-hub-id": id,
      "x-paperboat-base": `/h/${id}/malachite`,
      "x-paperboat-person-id": name,
      "x-paperboat-person-name": name,
      "x-paperboat-person-color": name === "Ada" ? "1" : "2",
      "x-paperboat-session-id": session,
      ...(p.may && { "x-paperboat-person-may": p.may }),
    });
    const post = (route: string, body: object = {}) =>
      fetch(`${url}/api/${route}`, {
        method: "POST",
        headers: { ...headers(), "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    const p = {
      may,
      headers,
      post,
      status: async (route: string, body: object = {}) => (await post(route, body)).status,
      get: (route: string) => fetch(url + route, { headers: headers() }),
      /** A window's event stream: what it has heard. */
      async stream(window: string) {
        const ctl = new AbortController(),
          r = await openStream(`${url}/events?window=${window}`, { headers: headers(), signal: ctl.signal }),
          heard: Record<string, any>[] = [];
        assert.equal(r.status, 200);
        open.push(() => ctl.abort());
        void (async () => {
          let text = "";
          for await (const part of r.body.pipeThrough(new TextDecoderStream())) {
            const lines = (text + part).split("\n");
            text = lines.pop()!;
            for (const line of lines) if (line.startsWith("data: ")) heard.push(JSON.parse(line.slice(6)));
          }
        })().catch(() => {});
        const of = (type: string) => heard.filter((e) => e.type === type);
        return { of, close: () => ctl.abort() };
      },
      /** The hashes of the note's cells, as their page reads them. */
      async hashes() {
        const r = await p.get("/api/note?path=a.md");
        assert.equal(r.status, 200);
        return ((await r.json()) as { cells: { hash: string }[] }).cells.map((c) => c.hash);
      },
    };
    return p;
  };
  const tell = async (message: string, body: object, key = KEY) => {
    const r = await fetch(`${url}/_paperboat/${message}`, {
      method: "POST",
      headers: { "x-paperboat-gateway": key, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return r.status;
  };
  /** Paperboat's own message that a sign-in's right changed. */
  const rights = (sessionId: string, may: string, key = KEY) => tell("rights", { sessionId, may }, key);
  /** And that a sign-in is over: signed out, or taken out by the host. */
  const revoke = (sessionId: string) => tell("revoke", { sessionId });
  const close = async () => {
    for (const stop of open) stop();
    app.server.closeAllConnections();
    await new Promise((r) => app.server.close(r));
    runtime.close();
    paperboatd.close();
  };
  return { root, url, person, rights, revoke, calls, evals, daemon, close };
}
/** A run's state as a stream heard it last, by its cell's hash. */
const stateOf = (s: { of: (type: string) => Record<string, any>[] }, hash: string) =>
  s.of("cell").findLast((e) => e.run.hash === hash)?.run.state as string | undefined;

test("the request that Paperboat starts with is told that each person's right counts here", async () => {
  const t = await rig();
  try {
    // Paperboat asks for `/` with no sign-in: an app that answers this way is never started again for who may run
    const r = await fetch(t.url);
    assert.equal(r.status, 403);
    assert.equal(r.headers.get("x-paperboat-rights"), "1");
  } finally {
    await t.close();
  }
});

test("a cell run from another computer says why no Julia started: Paperboat's reason, else what to install", async () => {
  const t = await rig();
  try {
    const ada = t.person("Ada", "run"),
      a = await ada.stream("ada-window-1");
    await until(() => a.of("cells").length === 1);
    const [slow] = await ada.hashes();
    const failed = () => a.of("session").filter((e) => e.state === "failed");
    for (const [lease, said] of [
      // Paperboat gave something else than the Podman container that was asked for
      [{ backend: "docker" }, /only in Podman.*install or update podman \(podman\.io\)/],
      // it gave a reason of its own
      [{ state: "failed", readonly: false, error: "there is no room left" }, /^there is no room left$/],
    ] as const) {
      const before = failed().length;
      t.daemon.lease = lease;
      assert.equal(await ada.status("run", { path: "a.md", hash: slow }), 200);
      await until(() => failed().length > before);
      assert.match(failed().at(-1)!.error, said);
    }
  } finally {
    await t.close();
  }
});

test("one may run and one may only edit: requests, events, the page, live editing over requests and a socket", async () => {
  const t = await rig();
  try {
    const ada = t.person("Ada", "run"),
      bo = t.person("Bo", "edit"),
      a = await ada.stream("ada-window-1"),
      b = await bo.stream("bo-window-1");
    await until(() => a.of("cells").length === 1 && b.of("cells").length === 1);
    assert.deepEqual([a.of("cells")[0].cells, b.of("cells")[0].cells], ["julia", "no-cells"]);
    assert.match(await (await ada.get("/")).text(), /<html data-guest="julia"/);
    assert.match(await (await bo.get("/")).text(), /<html data-guest="no-cells"/);

    const [slow] = await bo.hashes();
    for (const [route, body] of [
      ["run", { path: "a.md", hash: slow }],
      ["run-all", { path: "a.md" }],
      ["clear", { path: "a.md", file: "x.jl" }],
      ["interrupt", { lang: "julia" }],
      ["restart", { lang: "julia" }],
      ["ask", { lang: "julia", op: "complete" }],
    ] as const) {
      const r = await bo.post(route, body);
      assert.equal(r.status, 403, route);
      assert.equal(((await r.json()) as { id: string }).id, "malachite.msg.share-cells-off", route);
    }
    assert.equal((await bo.get("/api/runtimes")).status, 403);
    assert.ok(!t.calls.some((c) => c.op === "acquire"), "who may only edit starts nothing");

    assert.equal(await ada.status("run", { path: "a.md", hash: slow }), 200);
    // the run is the note's: both see it, as its saved output is in the note for both
    await until(() => stateOf(a, slow) === "done" && stateOf(b, slow) === "done");
    const lease = t.calls.find((c) => c.op === "acquire")!.args;
    assert.deepEqual([lease.mode, lease.backend, lease.readonly], ["session", "podman", true]);
    await until(() => a.of("session").length > 0);
    assert.deepEqual(b.of("session"), [], "news of a session is for who may run");
    assert.equal((await ada.get("/api/runtimes")).status, 200);
    assert.equal((await bo.get("/api/runtimes")).status, 403);

    // live editing is everybody's: Ada's steps by requests, Bo's over the window's socket
    const join = { path: "a.md" };
    const joined = (await (await ada.post("live/join", { ...join, window: "ada-window-1" })).json()) as any;
    assert.equal(joined.text, NOTE);
    const ws = new WebSocket(`${t.url.replace("http:", "ws:")}/api/live/socket?window=bo-window-1`, {
      headers: bo.headers(),
    });
    await once(ws, "open");
    const fallback = async (route: string, body: unknown) => {
      const r = await bo.post(`live/${route}`, body as object);
      return { status: r.status, body: await r.json() };
    };
    const link = new WebSocketAsk(socketChannel(ws as never), fallback as never);
    const { session } = (await link.ask("join", { ...join, window: "bo-window-1" })).body!;
    assert.equal(
      await ada.status("live/steps", {
        ...join,
        window: "ada-window-1",
        epoch: joined.epoch,
        version: 0,
        steps: [typed(NOTE, "one", " by Ada")],
      }),
      200,
    );
    const answer = await link.ask("steps", {
      ...join,
      window: "bo-window-1",
      session,
      epoch: joined.epoch,
      version: 1,
      steps: [typed(NOTE.replace("one", "one by Ada"), "two", " by Bo")],
    });
    assert.deepEqual([answer.status, answer.body!.version], [200, 2]);
    const both = NOTE.replace("one", "one by Ada").replace("two", "two by Bo");
    await until(() => fs.readFileSync(path.join(t.root, "a.md"), "utf8") === both);
    link.dispose();
    ws.close();
  } finally {
    await t.close();
  }
});

test("Paperboat's message of a changed right counts at once, over what a request from before it says", async () => {
  const t = await rig();
  try {
    const ada = t.person("Ada", "run"),
      other = t.person("Ada", "run", "s-other"),
      a = await ada.stream("ada-window-1"),
      [slow, second] = await other.hashes();
    let start = () => {};
    t.daemon.starting = new Promise<void>((ok) => (start = ok));
    assert.equal(await ada.status("run-all", { path: "a.md" }), 200);
    await until(() => stateOf(a, slow) === "running" && stateOf(a, second) === "queued");

    // no request of Ada's says it, and Paperboat may send it again
    assert.equal(await t.rights("s-Ada", "edit"), 204);
    assert.equal(await t.rights("s-Ada", "edit"), 204);
    // what waits is over at once, before the cell ahead of it has even begun
    await until(() => stateOf(a, second) === "skipped");
    assert.equal(stateOf(a, slow), "running");
    // requests that were on their way still say "run", from either of her sign-ins
    assert.equal(await ada.status("run", { path: "a.md", hash: second }), 403);
    assert.equal(await other.status("run", { path: "a.md", hash: second }), 403);
    start();
    await until(() => stateOf(a, slow) === "skipped" && stateOf(a, second) === "skipped");
    assert.deepEqual(t.evals, [], "neither began to run");

    // only Paperboat's message counts, and only one that says which right
    assert.equal(await t.rights("s-Ada", "run", "x".repeat(48)), 403);
    assert.equal(await t.rights("s-Ada", "both"), 403);
    assert.equal(await ada.status("run", { path: "a.md", hash: second }), 403);

    // given back: what a request from before says doesn't count either way
    assert.equal(await t.rights("s-Ada", "run"), 204);
    ada.may = "edit";
    assert.equal(await ada.status("run", { path: "a.md", hash: second }), 200);
    await until(() => stateOf(a, second) === "done");

    // for a sign-in that has asked for nothing yet: its first request is read by it
    assert.equal(await t.rights("s-Bo", "edit"), 204);
    assert.equal(await t.person("Bo", "run").status("run", { path: "a.md", hash: slow }), 403);
  } finally {
    await t.close();
  }
});

test("a right taken away ends what waits, a cell whose runtime is starting too, and stops what has begun", async () => {
  const t = await rig();
  try {
    const ada = t.person("Ada", "run"),
      a = await ada.stream("ada-window-1"),
      [slow, second] = await ada.hashes();
    const cell = (hash: string) => a.of("cell").findLast((e) => e.run.hash === hash)!.run;
    const text = (hash: string) => cell(hash).outputs.map((o: { text?: string }) => o.text);
    // once, so that the cells have an output
    assert.equal(await ada.status("run-all", { path: "a.md" }), 200);
    await until(() => stateOf(a, second) === "done");
    const ran = cell(slow).ran;

    // Julia starts again, and takes its time: the host takes the right meanwhile. Ada's first computer is asleep, and
    // only her other one says so
    assert.equal(await ada.status("restart", { lang: "julia" }), 200);
    let start = () => {};
    t.daemon.starting = new Promise<void>((ok) => (start = ok));
    assert.equal(await ada.status("run-all", { path: "a.md" }), 200);
    await until(() => stateOf(a, slow) === "running" && stateOf(a, second) === "queued");
    const other = t.person("Ada", "edit", "s-other");
    await other.stream("ada-window-2");
    assert.equal(await other.status("run", { path: "a.md", hash: second }), 403);
    start();
    await until(() => stateOf(a, slow) === "skipped" && stateOf(a, second) === "skipped");
    assert.deepEqual(t.evals, ["slow", "second"], "neither began to run");
    assert.deepEqual([cell(slow).ran, text(second)], [ran, ["second\n"]], "with the output they had");
    const saved = (await (await ada.get("/api/note?path=a.md")).json()) as {
      outputs: Record<string, { state: string }>;
    };
    assert.deepEqual([saved.outputs[slow].state, saved.outputs[second].state], ["done", "done"]);

    // given back: it runs again
    assert.equal(await ada.status("run-all", { path: "a.md" }), 200);
    await until(() => stateOf(a, second) === "done" && t.evals.length === 4);

    // taken while the first cell runs: it is asked to stop (this runtime finishes it all the same), and the second one,
    // which waits, keeps the output it had
    const interrupts = () => t.calls.filter((c) => c.op === "interrupt").length;
    assert.equal(await ada.status("run-all", { path: "a.md" }), 200);
    await until(() => t.evals.length === 5);
    assert.equal(interrupts(), 0);
    await other.stream("ada-window-2");
    await until(() => stateOf(a, second) === "skipped" && stateOf(a, slow) === "done");
    assert.equal(interrupts(), 1);
    assert.equal(t.evals.length, 5);
    assert.deepEqual(text(second), ["second\n"]);
  } finally {
    await t.close();
  }
});

test("a running cell stops once its person is signed out or may run no more, only theirs, and not for a closed window", async () => {
  const t = await rig();
  try {
    // a cell that ends only as its session does, a moment after it was asked to stop
    fs.writeFileSync(path.join(t.root, "b.md"), "# Rig\n\n```julia\nhang\n```\n");
    const bo = t.person("Bo", "run"),
      b = await bo.stream("bo-window-1"),
      [, second] = await bo.hashes(),
      note = (await (await bo.get("/api/note?path=b.md")).json()) as { cells: { hash: string }[] },
      hang = note.cells[0].hash;
    const interrupts = () => t.calls.filter((c) => c.op === "interrupt").length;
    /** Their cell runs, and Bo's waits behind it. */
    const behind = async (name: string) => {
      const person = t.person(name, "run"),
        window = await person.stream(`${name.toLowerCase()}-window-1`),
        began = t.evals.length;
      assert.equal(await person.status("run", { path: "b.md", hash: hang }), 200);
      await until(() => t.evals.length === began + 1);
      assert.equal(await bo.status("run", { path: "a.md", hash: second }), 200);
      await until(() => stateOf(b, second) === "queued");
      return { window, began };
    };

    const ada = await behind("Ada");
    // her window closes, and somebody else's sign-in and right end: it goes on
    ada.window.close();
    const cy = t.person("Cy", "run");
    await cy.stream("cy-window-1");
    assert.equal(await t.rights("s-Cy", "edit"), 204);
    assert.equal(await t.revoke("s-Cy"), 204);
    await new Promise((r) => setTimeout(r, 500));
    assert.deepEqual([interrupts(), stateOf(b, hang), stateOf(b, second)], [0, "running", "queued"]);
    // she signs out, or the host takes her out: stopped, as by Stop, and the next one's turn comes
    assert.equal(await t.revoke("s-Ada"), 204);
    await until(() => t.evals.length === ada.began + 2 && stateOf(b, second) === "done");
    assert.deepEqual([interrupts(), stateOf(b, hang)], [1, "failed"]);

    const dee = await behind("Dee");
    assert.equal(await t.rights("s-Dee", "edit"), 204);
    await until(() => t.evals.length === dee.began + 2 && stateOf(b, second) === "done");
    assert.deepEqual([interrupts(), stateOf(b, hang)], [2, "failed"]);
  } finally {
    await t.close();
  }
});

test("the header counts from the share's own connection only, never from a browser", { skip }, async () => {
  // through Paperboat: with the share's token the header gives the right, with any other request nothing
  const t = await rig();
  try {
    const ada = t.person("Ada", "run");
    const [slow] = await ada.hashes();
    const forged = await fetch(`${t.url}/api/run`, {
      method: "POST",
      headers: { ...ada.headers(), "content-type": "application/json", "x-paperboat-gateway": "x".repeat(48) },
      body: JSON.stringify({ path: "a.md", hash: slow }),
    });
    assert.equal(forged.status, 403);
    assert.ok(!t.calls.some((c) => c.op === "acquire"));
    assert.equal(await ada.status("run", { path: "a.md", hash: slow }), 200);
  } finally {
    await t.close();
  }
  // `--share` without --share-cells: who is signed in there is no Paperboat, whatever headers their browser sends
  const root = makeHub(path.join(tmp, "share"), { id: "h_share", name: "Furuta Lab" });
  fs.writeFileSync(path.join(root, "a.md"), NOTE);
  const app = serve(root, 0, new Control(path.join(tmp, "none.sock"), false), undefined, {
    share: { at: [{ ip: THERE, name: THERE }], cells: false },
  });
  await once(app.server, "listening");
  const port = (app.server.address() as AddressInfo).port;
  await app.share!.listen(port);
  const origin = `http://${THERE}:${port}`;
  const ask = (url: string, headers: Record<string, string>, body?: string) =>
    new Promise<{ status: number; text: string; headers: http.IncomingHttpHeaders }>((ok, no) => {
      const req = http.request(
        { host: THERE, port, path: url, method: body === undefined ? "GET" : "POST", headers, agent: false },
        (res) => {
          let text = "";
          res.setEncoding("utf8").on("data", (d) => (text += d));
          res.on("end", () => ok({ status: res.statusCode!, text, headers: res.headers }));
        },
      );
      req.on("error", no);
      req.end(body);
    });
  try {
    const signedIn = await ask(
      "/share/sign-in",
      { origin, "content-type": "application/x-www-form-urlencoded" },
      new URLSearchParams({ name: "Mallory", code: spoken(readCode(root)!) }).toString(),
    );
    assert.equal(signedIn.status, 303);
    const headers = {
      origin,
      cookie: signedIn.headers["set-cookie"]![0].split(";")[0],
      "x-paperboat-person-may": "run",
      "x-paperboat-gateway": KEY,
      "x-paperboat-session-id": "s-Mallory",
    };
    const note = await ask("/api/note?path=a.md", headers);
    const hash = (JSON.parse(note.text) as { cells: { hash: string }[] }).cells[0].hash;
    assert.equal((await ask("/api/run", headers, JSON.stringify({ path: "a.md", hash }))).status, 403);
    const stop = new AbortController();
    const news = await openStream(`${origin}/events?window=mallory-window`, { headers, signal: stop.signal });
    let heard = "";
    for await (const part of news.body.pipeThrough(new TextDecoderStream())) {
      heard += part;
      if (heard.includes('"cells"')) break; // an event stream doesn't end: what it says first is enough
    }
    stop.abort();
    assert.match(heard, /"cells":"no-cells"/);
  } finally {
    app.server.closeAllConnections();
    await new Promise((r) => app.server.close(r));
  }
});

test("an older Paperboat sends no May: its one flag counts for everybody, as before, and a May counts over it", async () => {
  for (const flag of [false, true]) {
    const t = await rig({ flag });
    try {
      // no May: the flag, for both
      for (const name of ["Ada", "Bo"]) {
        const p = t.person(name, undefined),
          [slow] = await p.hashes();
        assert.equal(await p.status("run", { path: "a.md", hash: slow }), flag ? 200 : 403, `${name}, ${flag}`);
      }
      // a May: the flag isn't read
      const may = flag ? "edit" : "run",
        cy = t.person("Cy", may),
        [slow] = await cy.hashes();
      assert.equal(await cy.status("run", { path: "a.md", hash: slow }), flag ? 403 : 200, may);
    } finally {
      await t.close();
    }
  }
});
