// A hub whose .paperboat is a link is not opened (malachite#545): it says why in plain words, and nothing is written
// in the hub or where the link leads. A folder or file further in that is a link leaves the hub to open, and is refused
// where it would be used. Not on Windows, where a plain link takes a right of its own.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { Hub, launched } from "../server/hub.ts";
import { serve } from "../server/main.ts";
import { parse, withFiles } from "../server/note.ts";
import { makeHub, tempDir } from "./browser.ts";

const skip = process.platform === "win32" ? "no plain links" : false;

test("a hub whose .paperboat is a link is not opened, and nothing is written", { skip }, async () => {
  const tmp = tempDir("mlc-own-"),
    first = makeHub(path.join(tmp, "first"), { id: "h_first", name: "First" }),
    linked = makeHub(path.join(tmp, "linked"), { id: "h_linked", name: "Linked" });
  fs.writeFileSync(path.join(linked, "a.md"), "# A\n");
  fs.renameSync(path.join(linked, ".paperboat"), path.join(tmp, "elsewhere"));
  fs.symlinkSync("../elsewhere", path.join(linked, ".paperboat"));
  const all = () =>
    [linked, path.join(tmp, "elsewhere")].flatMap((dir) =>
      fs
        .readdirSync(dir, { recursive: true })
        .map((f) => `${dir}/${f}`)
        .sort(),
    );
  const before = all(),
    refusal = `${path.join(fs.realpathSync(linked), ".paperboat")} is a link, not a folder: Malachite didn't open the hub and wrote nothing`;
  const home = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  const { server } = serve(first, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  try {
    const r = await fetch(`${base}/api/workspace`, {
      method: "POST",
      headers: { origin: base, "content-type": "application/json" },
      body: JSON.stringify({ path: linked }),
    });
    assert.equal(r.status, 400);
    assert.deepEqual(await r.json(), { error: refusal, id: "malachite.msg.hub-folder-link" });
    // and started on it from a terminal: the same words, no stack
    const started = spawnSync(process.execPath, ["server/main.ts", linked, "--port", "0"], {
      encoding: "utf8",
      timeout: 30_000,
      env: { ...process.env },
    });
    assert.equal(started.status, 1);
    assert.equal(started.stderr.trim(), `malachite: ${refusal}`);
    assert.deepEqual(all(), before, "nothing written");
  } finally {
    server.closeAllConnections();
    server.close();
    process.env.PAPERBOAT_HOME = home;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

/** A hub with the note a.md and a folder beside it for links to lead to; `open` serves it, once the links are made. */
function rig() {
  const tmp = tempDir("mlc-link-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_link", name: "Links" }),
    beside = path.join(tmp, "beside");
  fs.mkdirSync(path.join(hub, "data"));
  fs.mkdirSync(beside);
  fs.writeFileSync(path.join(hub, "a.md"), "---\nid: n_a\n---\n# A\n\n```python\n1\n```\n");
  const home = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  let server: ReturnType<typeof serve>["server"] | undefined;
  const put = (rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(beside, rel)), { recursive: true });
    fs.writeFileSync(path.join(beside, rel), text);
  };
  /** `at` in the hub becomes a link to `rel` of the folder beside it. */
  const link = (at: string, rel: string) =>
    fs.symlinkSync(path.relative(path.dirname(path.join(hub, at)), path.join(beside, rel)), path.join(hub, at));
  const open = async () => {
    server = serve(hub, 0, new Control(path.join(tmp, "none.sock"), false)).server;
    await new Promise((r) => server!.once("listening", r));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    return async (url: string, body?: object) => {
      const r = await fetch(`${base}${url}`, {
        headers: { origin: base, "content-type": "application/json" },
        ...(body && { method: "POST", body: JSON.stringify(body) }),
      });
      return { status: r.status, body: await r.json() };
    };
  };
  const close = () => {
    server?.closeAllConnections();
    server?.close();
    process.env.PAPERBOAT_HOME = home;
    fs.rmSync(tmp, { recursive: true, force: true });
  };
  return { hub, beside, put, link, open, close };
}

for (const views of ["views", ".paperboat/views"])
  test(`a hub whose ${views} folder is a link opens`, { skip }, async () => {
    const r = rig();
    try {
      r.put("views/tasks.toml", 'name = "Tasks"\n');
      r.link(views, "views");
      const get = await r.open();
      assert.deepEqual(
        (await get("/api/index")).body.map((n: { path: string }) => n.path),
        ["a.md"],
      );
      assert.equal((await get("/api/versions?path=a.md")).body.versions.length, 1, "a version was made");
      assert.deepEqual(fs.readdirSync(path.join(r.beside, "views")), ["tasks.toml"]);
    } finally {
      r.close();
    }
  });

test("reader.toml, icons.toml and the log that are links are refused", {
  skip,
}, async () => {
  const r = rig();
  try {
    const files = {
      "reader.toml": 'title = "Beside"\n',
      "icons.toml": '"data" = "📌"\n',
      "log/laptop/2026-12.jsonl": '{"time":"2026-12-01T00:00:00Z","actor":"x","action":"beside"}\n',
    };
    for (const [rel, text] of Object.entries(files)) r.put(rel, text);
    for (const name of ["reader.toml", "icons.toml", "log"]) r.link(`.paperboat/${name}`, name);
    const get = await r.open();
    assert.equal((await get("/api/reader/conf")).body.written.title, "");
    assert.equal((await get("/api/tree")).body.find((e: { path: string }) => e.path === "data").icon, undefined);
    assert.deepEqual((await get("/api/log")).body, []);
    // a change is refused and says why
    for (const [url, body] of [
      ["/api/hub/reader", { key: "title", value: "Mine" }],
      ["/api/icon", { path: "data", icon: "📎" }],
    ] as const) {
      const x = await get(url, body);
      assert.equal(x.status, 403, url);
      assert.match(x.body.error, /\.toml is outside the folder$/);
    }
    for (const [rel, text] of Object.entries(files))
      assert.equal(fs.readFileSync(path.join(r.beside, rel), "utf8"), text, rel);
  } finally {
    r.close();
  }
});

test("saved outputs in a folder that is a link are not listed", { skip }, async (t) => {
  const r = rig();
  try {
    const note = fs.readFileSync(path.join(r.hub, "a.md"), "utf8"),
      { hash } = withFiles(parse(note, "a"), () => null)[0];
    r.put(`out/n_a/${hash}.json`, JSON.stringify({ note: "n_a", hash, lang: "python", state: "done", outputs: [] }));
    r.link(".paperboat/out", "out");
    const get = await r.open();
    const listed = t.mock.method(fs, "readdirSync");
    assert.deepEqual((await get("/api/note?path=a.md")).body.outputs, {});
    const through = listed.mock.calls.map((c) => String(c.arguments[0])).filter((p) => p.includes(".paperboat/out"));
    assert.deepEqual(through, []);
  } finally {
    r.close();
  }
});

test("an example whose .paperboat is a link is not opened", { skip }, () => {
  const r = rig();
  try {
    fs.renameSync(path.join(r.hub, ".paperboat"), path.join(r.beside, "own"));
    r.link(".paperboat", "own");
    launched(r.hub, { PAPERBOAT_EXAMPLE: "malachite/links" });
    assert.throws(() => new Hub(r.hub), /\.paperboat is a link, not a folder/);
  } finally {
    launched(null);
    r.close();
  }
});
