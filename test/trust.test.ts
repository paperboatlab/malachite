// Hubs you trust: Paperboat keeps the list ($PAPERBOAT_HOME/trusted-hubs.json, by a hub's real folder together with its
// id) and its `hub trust` is tested there. Here: what Malachite reads in it, and what it writes beside it, the versions
// of a hub's own packages you were asked about.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { infos, remember } from "../server/knownHubs.ts";
import { askedBefore, markAsked } from "../server/trust.ts";
import { makeHub, tempDir } from "./browser.ts";
import { trust, trustedHubs } from "./standIn.ts";

const home = tempDir("pbtrust-"),
  file = path.join(home, "trusted-hubs.json");
const was = { ...process.env };
before(() => {
  Object.assign(process.env, { PAPERBOAT_HOME: home, HOME: home });
});
after(() => {
  process.env = was;
  fs.rmSync(home, { recursive: true, force: true });
});
const trusted = () => infos().map((h) => [h.name, h.trusted]);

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

test("what you were asked is kept beside the hubs you trust, which stay as Paperboat wrote them", () => {
  const rig = path.join(home, "rig");
  const kept = {
    version: 1,
    hubs: [{ id: "h_rig", path: rig, at: 7, by: "ada" }, { id: "h_odd" }],
    asked: [],
    more: 2,
  };
  fs.writeFileSync(file, JSON.stringify(kept));
  markAsked("h_rig", rig, [{ name: "mytools", version: "0.1.0" }]);
  assert.ok(askedBefore("h_rig", rig, "mytools", "0.1.0"));
  assert.ok(!askedBefore("h_rig", rig, "mytools", "0.2.0"), "a new version asks");
  assert.ok(!askedBefore("h_other", rig, "mytools", "0.1.0"));
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), {
    ...kept,
    asked: [{ id: "h_rig", path: rig, name: "mytools", version: "0.1.0" }],
  });
  assert.equal(trustedHubs().length, 2);

  // a list that can't be read is no empty one: it is left as it is
  for (const text of ['{"version": 1, "hubs": [', "[]", ""]) {
    fs.writeFileSync(file, text);
    markAsked("h_rig", rig, [{ name: "mytools", version: "0.2.0" }]);
    assert.equal(fs.readFileSync(file, "utf8"), text);
    assert.ok(!askedBefore("h_rig", rig, "mytools", "0.2.0"), "the question comes again");
  }
  fs.rmSync(file);
  markAsked("h_rig", rig, [{ name: "mytools", version: "0.2.0" }]);
  assert.ok(askedBefore("h_rig", rig, "mytools", "0.2.0"));
  assert.deepEqual(trustedHubs(), []);
});

test("every hub command but hub site is Paperboat's", () => {
  const bin = path.join(import.meta.dirname, "..", "bin", "malachite");
  const verbs = ["list", "show", "new", "add", "rename", "config", "move", "history", "restore", "remove"];
  for (const verb of [...verbs, "trust", "untrust"]) {
    const r = spawnSync(bin, ["hub", verb, "rig", path.join(home, "to")], { encoding: "utf8" });
    assert.equal(r.status, 2, verb);
    assert.match(r.stderr, new RegExp(`paperboat hub: .*${verb}`), verb);
  }
  assert.ok(!fs.existsSync(path.join(home, "to")));
});
