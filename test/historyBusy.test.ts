// While another program works on a hub's history (a long `paperboat hub restore`, the first version of a big hub), the
// server answers everything else (malachite#661): the version that was due comes when the history is free, once, and
// what a person asked for waits a moment, then says who has it. The other program is a process of its own that has the
// history's lock.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { Control } from "../server/control.ts";
import { whenFree } from "../server/fileLock.ts";
import type { Version } from "../server/history.ts";
import { serve } from "../server/main.ts";
import { cliIdle } from "../server/paperboatCli.ts";
import { readCode } from "../server/shareCode.ts";
import { makeHub, tempDir } from "./browser.ts";
import { standInCli } from "./standIn.ts";

const THERE = "127.0.0.2";
const tmp = tempDir("mlc-busy-"),
  home = path.join(tmp, "home");
const was = { ...process.env };
before(() => {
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

/** Another program that has the lock `dir`, until `done`, or for 6 s: a server that stood still would never say so. */
async function holder(dir: string) {
  const p = spawn(
    process.execPath,
    [
      "-e",
      `const fs = require("node:fs"), dir = process.argv[1];
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + "/pid", String(process.pid));
const done = () => { fs.rmSync(dir, { recursive: true, force: true }); process.exit(); };
process.stdin.on("end", done).resume();
setTimeout(done, 6000);
console.log("held");`,
      dir,
    ],
    { stdio: ["pipe", "pipe", "inherit"] },
  );
  const closed = once(p, "close");
  await once(p.stdout, "data");
  return {
    says: `the hub's history is in use by process ${p.pid}`,
    async done() {
      p.stdin.end();
      await closed;
    },
  };
}
const lockOf = (id: string) => path.join(home, "hubs", id, "git.lock");

let n = 0;
const hub = (files: Record<string, string>) => {
  const id = `h_busy${++n}`,
    root = makeHub(path.join(tmp, id), { id, name: `Furuta Lab ${n}` });
  fs.appendFileSync(path.join(root, ".paperboat/hub.toml"), 'author = "Owner"\n');
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(root, f), text);
  return { id, root };
};
async function open(root: string, o: { idle?: number; share?: boolean } = {}) {
  const app = serve(root, 0, new Control(path.join(tmp, "none.sock"), false), undefined, {
    historyIdleMs: o.idle ?? 3600_000,
    soonMs: 700,
    ...(o.share && { share: { at: [{ ip: THERE, name: THERE }], cells: false } }),
  });
  await new Promise((r) => app.server.once("listening", r));
  const port = (app.server.address() as { port: number }).port;
  await app.share?.listen(port);
  const asker = (origin: string, cookie?: string) => async (method: string, url: string, body?: unknown) => {
    const began = Date.now(),
      r = await fetch(origin + url, {
        method,
        headers: { origin, ...(cookie && { cookie }), "content-type": "application/json" },
        ...(method !== "GET" && { body: JSON.stringify(body ?? {}) }),
      });
    return { ...((await r.json()) as any), status: r.status, ms: Date.now() - began };
  };
  const ask = asker(`http://127.0.0.1:${port}`);
  return {
    ask,
    async person(name: string) {
      const origin = `http://${THERE}:${port}`;
      const r = await fetch(`${origin}/share/sign-in`, {
        method: "POST",
        headers: { origin },
        body: new URLSearchParams({ name, code: readCode(root)! }),
        redirect: "manual",
      });
      return asker(origin, r.headers.get("set-cookie")!.split(";")[0]);
    },
    /** A file's versions, oldest first. */
    versions: async (file = "") => ((await ask("GET", `/api/versions?path=${file}`)).versions as Version[]).reverse(),
    async close() {
      app.server.closeAllConnections();
      await new Promise((r) => app.server.close(r));
    },
  };
}
type Server = Awaited<ReturnType<typeof open>>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** A note opens and is saved at once: nobody waits for the history. */
async function goesOn(t: Server) {
  for (const [method, url, body] of [
    ["GET", "/api/note?path=b.md"],
    ["PUT", "/api/note?path=b.md", { text: "# B, saved meanwhile\n" }],
    ["GET", "/api/versions?path=b.md"],
  ] as const) {
    const r = await t.ask(method, url, body);
    assert.equal(r.status, 200, `${method} ${url}: ${r.error}`);
    assert.ok(r.ms < 600, `${method} ${url} waited ${r.ms} ms`);
  }
}

test("a note opens and is saved while another program works on the history, and its version comes after, once", async () => {
  const { id, root } = hub({ "a.md": "# A\n", "b.md": "# B\n" }),
    t = await open(root, { idle: 200 });
  try {
    const other = await holder(lockOf(id));
    await t.ask("PUT", "/api/note?path=a.md", { text: "# A, changed\n" });
    await wait(700); // the version was due, and tried
    await goesOn(t);
    await wait(500);
    assert.deepEqual((await t.versions("a.md")).length, 1, "none was made beside the other program");
    await other.done();
    for (let i = 0; i < 100 && (await t.versions("a.md")).length < 2; i++) await wait(50);
    await wait(600);
    assert.deepEqual(
      (await t.versions()).slice(1).map((v) => v.what),
      ["Edited 2 files: a.md, b.md"],
    );
  } finally {
    await t.close();
  }
});

test("Restore and Keep mine wait a moment for the history, then say who has it and write nothing", async () => {
  const { id, root } = hub({ "a.md": "# A\n", "b.md": "# B\n" }),
    t = await open(root),
    read = () => fs.readFileSync(path.join(root, "a.md"), "utf8");
  try {
    const [first] = await t.versions("a.md");
    await t.ask("PUT", "/api/note?path=a.md", { text: "# A, changed\n" });
    const restore = () => t.ask("POST", "/api/versions/restore", { id: first.id, path: "a.md" });
    const other = await holder(lockOf(id)),
      asked = [restore(), t.ask("POST", "/api/versions/keep", { path: "a.md" })];
    await goesOn(t);
    for (const r of await Promise.all(asked))
      assert.deepEqual([r.status, r.error], [409, `${other.says}: try again when it is done`]);
    assert.equal(read(), "# A, changed\n");
    // free again before the moment is over: it is done
    const again = restore();
    await wait(200);
    await other.done();
    assert.equal((await again).status, 200);
    assert.equal(read(), "# A\n");
    const [, mine, back] = await t.versions("a.md");
    assert.equal(mine.what, "Edited");
    assert.match(back.what, /^Restored from /);
  } finally {
    await t.close();
  }
});

test("a hub whose history another program works on opens a moment later, or says who has it; the open one goes on", async () => {
  const one = hub({ "a.md": "# A\n", "b.md": "# B\n" }),
    two = hub({ "c.md": "# C\n" }),
    t = await open(one.root),
    go = (path: string) => t.ask("POST", "/api/workspace", { path }),
    here = async () => (await t.ask("GET", "/api/workspace")).workspace.hub;
  try {
    let other = await holder(lockOf(two.id));
    let going = go(two.root);
    await goesOn(t);
    const no = await going;
    assert.deepEqual([no.status, no.error], [409, `${other.says}: try again when it is done`]);
    assert.equal(await here(), one.id);
    going = go(two.root);
    await wait(200);
    await other.done();
    assert.equal((await going).status, 200);
    assert.equal(await here(), two.id);
    // the hub that closes: the next one opens without its last version, which its next open makes
    fs.writeFileSync(path.join(two.root, "c.md"), "# C, changed\n");
    other = await holder(lockOf(two.id));
    assert.equal((await go(one.root)).status, 200);
    assert.equal(await here(), one.id);
    await other.done();
    assert.equal((await go(two.root)).status, 200);
    assert.deepEqual(
      (await t.versions("c.md")).map((v) => v.outside),
      [undefined, true],
    );
  } finally {
    await t.close();
  }
});

test("a shared hub: nobody's words are written over meanwhile, and each person's version comes after, once", {
  skip: process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it",
}, async () => {
  const { id, root } = hub({ "a.md": "one\n\ntwo\n", "b.md": "# B\n" }),
    t = await open(root, { share: true }),
    read = () => fs.readFileSync(path.join(root, "a.md"), "utf8"),
    put = (ask: Server["ask"], text: string) => ask("PUT", "/api/note?path=a.md", { text });
  try {
    const ada = await t.person("Ada"),
      bo = await t.person("Bo"),
      other = await holder(lockOf(id));
    assert.equal((await put(ada, "one of Ada\n\ntwo\n")).status, 200);
    assert.equal((await put(bo, "one of Ada\n\ntwo of Bo\n")).status, 200);
    const no = await put(bo, "gone\n\ntwo of Bo\n");
    assert.equal(no.status, 409);
    assert.equal(no.error, `nothing was written over a.md: no version has it as it is now, as ${other.says}`);
    assert.equal(read(), "one of Ada\n\ntwo of Bo\n");
    await goesOn(t);
    // what was typed in it, and by whom, is known to this server alone: it doesn't close now
    const stays = await t.ask("POST", "/api/workspace", {});
    assert.deepEqual([stays.status, stays.error], [409, `${other.says}: try again when it is done`]);
    await other.done();
    for (let i = 0; i < 100 && (await t.versions("a.md")).length < 3; i++) await wait(50);
    assert.equal((await put(bo, "gone\n\ntwo of Bo\n")).status, 200);
    await t.ask("POST", "/api/versions/checkpoint");
    assert.deepEqual(
      (await t.versions("a.md")).map((v) => v.author),
      ["Owner", "Ada", "Bo", "Bo"],
    );
  } finally {
    await t.close();
  }
});

test("several locks are had together or not at all, so two programs never wait for each other", async () => {
  const dir = path.join(tmp, "locks"),
    [a, b] = [path.join(dir, "a.lock"), path.join(dir, "b.lock")],
    other = await holder(b);
  const both = whenFree([a, b], () => [a, b].map((d) => fs.existsSync(d)), 5000);
  for (let i = 0; i < 20; i++) {
    assert.equal(fs.existsSync(a), false, "one is kept while the other is waited for");
    await wait(20);
  }
  await other.done();
  assert.deepEqual(await both, [true, true]);
  assert.deepEqual(
    [a, b].map((d) => fs.existsSync(d)),
    [false, false],
  );
});
