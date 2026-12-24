// The versions of who wrote in a shared hub come before another program's (server/sharing.ts, malachite#687): a restore
// from the command line and a second Malachite on the hub ask the server that shares it to make them first, so each
// change is in Versions once, under who made it. A server that was killed doesn't hold them up.
import assert from "node:assert/strict";
import { type ChildProcess, execFile, spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { promisify } from "node:util";
import { Control } from "../server/control.ts";
import type { Version } from "../server/history.ts";
import { serve } from "../server/main.ts";
import { cliIdle } from "../server/paperboatCli.ts";
import { sharingFile } from "../server/sharing.ts";
import { readCode } from "../server/shareCode.ts";
import { makeHub, tempDir } from "./browser.ts";
import { standInCli } from "./standIn.ts";

const THERE = "127.0.0.2";
const skip = process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it";
const program = (file: string) => path.resolve(import.meta.dirname, "../server", file);
const tmp = tempDir("mlc-first-"),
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

const NOTE = "one\n\ntwo\n\nthree\n";
let n = 0;
/** A hub of Owner's with two notes; the second has a version from before. */
function hub() {
  const id = `h_first${++n}`,
    root = makeHub(path.join(tmp, id), { id, name: `Furuta Lab ${n}` });
  fs.appendFileSync(path.join(root, ".paperboat/hub.toml"), 'author = "Owner"\n');
  fs.writeFileSync(path.join(root, "a.md"), NOTE);
  fs.writeFileSync(path.join(root, "b.md"), "old\n");
  return { id, root };
}
/** A Malachite on it; its idle version comes only when a test says so. */
async function open(root: string, { share = false, idle = 3600_000 } = {}) {
  const app = serve(root, 0, new Control(path.join(tmp, "none.sock"), false), undefined, {
    historyIdleMs: idle,
    ...(share && { share: { at: [{ ip: THERE, name: THERE }], cells: false } }),
  });
  await once(app.server, "listening");
  const port = (app.server.address() as { port: number }).port;
  await app.share?.listen(port);
  const asker = (origin: string, cookie?: string) => async (method: string, url: string, body?: unknown) => {
    const r = await fetch(origin + url, {
      method,
      headers: { origin, ...(cookie && { cookie }) },
      ...(method !== "GET" && { body: JSON.stringify(body ?? {}) }),
    });
    const json = (await r.json()) as any;
    assert.equal(r.status, 200, `${method} ${url}: ${JSON.stringify(json)}`);
    return json;
  };
  const owner = asker(`http://127.0.0.1:${port}`);
  return {
    port,
    owner,
    checkpoint: () => owner("POST", "/api/versions/checkpoint"),
    /** Saves a.md as this person, with these words in place of those. */
    async edit(name: string, from: string, to: string) {
      const origin = `http://${THERE}:${port}`;
      const r = await fetch(`${origin}/share/sign-in`, {
        method: "POST",
        headers: { origin },
        body: new URLSearchParams({ name, code: readCode(root)! }),
        redirect: "manual",
      });
      const ask = asker(origin, r.headers.get("set-cookie")!.split(";")[0]);
      const text = fs.readFileSync(path.join(root, "a.md"), "utf8");
      await ask("PUT", "/api/note?path=a.md", { text: text.replace(from, to) });
    },
    /** Who made each version of a file, or of the hub, and what it says, oldest first. */
    versions: async (file = "") =>
      ((await owner("GET", `/api/versions?path=${file}`)).versions as Version[])
        .reverse()
        .map((v) => `${v.author}: ${v.what}`),
    async close() {
      app.server.closeAllConnections();
      await new Promise((r) => app.server.close(r));
    },
  };
}
/** A shared hub where Ada and Bo wrote in a.md, and no version has it yet. */
async function shared() {
  const h = hub(),
    app = await open(h.root, { share: true });
  fs.writeFileSync(path.join(h.root, "b.md"), "new\n");
  await app.checkpoint();
  const old = ((await app.owner("GET", "/api/versions?path=b.md")).versions as Version[]).at(-1)!.id;
  await app.edit("Ada", "one", "one by Ada");
  await app.edit("Bo", "three", "three by Bo");
  return { ...h, app, old, before: (await app.versions("a.md")).length };
}
/** `malachite hub restore`, a program of its own. */
const restore = (root: string, version: string, file: string) =>
  promisify(execFile)(process.execPath, [program("cli.ts"), "hub", "restore", root, version, file], {
    env: process.env,
    timeout: 60_000,
  });
const authors = (versions: string[]) => versions.map((v) => v.split(":")[0]);

for (const file of ["b.md", "a.md"])
  test(`a restore of ${file} from the command line comes after the versions of who wrote in the shared hub`, {
    skip,
  }, async () => {
    const t = await shared();
    try {
      await restore(t.root, t.old, file);
      await t.app.checkpoint(); // what the idle time would make
      assert.equal(fs.readFileSync(path.join(t.root, file), "utf8"), file === "a.md" ? NOTE : "old\n");
      const all = (await t.app.versions()).slice(-3);
      assert.deepEqual(authors(all), ["Ada", "Bo", "Owner"]);
      assert.match(all[2], new RegExp(`^Owner: Restored ${file} from `));
      const its = await t.app.versions("a.md");
      assert.deepEqual(authors(its.slice(t.before)), ["Ada", "Bo", ...(file === "a.md" ? ["Owner"] : [])]);
    } finally {
      await t.app.close();
    }
  });

test("a second Malachite on a shared hub leaves the versions to the one that shares it", { skip }, async () => {
  const t = await shared();
  try {
    // it opens the hub, and closes it
    const second = await open(t.root);
    assert.equal((await t.app.versions("a.md")).length, t.before);
    await second.close();
    assert.equal((await t.app.versions("a.md")).length, t.before);
    // its idle time is over before the other's
    const quick = await open(t.root, { idle: 50 });
    try {
      for (let i = 0; i < 100 && (await t.app.versions("a.md")).length < t.before + 2; i++) await wait(50);
      assert.deepEqual(authors((await t.app.versions("a.md")).slice(t.before)), ["Ada", "Bo"]);
      // the page there goes to another note, then restores
      await t.app.edit("Ada", "two", "two by Ada");
      await quick.checkpoint();
      await t.app.edit("Bo", "three by Bo", "three by Bo again");
      await quick.owner("POST", "/api/versions/restore", { id: t.old, path: "b.md" });
    } finally {
      await quick.close();
    }
    await t.app.checkpoint();
    assert.deepEqual(authors((await t.app.versions("a.md")).slice(t.before)), ["Ada", "Bo", "Ada", "Bo"]);
    assert.match((await t.app.versions()).at(-1)!, /^Owner: Restored b\.md from /);
  } finally {
    await t.app.close();
  }
});

test("where the sharing server is, only this account can read; nobody else can ask it for versions", {
  skip,
}, async () => {
  const t = await shared(),
    file = sharingFile(t.id);
  try {
    assert.equal(fs.statSync(file).mode & 0o777, 0o600);
    const { key } = JSON.parse(fs.readFileSync(file, "utf8"));
    const ask = (host: string, header: string, method = "POST", url = "/api/versions/checkpoint") =>
      fetch(`http://${host}:${t.app.port}${url}`, { method, headers: { "x-paperboat-versions": header } });
    assert.equal((await ask("127.0.0.1", "")).status, 403);
    assert.equal((await ask("127.0.0.1", "0".repeat(key.length))).status, 403);
    assert.equal((await ask("127.0.0.1", key, "GET", "/api/note?path=a.md")).status, 403); // the versions, nothing else
    assert.notEqual((await ask(THERE, key)).status, 200); // from another computer: signed in, or nothing
    assert.equal((await t.app.versions("a.md")).length, t.before);
    const r = await ask("127.0.0.1", key);
    assert.deepEqual([r.status, await r.json()], [200, { made: true }]);
    assert.deepEqual(authors((await t.app.versions("a.md")).slice(t.before)), ["Ada", "Bo"]);
  } finally {
    await t.app.close();
  }
  assert.ok(!fs.existsSync(file));
});

test("a sharing server that was killed holds no other program up", {
  skip,
  timeout: 90_000,
}, async () => {
  const { id, root } = hub(),
    file = sharingFile(id);
  let p: ChildProcess | undefined;
  const others: http.Server[] = [];
  try {
    p = spawn(process.execPath, [program("main.ts"), root, "--share", THERE, "--port", "0"], {
      env: process.env,
      stdio: ["ignore", "inherit", "inherit"],
    });
    for (let i = 0; i < 300 && !fs.existsSync(file); i++) await wait(50);
    const mark = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.deepEqual([mark.pid, mark.root], [p.pid, root]);
    const closed = once(p, "close");
    p.kill("SIGKILL");
    await closed;
    assert.ok(fs.existsSync(file)); // it said nothing any more
    fs.writeFileSync(path.join(root, "a.md"), "changed\n");
    const alone = await open(root, { idle: 50 });
    try {
      const count = (await alone.versions("a.md")).length;
      assert.match((await alone.versions("a.md")).at(-1)!, /^Owner: /);
      // its number is another program's by now
      const left = (o: object) => fs.writeFileSync(file, JSON.stringify({ ...mark, pid: process.pid, ...o }));
      left({});
      fs.writeFileSync(path.join(root, "a.md"), "changed again\n");
      for (let i = 0; i < 100 && (await alone.versions("a.md")).length === count; i++) await wait(50);
      assert.equal((await alone.versions("a.md")).length, count + 1);
      assert.ok(!fs.existsSync(file));
      // and its port too
      const other = http.createServer((_, res) => res.writeHead(200).end("<!doctype html>"));
      others.push(other);
      await once(other.listen(0, "127.0.0.1"), "listening");
      left({ port: (other.address() as { port: number }).port });
      fs.writeFileSync(path.join(root, "a.md"), "and again\n");
      await alone.checkpoint();
      assert.equal((await alone.versions("a.md")).length, count + 2);
    } finally {
      await alone.close();
    }
  } finally {
    p?.kill("SIGKILL");
    for (const s of others) s.close();
  }
});
