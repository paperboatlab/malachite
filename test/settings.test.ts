// settings.json, every app's (paperboat-ui#124): GET is the file as it is, PUT a patch of the keys that changed (another
// app's keys stay; plain values only), and a change made anywhere reaches the page on /events at once.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";

test("settings.json: the file as it is, a per-key patch, and every change pushed to the page", { skip: process.platform === "win32" }, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "mlc-settings-")));
  const home = path.join(tmp, "home"), file = path.join(home, "settings.json");
  const env = { PAPERBOAT_HOME: process.env.PAPERBOAT_HOME };
  process.env.PAPERBOAT_HOME = home;
  fs.mkdirSync(home);
  fs.writeFileSync(file, JSON.stringify({ version: 1, theme: "dark", "malachite.noteSize": 1.25 }));
  const { server } = serve(null, 0, new Control(path.join(tmp, "none.sock"), false));
  const events = new AbortController();
  try {
    await new Promise((r) => server.once("listening", r));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const put = (b: object) => fetch(`${base}/api/settings`, { method: "PUT", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify(b) });
    assert.deepEqual(await (await fetch(`${base}/api/settings`)).json(), { version: 1, theme: "dark", "malachite.noteSize": 1.25 });

    // a patch: its keys over the file as it is; another app's key stays; nothing but plain values
    assert.equal((await put({ scale: 1.25, open: "window", nested: { x: 1 } })).status, 200);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { version: 1, theme: "dark", "malachite.noteSize": 1.25, scale: 1.25, open: "window" });

    // another app writes the file (as the servers do: a temp file renamed over it): the page hears the file as it is
    const got: unknown[] = [];
    const r = await fetch(`${base}/events`, { signal: events.signal });
    const reader = r.body!.getReader(), dec = new TextDecoder();
    void (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) return; for (const m of dec.decode(value).matchAll(/^data: (.*)$/gm)) got.push(JSON.parse(m[1])); } } catch { /* aborted */ } })();
    await new Promise((z) => setTimeout(z, 200));
    fs.writeFileSync(`${file}.other.tmp`, JSON.stringify({ version: 1, theme: "light", scale: 1.25 }));
    fs.renameSync(`${file}.other.tmp`, file);
    const deadline = Date.now() + 5000;
    const theirs = { type: "settings", settings: { version: 1, theme: "light", scale: 1.25 } };
    while (!got.some((e) => JSON.stringify(e) === JSON.stringify(theirs)) && Date.now() < deadline) await new Promise((z) => setTimeout(z, 50));
    assert.deepEqual(got.at(-1), theirs);   // (this page's own PUT is heard too, before it)
  } finally {
    events.abort();
    server.close();
    for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
