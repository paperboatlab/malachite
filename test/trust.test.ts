// Hubs you trust: a hub made on this computer, or one you marked trusted, is
// yours: its own packages install silently when it opens. Trust is kept in your settings ($PAPERBOAT_HOME/
// trusted-hubs.json), never in the hub, keyed on the hub's canonical folder together with its id: a hub.toml can claim
// any id, and a copy of a trusted hub elsewhere is not trusted.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { infos, remember } from "../server/knownHubs.ts";
import { trust } from "../server/trust.ts";
import { listHub, makeHub, tempDir } from "./browser.ts";

const home = tempDir("pbtrust-");
const was = { ...process.env };
before(() => {
  Object.assign(process.env, { PAPERBOAT_HOME: home, HOME: home });
});
after(() => {
  process.env = was;
  fs.rmSync(home, { recursive: true, force: true });
});
/** The command as `bin/malachite hub …` runs it. */
const hub = (...a: string[]) => {
  const r = spawnSync(path.join(import.meta.dirname, "..", "bin", "malachite"), ["hub", ...a], { encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
const trusted = () => infos().map((h) => [h.name, h.trusted]);

test("a hub isn't trusted until you trust it; untrust takes it back", () => {
  const theirs = makeHub(path.join(home, "shared", "theirs"), { id: "their-hub-id", name: "theirs" });
  listHub(home, "their-hub-id", theirs);
  assert.deepEqual(trusted(), [["theirs", false]]);
  const t = hub("trust", "theirs");
  assert.equal(t.code, 0, t.err);
  assert.equal(
    t.out.trim(),
    "trusted theirs: its own packages install when it opens, without asking, and its web pages can read the hub's files",
  );
  assert.deepEqual(trusted(), [["theirs", true]]);
  const kept = JSON.parse(fs.readFileSync(path.join(home, "trusted-hubs.json"), "utf8"));
  assert.deepEqual(
    kept.hubs.map((h: { id: string; path: string }) => [h.id, h.path]),
    [["their-hub-id", theirs]],
  );
  assert.equal(
    hub("untrust", "theirs").out.trim(),
    "theirs isn't trusted now: its own packages ask before they install, and its web pages can't read the hub's files",
  );
  assert.deepEqual(trusted(), [["theirs", false]]);
  assert.equal(hub("trust").code, 2, "which hub?");
});

test("trust is the folder and the id together: a copy elsewhere, or another hub claiming the id, isn't trusted", () => {
  const rig = makeHub(path.join(home, "rig"), { id: "h_rig", name: "rig" });
  remember("h_rig", rig);
  trust("h_rig", rig);
  const of = () => trusted().filter(([n]) => n === "rig");
  assert.deepEqual(of(), [["rig", true]]);
  // the same id, claimed by a hub in another folder (a copy, or a hub.toml written to claim it)
  const copy = path.join(home, "copy-of-rig");
  fs.cpSync(rig, copy, { recursive: true });
  remember("h_rig", copy); // the list follows the id: the copy takes the original's place in it
  assert.deepEqual(of(), [["rig", false]]);
  // a folder reached through a link is the folder itself
  const link = path.join(home, "rig-link");
  fs.symlinkSync(rig, link);
  remember("h_rig", link);
  assert.deepEqual(of(), [["rig", true]]);
});

test("every other hub command is Paperboat's", () => {
  for (const verb of ["list", "show", "new", "add", "rename", "config", "move", "history", "restore", "remove"]) {
    const r = hub(verb, "theirs", path.join(home, "to"));
    assert.equal(r.code, 2, verb);
    assert.match(r.err, new RegExp(`paperboat hub: .*${verb}`), verb);
  }
  assert.ok(!fs.existsSync(path.join(home, "to")));
});
