// A station package (.pst) a note embeds (malachite#103): the zip read, its descriptor's TOML, what /api/station says.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { flowStation, parseToml, stationInfo, unzip } from "../server/station.ts";
import { zip } from "./fakes.ts";

/** A table as plain objects: the reader's have no prototype (so strict deepEqual tells them apart). */
const plain = (v: unknown) => JSON.parse(JSON.stringify(v));

// the page server remembers the hub it opens: in a store of the test's own, never the user's
const own = fs.mkdtempSync(path.join(os.tmpdir(), "mlc-pst-home-"));
Object.assign(process.env, { PAPERBOAT_HOME: path.join(own, "pb"), XDG_CONFIG_HOME: path.join(own, "config"), PAPERBOAT_BIN: path.join(own, "no-paperboat") });

const DESCRIPTOR = `# the bar, its station and its starter flow
domain = "barista"
import = ["base", "step"]   # toolkits

[connectors.RealInput]
kind = "input"
size = 8

[station]
view = "scene"
objects = [{ id = "bar", type = "barista" }]

[graph]
nodes = [
  { id = "start-1", type = "start", pos = [0, 180] },
  { id = "pour-1", type = "dispense", params = { stage = 1, label = "Gin \\"dry\\"", t = 1.5e-1, on = true }, pos = [-380, 180] },
]
edges = [
  { from = ["start-1", "next"], to = ["pour-1", "in"] },
]
groups = [
  { id = "pour", kind = "visual", label = "Pour Base", nodes = ["pour-1"] },
]

[[board.tabs]]
name = 'Main'
[[board.tabs]]
name = "Second"
`;

test("a descriptor's TOML: tables, inline tables over lines, comments, numbers, strings, arrays of tables", () => {
  const t = plain(parseToml(DESCRIPTOR)) as Record<string, any>;
  assert.deepEqual(t.import, ["base", "step"]);
  assert.deepEqual(t.connectors, { RealInput: { kind: "input", size: 8 } });
  assert.deepEqual(t.station.objects, [{ id: "bar", type: "barista" }]);
  assert.deepEqual(t.graph.nodes[1], { id: "pour-1", type: "dispense", params: { stage: 1, label: 'Gin "dry"', t: 0.15, on: true }, pos: [-380, 180] });
  assert.deepEqual(t.graph.edges, [{ from: ["start-1", "next"], to: ["pour-1", "in"] }]);
  assert.deepEqual(t.board.tabs, [{ name: "Main" }, { name: "Second" }]);
  assert.throws(() => parseToml("a = [1, 2"), /descriptor\.toml, line 1/);
  assert.throws(() => parseToml('a = "x\nb = 1'), /doesn't end/);
});

test("a package is anyone's file: a key that would reach every object's prototype is refused, nothing polluted", () => {
  for (const text of ['[__proto__]\npolluted = "yes"\n', 'constructor.prototype.p2 = 1\n', 'a = { __proto__ = { p3 = 1 } }\n', '[[x.prototype]]\np4 = 1\n', '"__proto__" = { p5 = 1 }\n']) {
    assert.throws(() => parseToml(text), /a key named (__proto__|constructor|prototype)/, text);
  }
  const o = {} as Record<string, unknown>;
  assert.deepEqual([o.polluted, o.p2, o.p3, o.p4, o.p5], [undefined, undefined, undefined, undefined, undefined]);
  // an inherited name is only data: the shared built-ins stay as they were
  const builtins = [Object.prototype.hasOwnProperty, Object.prototype.toString, Object.prototype.valueOf, Object.prototype.isPrototypeOf, Function.prototype.call, Function.prototype.apply];
  const read: unknown[] = ['hasOwnProperty.call = "x"\n', '[toString]\nx = 1\n', "a = { valueOf.apply = 1 }\n", "[[isPrototypeOf.x]]\ny = 2\n"].map((text) => plain(parseToml(text)));
  assert.deepEqual(read, [{ hasOwnProperty: { call: "x" } }, { toString: { x: 1 } }, { a: { valueOf: { apply: 1 } } }, { isPrototypeOf: { x: [{ y: 2 }] } }] as unknown[]);
  assert.deepEqual([Object.prototype.hasOwnProperty, Object.prototype.toString, Object.prototype.valueOf, Object.prototype.isPrototypeOf, Function.prototype.call, Function.prototype.apply], builtins);
  assert.equal(typeof ({} as Record<string, unknown>).hasOwnProperty, "function");
  assert.equal(Object.prototype.hasOwnProperty.call({ a: 1 }, "a"), true);
});

test("a .pst read: its package, objects, toolkits and starter flow; what isn't one says why", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mlc-pst-")), f = path.join(dir, "bar.pst");
  fs.writeFileSync(f, zip({ "PACKAGE.json": JSON.stringify({ format: 0, name: "barista", version: "0.2.0", language: "python" }), "descriptor.toml": DESCRIPTOR, "domain/big.py": "x".repeat(5000) }));
  const s = stationInfo(f);
  assert.deepEqual([s.name, s.version, s.language, s.objects, s.toolkits], ["barista", "0.2.0", "python", [{ id: "bar", type: "barista" }], ["base", "step"]]);
  assert.equal((s.graph as { nodes: unknown[] }).nodes.length, 2);
  assert.deepEqual(Object.keys(unzip(fs.readFileSync(f), ["descriptor.toml", "nope"])), ["descriptor.toml"]);
  fs.writeFileSync(f, "not a zip");
  assert.throws(() => stationInfo(f), /isn't a station package \(not a zip\)/);
  fs.writeFileSync(f, zip({ "station.toml": "" }));
  assert.throws(() => stationInfo(f), /no PACKAGE\.json/);
  fs.writeFileSync(f, zip({ "PACKAGE.json": JSON.stringify({ name: "x" }), "descriptor.toml": '[__proto__]\npolluted = "yes"\n' }));
  assert.throws(() => stationInfo(f), /a key named __proto__/);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  fs.writeFileSync(f, ""); fs.truncateSync(f, 65 << 20);   // sparse: a package too big to read whole
  assert.throws(() => stationInfo(f), /it is 68 MB; Malachite reads station packages up to 64 MB/);
  fs.writeFileSync(f, zip({ "PACKAGE.json": JSON.stringify({ name: "x" }) }));
  assert.deepEqual(stationInfo(f), { name: "x", version: undefined, language: undefined, objects: [], toolkits: [] });   // no descriptor: no starter flow
  assert.equal(flowStation(JSON.stringify({ paperboat: 1, station: { name: "barista" } })), "barista");
  assert.equal(flowStation(JSON.stringify({ paperboat: 0, station: "old" })), "old");
  assert.equal(flowStation("nope"), null);
});

test("GET /api/station: what the package holds and the hub's flows on it; 404 and 422 with a reason", async () => {
  const hub = fs.mkdtempSync(path.join(os.tmpdir(), "mlc-pst-hub-"));
  fs.mkdirSync(path.join(hub, ".malachite")); fs.writeFileSync(path.join(hub, ".malachite/hub.toml"), 'id = "h_psttest"\nname = "pst"\nschema = 3\n');
  fs.mkdirSync(path.join(hub, "flows")); fs.mkdirSync(path.join(hub, "stations"));
  fs.writeFileSync(path.join(hub, "stations/bar.pst"), zip({ "PACKAGE.json": JSON.stringify({ name: "barista", version: "0.2.0" }), "descriptor.toml": DESCRIPTOR }));
  fs.writeFileSync(path.join(hub, "stations/bad.pst"), "nope");
  fs.writeFileSync(path.join(hub, "flows/a.psf"), JSON.stringify({ paperboat: 1, station: { name: "barista" }, flow: { nodes: [], edges: [] } }));
  fs.writeFileSync(path.join(hub, "flows/b.psf"), JSON.stringify({ paperboat: 1, station: { name: "other" }, flow: { nodes: [], edges: [] } }));
  const { server } = serve(hub, 0, new Control(path.join(hub, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  try {
    const get = (p: string) => fetch(`http://127.0.0.1:${(server.address() as { port: number }).port}/api/station?path=${encodeURIComponent(p)}`).then(async (r) => ({ status: r.status, json: await r.json() }));
    const ok = await get("stations/bar.pst");
    assert.equal(ok.status, 200);
    assert.deepEqual([ok.json.name, ok.json.flows, ok.json.graph.groups[0].label], ["barista", ["flows/a.psf"], "Pour Base"]);
    assert.deepEqual(await get("stations/none.pst"), { status: 404, json: { error: "stations/none.pst not found" } });
    assert.deepEqual(await get("stations/bad.pst"), { status: 422, json: { error: "it isn't a station package (not a zip)" } });
    // a malicious descriptor: refused with a reason, and the server's objects untouched
    fs.writeFileSync(path.join(hub, "stations/evil.pst"), zip({ "PACKAGE.json": JSON.stringify({ name: "evil" }), "descriptor.toml": 'constructor.prototype.sealed = true\n[__proto__]\npolluted = "yes"\n' }));
    assert.deepEqual(await get("stations/evil.pst"), { status: 422, json: { error: "descriptor.toml, line 1: a key named constructor" } });
    assert.deepEqual([({} as Record<string, unknown>).sealed, ({} as Record<string, unknown>).polluted], [undefined, undefined]);
  } finally { server.close(); }
});
