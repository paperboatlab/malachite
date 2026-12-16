// A write that fails half way, as on a full disk (malachite#531): the file is as it was, a note isn't sealed, no cut or
// temporary file stays, and the refusal says why in plain words.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { makeHub, tempDir } from "./browser.ts";

/** Every write to a file whose path has `name` puts half of it down and fails; returns what puts the disk back. */
function fullDisk(name: string) {
  const real = fs.writeFileSync;
  fs.writeFileSync = ((file: fs.PathOrFileDescriptor, data: string, o?: fs.WriteFileOptions) => {
    if (!String(file).includes(name)) return real(file, data, o);
    real(file, data.slice(0, data.length / 2), o);
    throw Object.assign(new Error("ENOSPC: no space left on device, write"), { code: "ENOSPC" });
  }) as typeof fs.writeFileSync;
  return () => {
    fs.writeFileSync = real;
  };
}

test("a full disk: Seal, a save and a new file leave what was there, and say why", async () => {
  const tmp = tempDir("mlc-full-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_full", name: "Full hub" }),
    note = `---\nid: n_1\nstatus: open\n---\n# Long\n\n${"A line that must not be lost.\n".repeat(150)}`;
  fs.writeFileSync(path.join(hub, "long.md"), note);
  const home = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  const { server } = serve(hub, 0, new Control(path.join(tmp, "none.sock"), false));
  try {
    await new Promise((r) => server.once("listening", r));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const send = async (method: string, url: string, body: object) => {
      const r = await fetch(`${base}${url}`, {
        method,
        headers: { "content-type": "application/json", origin: base },
        body: JSON.stringify(body),
      });
      return { ok: r.ok, ...((await r.json()) as { error?: string; path?: string }) };
    };
    const files = () => fs.readdirSync(hub).filter((f) => f !== ".malachite" && !f.startsWith(".git"));
    const whole = (what: string, r: { ok: boolean; error?: string }) => {
      assert.equal(r.ok, false, what);
      assert.equal(r.error, "there is no space left on the disk", what);
      assert.equal(fs.readFileSync(path.join(hub, "long.md"), "utf8"), note, what);
      assert.deepEqual(files(), ["long.md"], what);
    };
    for (const [what, name, method, url, body] of [
      ["Seal", "long.md", "POST", "/api/seal", { path: "long.md" }],
      ["a save", "long.md", "PUT", "/api/note?path=long.md", { text: "# Other\n" }],
      ["a new note", "fresh", "POST", "/api/note", { dir: "", title: "Fresh" }],
      ["a new file", "linked", "POST", "/api/create", { path: "linked.md" }],
    ] as const) {
      const room = fullDisk(name);
      try {
        whole(what, await send(method, url, body));
      } finally {
        room();
      }
    }
    // with room again, Seal seals the whole note
    assert.ok((await send("POST", "/api/seal", { path: "long.md" })).ok);
    const sealed = fs.readFileSync(path.join(hub, "long.md"), "utf8");
    assert.match(sealed, /^status: sealed$/m);
    assert.ok(sealed.endsWith(note.slice(note.indexOf("# Long"))));
  } finally {
    server.closeAllConnections();
    server.close();
    process.env.PAPERBOAT_HOME = home;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
