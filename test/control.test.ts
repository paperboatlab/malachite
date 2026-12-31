// The control client: where the socket lives, and a missing paperboatd that must not end the server.
import "./ownFolders.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { Control, runtimeDir } from "../server/control.ts";

test("an empty PAPERBOAT_RUNTIME_DIR counts as unset", () => {
  assert.equal(runtimeDir({ PAPERBOAT_RUNTIME_DIR: "", XDG_RUNTIME_DIR: "/run/user/7" }), "/run/user/7/paperboat");
  assert.equal(runtimeDir({ PAPERBOAT_RUNTIME_DIR: "/x", XDG_RUNTIME_DIR: "/run/user/7" }), "/x");
});

test("a $PAPERBOATD that isn't there fails at once and says so, and the process lives on", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malachite-control-"));
  const was = process.env.PAPERBOATD,
    missing = path.join(dir, "missing-paperboatd");
  process.env.PAPERBOATD = missing;
  try {
    const t0 = Date.now();
    await assert.rejects(new Control(path.join(dir, "control.sock")).call("status"), (e: Error) => {
      assert.match(
        e.message,
        /^paperboatd couldn't start \(.*missing-paperboatd: spawn .*ENOENT\): install Paperboat \(the paperboat-cli package\), or set PAPERBOATD/,
      );
      return true;
    });
    assert.ok(Date.now() - t0 < 2000, "not the 20 s wait");
  } finally {
    if (was === undefined) delete process.env.PAPERBOATD;
    else process.env.PAPERBOATD = was;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("follow hears a paperboatd that starts later or again, says that the list may have changed, and starts none", {
  skip: process.platform === "win32" && "a Unix socket",
}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malachite-follow-")),
    sock = path.join(dir, "control.sock"),
    started = path.join(dir, "started"),
    daemon = path.join(dir, "paperboatd"),
    was = process.env.PAPERBOATD;
  fs.writeFileSync(daemon, `#!/bin/sh\ntouch '${started}'\n`, { mode: 0o755 });
  process.env.PAPERBOATD = daemon;
  const control = new Control(sock),
    heard: unknown[] = [];
  control.onEvent = (e) => heard.push(e.event);
  const conns = new Set<net.Socket>();
  const server = net.createServer((c) => {
    conns.add(c.on("error", () => {}));
    c.on("data", (d) => {
      const { id, op } = JSON.parse(String(d));
      c.write(`${JSON.stringify({ id, ok: true, result: {} })}\n`);
      if (op === "subscribe") c.write(`${JSON.stringify({ event: "packages.changed" })}\n`);
    });
  });
  try {
    await control.follow(20); // none runs: no error
    assert.equal(control.connected, false);
    await new Promise<void>((up) => server.listen(sock, up));
    const until = async (n: number) => {
      for (let i = 0; i < 100 && heard.length < n; i++) await new Promise((r) => setTimeout(r, 20));
      return heard.toSorted();
    };
    assert.deepEqual(await until(2), ["list.changed", "packages.changed"]);
    await control.follow(20);
    assert.equal(conns.size, 1, "one connection");
    for (const c of conns) c.destroy(); // paperboatd went, and another runs
    assert.deepEqual(await until(4), ["list.changed", "list.changed", "packages.changed", "packages.changed"]);
    assert.equal(conns.size, 2);
    assert.equal(fs.existsSync(started), false, "follow starts no paperboatd");
  } finally {
    control.close();
    for (const c of conns) c.destroy();
    server.close();
    if (was === undefined) delete process.env.PAPERBOATD;
    else process.env.PAPERBOATD = was;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("closed while it is still opening, the link is not kept: what was asked is refused, and nothing is written", {
  skip: process.platform === "win32" && "a Unix socket",
}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malachite-closed-")),
    sock = path.join(dir, "control.sock");
  let got = "";
  const server = net.createServer((c) => {
    c.on("error", () => {}).on("data", (d) => {
      got += d;
      c.write(`${JSON.stringify({ id: JSON.parse(String(d)).id, ok: true, result: {} })}\n`);
    });
  });
  await new Promise<void>((up) => server.listen(sock, up));
  try {
    const control = new Control(sock, false),
      asked = control.call("ps");
    control.close();
    await assert.rejects(asked, /paperboatd/);
    assert.deepEqual([got, control.connected], ["", false]);
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
