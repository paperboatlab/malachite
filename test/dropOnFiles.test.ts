// Files and folders dropped from outside onto the Files tree (the kit's `drops`): the server writes each as a new file
// or folder, never over one that is there, nothing of Git's or of the hub's own settings, and nothing in an example;
// in the page a drop from this computer lands in the folder under it, and Undo takes it away.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { launched } from "../server/hub.ts";
import { serve } from "../server/main.ts";
import { makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

async function rig(o: { example?: boolean } = {}) {
  const tmp = tempDir("mlc-drop-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_drop", name: "Furuta Lab" });
  const home = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  if (o.example) launched(hub, { PAPERBOAT_EXAMPLE: "malachite/furuta" });
  const { server } = serve(hub, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const post = async (url: string, body: string | object) => {
    const raw = typeof body === "string";
    const r = await fetch(`${base}${url}`, {
      method: "POST",
      headers: { origin: base, ...(raw ? {} : { "content-type": "application/json" }) },
      body: raw ? body : JSON.stringify(body),
    });
    return { status: r.status, ...((await r.json()) as { path?: string; expect?: unknown; id?: string }) };
  };
  const add = (p: string, text = "bytes") => post(`/api/upload?path=${encodeURIComponent(p)}&new=1`, text);
  return {
    hub,
    add,
    post,
    read: (rel: string) => fs.readFileSync(path.join(hub, rel), "utf8"),
    has: (rel: string) => fs.existsSync(path.join(hub, rel)),
    close() {
      server.closeAllConnections();
      server.close();
      process.env.PAPERBOAT_HOME = home;
      launched(null);
      fs.rmSync(tmp, { recursive: true, force: true });
    },
  };
}

test("a dropped file is a new one of any kind, its folders made, never written over one that is there", async () => {
  const r = await rig();
  try {
    const made = await r.add("meshes/motor.stl", "solid");
    assert.deepEqual([made.status, made.path], [200, "meshes/motor.stl"]);
    assert.ok(made.expect, "the stamp Undo is checked by");
    assert.equal(r.read("meshes/motor.stl"), "solid");
    const again = await r.add("meshes/motor.stl", "other");
    assert.deepEqual([again.status, again.id], [409, "malachite.msg.file-exists"]);
    assert.equal(r.read("meshes/motor.stl"), "solid");
    assert.deepEqual(fs.readdirSync(path.join(r.hub, "meshes")), ["motor.stl"], "nothing beside it");
    for (const name of ["meshes/Makefile", "meshes/.DS_Store"]) assert.equal((await r.add(name)).status, 200, name);
  } finally {
    r.close();
  }
});

test("a dropped folder is a new one; nothing of Git's or of the hub's settings is taken, nor anything outside", async () => {
  const r = await rig();
  try {
    const folder = (p: string) => r.post("/api/folder", { path: p, new: true });
    assert.equal((await folder("parts")).status, 200);
    assert.equal((await folder("parts")).status, 409);
    await r.add("notes.txt");
    assert.equal((await folder("notes.txt")).status, 409, "a file has the name");
    assert.equal((await r.post("/api/folder", { path: "parts" })).status, 200, "New folder is as it was");
    for (const p of [
      "parts/.git/hooks/pre-commit",
      "parts/.GIT/config",
      "parts/.git",
      ".paperboat/reader.toml",
      "x/.Paperboat/y",
      "a\nb",
    ]) {
      assert.ok((await r.add(p)).status >= 400, p);
      assert.ok((await folder(p)).status >= 400, p);
    }
    for (const p of ["../out.txt", "parts/../../out.txt"]) assert.ok((await r.add(p)).status >= 400, p);
    fs.mkdirSync(path.join(r.hub, ".git/hooks"), { recursive: true });
    fs.symlinkSync(path.join(r.hub, ".git"), path.join(r.hub, "aside"));
    assert.ok((await r.add("aside/hooks/pre-commit")).status >= 400, "a link into .git");
    assert.ok(!r.has(".git/hooks/pre-commit"));
    assert.ok(!r.has("parts/.git") && !r.has("parts/.GIT") && !r.has("x") && !r.has("../out.txt"));
  } finally {
    r.close();
  }
});

test("an example takes no dropped file", async () => {
  const r = await rig({ example: true });
  try {
    assert.equal((await r.add("a.stl")).status, 403);
    assert.equal((await r.post("/api/folder", { path: "parts", new: true })).status, 403);
    assert.ok(!r.has("a.stl") && !r.has("parts"));
  } finally {
    r.close();
  }
});

test("files and a folder dropped on the tree from this computer are copied in, and Undo takes them away", {
  skip,
}, async () => {
  const tmp = tempDir("mlc-dropped-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_dropped", name: "Furuta Lab" }),
    at = (rel: string) => path.join(hub, rel),
    outside = path.join(tmp, "outside");
  fs.mkdirSync(at("meshes"));
  fs.writeFileSync(at("meshes/motor.stl"), "the one there");
  fs.mkdirSync(path.join(outside, "parts/drawings"), { recursive: true });
  fs.writeFileSync(path.join(outside, "motor.stl"), "the one dropped");
  fs.writeFileSync(path.join(outside, "swing up.md"), "# Swing up\n");
  for (let i = 0; i < 100; i++) fs.writeFileSync(path.join(outside, "parts", `part-${i}.stl`), `${i}`);
  fs.writeFileSync(path.join(outside, "parts/drawings/base.png"), "png");
  const app = await startApp(hub, { tmp });
  try {
    const page = await app.browser.newPage({ viewport: { width: 1200, height: 800 } });
    await page.goto(app.url);
    const row = (p: string) => page.locator(`[role=treeitem][data-path="${p}"]`);
    await row("meshes").waitFor();
    const cdp = await page.context().newCDPSession(page);
    const drop = async (names: string[], on: string) => {
      const box = (await row(on).boundingBox())!;
      const where = { x: box.x + 40, y: box.y + box.height / 2 };
      const data = { items: [], files: names.map((n) => path.join(outside, n)), dragOperationsMask: 1 };
      for (const type of ["dragEnter", "dragOver", "drop"] as const)
        await cdp.send("Input.dispatchDragEvent", { type, ...where, data });
    };
    await drop(["motor.stl", "swing up.md"], "meshes");
    await page.getByText("2 files added to meshes").waitFor();
    await waitForFile(at("meshes/motor 2.stl"), "the one dropped");
    assert.equal(fs.readFileSync(at("meshes/motor.stl"), "utf8"), "the one there");
    await row("meshes/motor 2.stl").and(page.locator("[aria-selected=true]")).waitFor();
    await page.getByRole("button", { name: "Undo" }).click();
    await row("meshes/motor 2.stl").waitFor({ state: "detached" });
    assert.ok(!fs.existsSync(at("meshes/motor 2.stl")) && !fs.existsSync(at("meshes/swing up.md")));
    await drop(["parts"], "meshes");
    await page.getByText("parts added to meshes").waitFor();
    await row("meshes/parts").and(page.locator("[aria-selected=true]")).waitFor();
    assert.equal(fs.readdirSync(at("meshes/parts")).length, 101);
    assert.equal(fs.readFileSync(at("meshes/parts/drawings/base.png"), "utf8"), "png");
    // a 409 that isn't the name's (no hub open by now, another one) is said, not tried under one name after another
    for (const [id, name] of [
      ["malachite.msg.no-hub-open", "motor.stl"],
      ["malachite.msg.other-hub", "swing up.md"],
    ]) {
      let asked = 0;
      await page.route(/\/api\/upload\?/, (route) => {
        asked++;
        const body = JSON.stringify({ error: "not this hub", id });
        return route.fulfill({ status: 409, contentType: "application/json", body });
      });
      await drop([name], "meshes");
      await page.getByText(`Couldn't add ${name}`).waitFor();
      assert.equal(asked, 1, id);
      await page.unroute(/\/api\/upload\?/);
    }
  } finally {
    await app.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a dropped file over 2 GiB is refused at once, before any of it is sent", { skip }, async () => {
  const tmp = tempDir("mlc-toobig-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_toobig", name: "Furuta Lab" }),
    big = path.join(tmp, "camera.mp4");
  fs.mkdirSync(path.join(hub, "meshes"), { recursive: true });
  // 2 GiB and a byte, a sparse file: nothing of it is on the disk
  fs.writeFileSync(big, "");
  fs.truncateSync(big, 2 ** 31 + 1);
  const app = await startApp(hub, { tmp });
  try {
    const page = await app.browser.newPage({ viewport: { width: 1200, height: 800 } });
    await page.goto(app.url);
    const row = page.locator('[role=treeitem][data-path="meshes"]');
    await row.waitFor();
    let asked = 0;
    await page.route(/\/api\/upload\?/, (route) => {
      asked++;
      const body = JSON.stringify({ error: "too large: 2 GiB at most", id: "malachite.msg.upload-too-large" });
      return route.fulfill({ status: 413, contentType: "application/json", body });
    });
    const cdp = await page.context().newCDPSession(page);
    const box = (await row.boundingBox())!;
    const where = { x: box.x + 40, y: box.y + box.height / 2 };
    const data = { items: [], files: [big], dragOperationsMask: 1 };
    for (const type of ["dragEnter", "dragOver", "drop"] as const)
      await cdp.send("Input.dispatchDragEvent", { type, ...where, data });
    await page.getByText(/too large: 2 GiB at most/).waitFor();
    assert.equal(asked, 0, "nothing of it was sent");
    assert.ok(!fs.existsSync(path.join(hub, "meshes/camera.mp4")));
  } finally {
    await app.close();
  }
});

test("a file dropped where nothing takes it stays out of the window, on the Start page too", { skip }, async () => {
  const tmp = tempDir("mlc-beside-");
  const app = await startApp(null, { tmp });
  try {
    const page = await app.browser.newPage();
    await page.goto(app.url);
    await page.locator(".start-page").waitFor();
    const taken = await page.evaluate(() => {
      const data = new DataTransfer();
      data.items.add(new File(["x"], "motor.stl"));
      const at = { bubbles: true, cancelable: true, dataTransfer: data };
      return ["dragover", "drop"].map((type) => !document.body.dispatchEvent(new DragEvent(type, at)));
    });
    assert.deepEqual(taken, [true, true]);
  } finally {
    await app.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
