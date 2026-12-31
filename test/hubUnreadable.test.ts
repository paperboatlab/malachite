// A hub whose hub.toml is there and can't be read, or is empty (a cloud or network drive that hasn't loaded it yet;
// paperboat#751), is still a hub: every way in says which file and why, nothing in it is written, nobody is offered to
// make it a hub, and a hub that is open stays open. Once the file can be read, it opens as before.
import "./ownFolders.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { remember } from "../server/knownHubs.ts";
import { serve } from "../server/main.ts";

const TOML = 'id = "h_furuta"\nname = "Furuta Lab"\nschema = 3\n\n[packages]\nrig = "^0.3.0"\n';
const noAccess = { skip: process.platform === "win32" || process.getuid?.() === 0 };
const tomlOf = (lab: string) => path.join(lab, ".paperboat", "hub.toml");
/** How the file is spoiled, and what is said of it. */
const HOW: Record<string, { spoil: (lab: string) => void; why: string; skip?: boolean }> = {
  "is empty": { spoil: (lab) => fs.writeFileSync(tomlOf(lab), ""), why: "can't be read: the file is empty" },
  "has no access": { spoil: (lab) => fs.chmodSync(tomlOf(lab), 0), why: "can't be read: no permission", ...noAccess },
  "is in a folder with no access": {
    spoil: (lab) => fs.chmodSync(path.dirname(tomlOf(lab)), 0),
    why: "can't be read: no permission",
    ...noAccess,
  },
};
const mend = (lab: string) => {
  fs.chmodSync(path.dirname(tomlOf(lab)), 0o755);
  fs.chmodSync(tomlOf(lab), 0o644);
  fs.writeFileSync(tomlOf(lab), TOML);
};

/** Every file below `dir` with its text (null: it can't be read), to see that nothing was written. */
function files(dir: string, out: Record<string, string | null> = {}): Record<string, string | null> {
  try {
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, d.name);
      out[f] = null;
      if (d.isDirectory()) files(f, out);
      else out[f] = fs.readFileSync(f, "utf8");
    }
  } catch {
    /* no access: null, or none of what is in it */
  }
  return out;
}

/** The example hub, on the list, and a server on `at` (null: the Start page) in a home of its own. */
async function start(t: import("node:test").TestContext, open: boolean) {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "mlc-unread-")));
  const lab = path.join(tmp, "furuta"),
    was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  fs.mkdirSync(path.join(lab, ".paperboat"), { recursive: true });
  fs.mkdirSync(path.join(lab, "notes"));
  fs.writeFileSync(tomlOf(lab), TOML);
  fs.writeFileSync(path.join(lab, "notes", "plan.md"), "# Plan\n");
  remember("h_furuta", lab);
  const { server } = serve(open ? lab : null, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  t.after(async () => {
    mend(lab);
    await new Promise((r) => {
      server.close(r);
      server.closeAllConnections();
    });
    if (was === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = was;
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, p: string, body?: object) => {
    const r = await fetch(`${base}${p}`, {
      method,
      headers: { "content-type": "application/json", origin: base },
      body: body && JSON.stringify(body),
    });
    return { status: r.status, json: await r.json() };
  };
  return { tmp, lab, call, enter: (body: object) => call("POST", "/api/workspace", body) };
}

for (const [how, { spoil, why, skip }] of Object.entries(HOW)) {
  test(`a hub whose hub.toml ${how} opens by no way in, and says why`, { skip }, async (t) => {
    const { tmp, lab, call, enter } = await start(t, false);
    spoil(lab);
    const before = files(tmp);
    const ways: Record<string, object> = {
      "its folder": { path: lab },
      "a file in it": { path: path.join(lab, "notes", "plan.md") },
      "its id": { id: "h_furuta" },
      "Make it a hub": { path: lab, make: true },
    };
    for (const [way, body] of Object.entries(ways)) {
      const r = await enter(body);
      assert.equal(r.status, 500, way);
      assert.equal(r.json.error, `${tomlOf(lab)} ${why}`, way);
      assert.equal(r.json.notHub, undefined, `${way}: nobody is asked to make it a hub`);
    }
    assert.equal((await call("GET", "/api/workspace")).json.workspace, null);
    assert.throws(() => new Hub(lab), { message: `${tomlOf(lab)} ${why}` }, "nor by a command");
    const [listed] = (await call("GET", "/api/hubs")).json;
    assert.deepEqual([listed.missing, listed.notHub, listed.problem], [true, undefined, `.paperboat/hub.toml ${why}`]);
    assert.deepEqual(files(tmp), before, "nothing is written, in the hub or beside it");

    mend(lab);
    assert.equal((await enter({ id: "h_furuta" })).json.workspace.hub, "h_furuta", "readable again: the same hub");
    assert.equal(fs.readFileSync(tomlOf(lab), "utf8"), TOML);
  });

  test(`a hub that is open stays open while its hub.toml ${how}`, { skip }, async (t) => {
    const { lab, call, enter } = await start(t, true);
    spoil(lab);
    for (const body of [{ path: lab }, { path: path.join(lab, "notes", "plan.md") }, { id: "h_furuta" }]) {
      const r = await enter(body);
      assert.equal(r.status, 200, r.json.error);
      assert.deepEqual([r.json.workspace.hub, r.json.workspace.name], ["h_furuta", "Furuta Lab"]);
    }
    const saved = await call("PUT", "/api/note?path=notes%2Fplan.md", { text: "# Plan\n\nMore\n" });
    assert.equal(saved.status, 200, "a note is saved as before");
    // what goes into hub.toml waits: its packages can't be told, and its id would be lost
    const set = await call("POST", "/api/hub/config", { key: "keep", value: "90d" });
    assert.equal(set.json.error, `${tomlOf(lab)} ${why}`);
    assert.notEqual((await call("GET", "/api/hub")).json.keep, "90d", "the setting is as it was");
    const off = await call("POST", "/api/hub/packages/takeoff", { package: "rig" });
    assert.equal(off.json.error, `${tomlOf(lab)} ${why}`);

    if (how === "is empty") assert.equal(fs.readFileSync(tomlOf(lab), "utf8"), "");
    mend(lab);
    assert.equal((await call("POST", "/api/hub/config", { key: "keep", value: "90d" })).status, 200);
    const now = fs.readFileSync(tomlOf(lab), "utf8");
    assert.match(now, /^id = "h_furuta"$/m);
    assert.match(now, /^keep = "90d"$/m);
    assert.match(now, /^\[packages\]\nrig = "\^0\.3\.0"$/m);
  });
}
