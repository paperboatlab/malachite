// The page of a shared hub when its host changes what a person may do (server/share.ts, client/guest.ts): Paperboat ends
// that person's connections, the page comes back by itself with the new right, and what was typed is kept. Paperboat's
// gateway here is a stand-in for each person, which says their May and cuts what they have open when it changes.
// Needs the built page (npm run build) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";
import { fakeDaemon, fakeRuntime } from "./fakes.ts";

const KEY = "k".repeat(48);
const HUB = "h_rights";
const BASE = `/h/${HUB}/malachite`;
const NOTE = "# Pump\n\nalpha line\n\nbeta line\n\n```julia\nflow = 1\n```\n\n![[fit.jl]]\n\n---\n\ngamma line\n";

type May = "run" | "edit";
/** One person's way to the Malachite on `port`, as Paperboat's gateway is to them. */
async function gate(port: number, name: string, color: number, first: May) {
  let may = first,
    held = false,
    late = 0;
  const open = new Set<() => void>();
  const headers = (req: http.IncomingMessage) => ({
    ...req.headers,
    "x-paperboat-gateway": KEY,
    "x-paperboat-hub-id": HUB,
    "x-paperboat-base": BASE,
    "x-paperboat-person-id": name,
    "x-paperboat-person-name": name,
    "x-paperboat-person-color": String(color),
    "x-paperboat-session-id": `session-${name}`,
    "x-paperboat-person-may": may,
  });
  const on = (req: http.IncomingMessage) =>
    http.request({
      host: "127.0.0.1",
      port,
      path: req.url!.slice(BASE.length),
      method: req.method,
      headers: headers(req),
      agent: false,
    });
  const server = http.createServer((req, res) => {
    // what the kit asks of the hub itself (who is here, its overview): a hub with nobody in it
    if (!req.url!.startsWith(`${BASE}/`))
      return void res
        .writeHead(200, { "content-type": "application/json" })
        .end(JSON.stringify({ id: HUB, name: "Furuta Lab", apps: [], scripts: [], people: [] }));
    let there: http.ClientRequest | undefined;
    const stop = () => {
      there?.destroy();
      res.destroy();
    };
    open.add(stop);
    res.on("close", () => {
      open.delete(stop);
      there?.destroy();
    });
    // held: a change that is on its way never gets there
    if (held && req.method !== "GET") return;
    there = on(req);
    there.on("response", (r) => {
      res.writeHead(r.statusCode!, r.headers);
      res.flushHeaders();
      r.on("error", () => res.destroy());
      r.pipe(res);
    });
    there.on("error", () => res.destroy());
    req.pipe(there);
  });
  server.on("upgrade", (req, socket, head) => {
    const there = on(req);
    const stop = () => {
      socket.destroy();
      there.destroy();
    };
    open.add(stop);
    socket.on("close", () => open.delete(stop)).on("error", stop);
    there.on("error", stop).on("response", stop);
    there.on("upgrade", (r, up, extra) => {
      const lines = Object.entries(r.headers).map(([k, v]) => `${k}: ${v}\r\n`);
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${lines.join("")}\r\n`);
      socket.write(extra);
      up.on("error", stop).on("close", stop);
      up.pipe(socket);
      up.write(head);
      socket.on("data", (d) => {
        if (held) return;
        if (late) setTimeout(() => up.writable && up.write(d), late);
        else up.write(d);
      });
      open.add(() => up.destroy());
    });
    there.end();
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}${BASE}/`,
    /** Nothing that this person types gets through from now on, as on a slow network. */
    hold: () => void (held = true),
    /** What this person types takes `ms` to get there from now on. */
    slow: (ms: number) => void (late = ms),
    /** The host changes their right: what they have open ends at once, in every window. */
    change(now: May) {
      may = now;
      held = false;
      for (const stop of [...open]) stop();
      open.clear();
    },
    close() {
      for (const stop of [...open]) stop();
      server.closeAllConnections();
      server.close();
    },
  };
}

async function setup() {
  const tmp = tempDir("mlc-rights-page-"),
    ipc = path.join(tmp, "ipc"),
    hub = makeHub(path.join(tmp, "hub"), { id: HUB, name: "Furuta Lab" });
  fs.mkdirSync(ipc);
  fs.writeFileSync(path.join(hub, "a.md"), NOTE);
  fs.writeFileSync(path.join(hub, "fit.jl"), "fit = 2\n");
  fs.writeFileSync(path.join(hub, "notes.txt"), "first\n");
  const daemon: Parameters<typeof fakeDaemon>[2] = { calls: [] },
    evals: string[] = [],
    runtime = fakeRuntime(path.join(ipc, "runtime.sock"), evals),
    paperboatd = fakeDaemon(path.join(tmp, "control.sock"), ipc, daemon);
  process.env.PAPERBOAT_GATEWAY_TOKEN = KEY;
  const app = await startApp(hub, { tmp, sock: path.join(tmp, "control.sock") }).finally(
    () => delete process.env.PAPERBOAT_GATEWAY_TOKEN,
  );
  const port = (app.server.address() as AddressInfo).port,
    gates: Awaited<ReturnType<typeof gate>>[] = [],
    errors: string[] = [];
  /** A window of someone's: a context each, or a second one of `gate`'s. */
  const window = async (to: Awaited<ReturnType<typeof gate>>, at = "?open=a.md") => {
    const page = await (await app.browser.newContext()).newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${to.url}${at}`);
    // a page that is loaded again forgets this, and everything that was typed in it
    await page.evaluate(() => Object.assign(globalThis, { stayed: true }));
    return page;
  };
  return {
    hub,
    daemon,
    evals,
    errors,
    window,
    async person(name: string, color: number, may: May) {
      const g = await gate(port, name, color, may);
      gates.push(g);
      return g;
    },
    async close() {
      for (const g of gates) g.close();
      await app.close();
      runtime.close();
      paperboatd.close();
    },
  };
}

const stayed = async (...pages: Page[]) => {
  for (const p of pages) assert.equal(await p.evaluate(() => (globalThis as { stayed?: boolean }).stayed), true);
};
const run = (p: Page) => p.getByRole("button", { name: /^(Run|Rerun)\b/ });
const nocell = (p: Page) => p.locator(".nocell");
const runtimes = (p: Page) => p.locator("header.bar").getByRole("button", { name: /Runtimes/ });
/** The page has its cells' Run and its Runtimes key, or neither, and says of each cell why. */
async function may(p: Page, what: May) {
  await (what === "run" ? run(p) : nocell(p)).nth(1).waitFor({ timeout: 15_000 });
  assert.equal(await nocell(p).count(), what === "run" ? 0 : 2);
  assert.equal((await run(p).count()) > 0, what === "run");
  assert.equal(await runtimes(p).count(), what === "run" ? 1 : 0);
}
const line = async (p: Page, text: string) => {
  await p.locator(".pm-doc").getByText(text).click();
  await p.keyboard.press(END);
};
const shows = (p: Page, text: string) => p.locator(".pm-doc").getByText(text).waitFor({ timeout: 15_000 });

test("in a shared hub the page follows what a person may, as the host changes it, and keeps what they typed", {
  skip,
  timeout: 120_000,
}, async () => {
  const t = await setup();
  try {
    const ada = await t.person("Ada", 1, "run"),
      bo = await t.person("Bo", 2, "edit"),
      a = await t.window(ada),
      b = await t.window(bo),
      b2 = await t.window(bo);
    await may(a, "run");
    await may(b, "edit");
    await may(b2, "edit");
    assert.match((await nocell(b).first().textContent())!, /doesn't run from this computer/);

    // given: both of Bo's windows
    bo.change("run");
    await may(b, "run");
    await may(b2, "run");
    await may(a, "run");
    await stayed(a, b, b2);

    // taken while Ada's cell waits for its runtime, with no Stop left to press: it never runs
    let start = () => {};
    t.daemon.starting = new Promise<void>((ok) => (start = ok));
    await run(a).first().click();
    await a.getByRole("button", { name: "Stop" }).waitFor();
    ada.change("edit");
    await nocell(a).nth(1).waitFor({ timeout: 15_000 });
    assert.equal(await a.getByRole("button", { name: "Stop" }).count(), 0);
    await a.locator(".cell .runs").waitFor();
    start();
    const skipped = a.locator(".cell").first().getByText("skipped");
    await skipped.waitFor({ timeout: 15_000 });
    assert.match((await skipped.getAttribute("title"))!, /host hasn't let you run/);
    assert.deepEqual(t.evals, []);
    await may(a, "edit");
    await stayed(a);

    // typed, and not gone out yet, when the right is taken: it goes out once the page is back, and the other sees it
    await line(b, "alpha line");
    bo.hold();
    await b.keyboard.type(" typed as it was taken", { delay: 10 });
    await new Promise((r) => setTimeout(r, 1200));
    assert.ok(!fs.readFileSync(path.join(t.hub, "a.md"), "utf8").includes("typed"), "none of it is out");
    bo.change("edit");
    await b.keyboard.type(" and after", { delay: 10 });
    const file = path.join(t.hub, "a.md");
    await waitForFile(file, (s) => s.includes("alpha line typed as it was taken and after"), 20_000);
    await shows(a, "alpha line typed as it was taken and after");
    await may(b, "edit");
    await may(b2, "edit");

    // the same when it is given
    await line(b, "beta line");
    bo.hold();
    await b.keyboard.type(" typed as it was given", { delay: 10 });
    await new Promise((r) => setTimeout(r, 1200));
    assert.ok(!fs.readFileSync(file, "utf8").includes("given"));
    bo.change("run");
    await waitForFile(file, (s) => s.includes("beta line typed as it was given"), 20_000);
    await shows(b, "beta line typed as it was given");
    await may(b, "run");

    // and in a file that isn't a note, saved by its own request
    await b2.goto(`${bo.url}?open=notes.txt`);
    await b2.evaluate(() => Object.assign(globalThis, { stayed: true }));
    await b2.locator(".cm-line").getByText("first").click();
    await b2.keyboard.press(END);
    bo.hold();
    await b2.keyboard.type(" and second", { delay: 10 });
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal(fs.readFileSync(path.join(t.hub, "notes.txt"), "utf8"), "first\n");
    bo.change("edit");
    await waitForFile(path.join(t.hub, "notes.txt"), "first and second\n", 30_000);
    await stayed(a, b, b2);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("words typed just before going to the slides reach the note another person is typing in", {
  skip,
  timeout: 120_000,
}, async () => {
  const t = await setup();
  try {
    const ada = await t.person("Ada", 1, "run"),
      bo = await t.person("Bo", 2, "edit"),
      a = await t.window(ada),
      b = await t.window(bo),
      file = path.join(t.hub, "a.md");
    await shows(a, "beta line");
    await shows(b, "beta line");
    const slides = (p: Page) => p.locator(".crumb").getByRole("button", { name: "Slides", exact: true });
    // given: what Ada types is a while on its way, and Ada is at the slides before it has arrived
    ada.slow(1500);
    await line(a, "alpha line");
    await a.keyboard.type(" ada");
    await slides(a).click();
    // in that moment Bo types in another line, and another program writes a third
    await line(b, "beta line");
    await b.keyboard.type(" bo");
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("gamma line", "gamma line, pulled"));
    const all = ["alpha line ada", "beta line bo", "gamma line, pulled"];
    await waitForFile(file, (s) => all.every((w) => s.includes(w)), 20_000);
    for (const w of all) await a.locator(".slides").getByText(w).waitFor({ timeout: 15_000 });
    // back in the note, and on in it
    await slides(a).click();
    for (const w of all) await shows(a, w);
    await line(a, "gamma line, pulled");
    await a.keyboard.type(" on");
    await waitForFile(file, (s) => [...all, "pulled on"].every((w) => s.includes(w)), 20_000);
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});
