// A note that can't be read (no read permission) is known by its name, as Files lists it; a folder that can't is left out
// as one that is gone. The server goes on: when it is so as the hub opens, and when it changes while the hub is open. Not
// on Windows, which has no such mode, nor as root, who reads every file.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { Control } from "../server/control.ts";
import { History } from "../server/history.ts";
import { Hub } from "../server/hub.ts";
import { serve } from "../server/main.ts";
import type { Item } from "../shared/types.ts";
import { makeHub, skip as here, startApp, tempDir } from "./browser.ts";

const skip = process.platform === "win32" ? "no modes" : process.getuid?.() === 0 ? "root reads every file" : false;

test("a note that can't be read doesn't stop the hub from opening, nor the server when it changes", {
  skip,
}, async () => {
  const tmp = tempDir("mlc-ur-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_unreadable", name: "Unreadable" }),
    at = (rel: string) => path.join(hub, rel);
  fs.writeFileSync(at("open.md"), "# Open\n\n[[closed]]\n");
  fs.writeFileSync(at("closed.md"), "# Closed\n\n#secret [[open]]\n");
  fs.chmodSync(at("closed.md"), 0o000);
  const home = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  const { server } = serve(hub, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const get = async (url: string) => (await fetch(`${base}${url}`, { headers: { origin: base } })).json();
  /** The index's notes with their titles, once the watcher has told of what changed. */
  const listed = async (want: Record<string, string>) => {
    const notes = async () =>
      Object.fromEntries(((await get("/api/index")) as Item[]).map((i) => [i.path, i.title] as const));
    for (let i = 0; i < 100 && !isDeepStrictEqual(await notes(), want); i++)
      await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(await notes(), want);
  };
  try {
    // there by its name, and nothing that is in it; a link finds it, and opening it says why it stays closed
    await listed({ "closed.md": "closed", "open.md": "Open" });
    const closed = ((await get("/api/index")) as Item[]).find((i) => i.path === "closed.md")!;
    assert.deepEqual([closed.tags, closed.links, closed.cells], [[], [], 0]);
    assert.deepEqual((await get("/api/links?path=open.md")).links, [{ link: "closed", path: "closed.md" }]);
    assert.match((await get("/api/note?path=closed.md")).error, /closed\.md couldn't be read: permission is denied/);
    // it changes, still unreadable
    fs.chmodSync(at("closed.md"), 0o200);
    fs.appendFileSync(at("closed.md"), "More.\n");
    fs.chmodSync(at("closed.md"), 0o000);
    fs.writeFileSync(at("new.md"), "# New\n");
    await listed({ "closed.md": "closed", "new.md": "New", "open.md": "Open" });
    // readable again, its title is known; taken again, its name is left
    fs.chmodSync(at("closed.md"), 0o644);
    await listed({ "closed.md": "Closed", "new.md": "New", "open.md": "Open" });
    fs.appendFileSync(at("open.md"), "Last words.\n");
    fs.chmodSync(at("open.md"), 0o000);
    await listed({ "closed.md": "Closed", "new.md": "New", "open.md": "open" });
    // and versions are still made: of everything that can be read
    fs.writeFileSync(at("last.md"), "# Last\n");
    await fetch(`${base}/api/versions/checkpoint`, {
      method: "POST",
      headers: { origin: base, "content-type": "application/json" },
      body: "{}",
    });
    const { versions } = (await get("/api/versions?path=last.md")) as { versions: unknown[] };
    assert.equal(versions.length, 1);
  } finally {
    server.closeAllConnections();
    server.close();
    process.env.PAPERBOAT_HOME = home;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a folder that can't be read doesn't stop the hub from opening, nor the server when it becomes one", {
  skip,
}, async () => {
  const tmp = tempDir("mlc-urd-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_unreadable_dir", name: "Unreadable" }),
    at = (rel: string) => path.join(hub, rel);
  fs.writeFileSync(at("open.md"), "# Open\n");
  fs.mkdirSync(at("locked"));
  fs.writeFileSync(at("locked/inside.md"), "# Inside\n");
  fs.chmodSync(at("locked"), 0o000);
  const home = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  const { server } = serve(hub, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const get = async (url: string) => {
    const r = await fetch(`${base}${url}`, { headers: { origin: base } });
    assert.equal(r.status, 200, `${url}: ${r.status}`);
    return r.json();
  };
  const listed = async (want: string[]) => {
    const notes = async () => ((await get("/api/index")) as { path: string }[]).map((i) => i.path).sort();
    for (let i = 0; i < 100 && String(await notes()) !== String(want); i++) await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(await notes(), want);
  };
  const shown = async () => ((await get("/api/tree")) as { name: string }[]).map((e) => e.name);
  try {
    await listed(["open.md"]);
    assert.ok(!(await shown()).includes("locked"), "the folder is left out of Files");
    fs.writeFileSync(at("new.md"), "# New\n");
    await fetch(`${base}/api/versions/checkpoint`, {
      method: "POST",
      headers: { origin: base, "content-type": "application/json" },
      body: "{}",
    });
    const { versions } = (await get("/api/versions?path=new.md")) as { versions: unknown[] };
    assert.equal(versions.length, 1, "versions are made of everything that can be read");
    // readable again, it is back; closed while the hub is open, it leaves
    fs.chmodSync(at("locked"), 0o755);
    await listed(["locked/inside.md", "new.md", "open.md"]);
    fs.chmodSync(at("locked"), 0o000);
    await listed(["new.md", "open.md"]);
    assert.ok(!(await shown()).includes("locked"));
  } finally {
    fs.chmodSync(at("locked"), 0o755);
    server.closeAllConnections();
    server.close();
    process.env.PAPERBOAT_HOME = home;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("another machine's past joins with a note that can't be read, and the file stays", { skip }, () => {
  const tmp = tempDir("mlc-ur2-"),
    a = makeHub(path.join(tmp, "a"), { id: "h_unreadable2", name: "Unreadable" }),
    b = path.join(tmp, "b"),
    was = [process.env.PAPERBOAT_HOME, process.env.MALACHITE_MACHINE] as const;
  const on = (machine: string, fn: () => void) => {
    process.env.PAPERBOAT_HOME = path.join(tmp, `home-${machine}`);
    process.env.MALACHITE_MACHINE = machine;
    fn();
  };
  try {
    fs.cpSync(a, b, { recursive: true }); // synced before either machine had a version
    for (const [machine, dir] of [
      ["desk", a],
      ["laptop", b],
    ])
      on(machine, () => {
        const h = new History(new Hub(dir));
        fs.writeFileSync(path.join(dir, `${machine}.md`), `from the ${machine}\n`);
        h.save();
        h.pack();
      });
    fs.cpSync(path.join(b, ".paperboat", "history"), path.join(a, ".paperboat", "history"), { recursive: true });
    fs.writeFileSync(path.join(a, "closed.md"), "# Closed\n");
    fs.chmodSync(path.join(a, "closed.md"), 0o000);
    on("desk", () => {
      const h = new History(new Hub(a));
      assert.deepEqual(h.merge(), ["laptop"]);
      assert.ok(h.versions(".").some((v) => v.what === "History from laptop"));
    });
    assert.equal(fs.statSync(path.join(a, "closed.md")).size, 9);
  } finally {
    [process.env.PAPERBOAT_HOME, process.env.MALACHITE_MACHINE] = was as [string, string];
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("in the page: a note that can't be read is found by its name, and opening it says why and shows no other note", {
  skip: skip || here,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mlc-ur-page-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_urpage", name: "Furuta Lab" }),
    closed = path.join(hub, "Pump log.md");
  fs.writeFileSync(path.join(hub, "Start.md"), "# Start\n\nSee [[Pump log]] and [[Nowhere]].\n");
  fs.writeFileSync(closed, "# Pump log\n");
  fs.chmodSync(closed, 0o000);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage(),
      doc = page.locator(".pm-doc");
    await page.goto(`${url}?open=Start.md`);
    await doc.getByRole("heading", { name: "Start" }).waitFor();
    assert.equal(await doc.locator(".miss", { hasText: "Nowhere" }).count(), 1);
    assert.equal(await doc.locator(".miss").count(), 1, "the closed note is there: only the other link is missing");
    await page.locator('.file-row[data-path="Pump log.md"]').click();
    await page.locator(".toast", { hasText: "Pump log.md couldn't be read: permission is denied" }).waitFor();
    await doc.waitFor({ state: "detached" });
    // the one before shows again as it was
    await page.locator('.file-row[data-path="Start.md"]').click();
    await doc.getByRole("heading", { name: "Start" }).waitFor();
  } finally {
    fs.chmodSync(closed, 0o644);
    await close();
  }
});
