// The list of hubs and the list of trusted ones are each read, changed and written under one lock, which `paperboat hub`
// takes too ($PAPERBOAT_HOME/hubs.lock): two programs at once lose no entry.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { makeHub } from "./browser.ts";

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "pblists-")));
const server = (file: string) => new URL(`../server/${file}`, import.meta.url).href;
const labs = path.join(home, "labs");
/** A program of its own that opens a hub, which puts it on the list, and asks about its package. */
const hub = (name: string) => {
  const root = makeHub(path.join(labs, name), { id: `h_${name}`, name });
  const child = spawn(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `const { remember } = await import(${JSON.stringify(server("knownHubs.ts"))});
       const { markAsked } = await import(${JSON.stringify(server("trust.ts"))});
       remember(process.argv[1], process.argv[2]);
       markAsked(process.argv[1], process.argv[2], [{ name: "mytools", version: "0.1.0" }]);`,
      `h_${name}`,
      root,
    ],
    { env: { ...process.env, PAPERBOAT_HOME: home, HOME: home } },
  );
  let err = "",
    ended = false;
  child.stderr.on("data", (d) => (err += d));
  child.stdout.resume();
  const code = new Promise<number | null>((done) =>
    child.on("close", (c) => {
      ended = true;
      done(c);
    }),
  );
  return { code, err: () => err, ended: () => ended };
};
const listFile = path.join(home, "hubs.toml");
const trustFile = path.join(home, "trusted-hubs.json");
const listed = () =>
  [...fs.readFileSync(listFile, "utf8").matchAll(/^path = (".*")$/gm)]
    .map((m) => path.basename(JSON.parse(m[1])))
    .sort();
const askedIn = () =>
  (JSON.parse(fs.readFileSync(trustFile, "utf8")).asked as { path: string }[]).map((h) => path.basename(h.path)).sort();

const names = Array.from({ length: 8 }, (_, i) => `lab-${i}`);

test("eight hubs opened and asked about at once are all listed, and asked about once", async () => {
  const made = names.map((n) => hub(n));
  for (const m of made) assert.equal(await m.code, 0, m.err());
  assert.deepEqual(listed(), names);
  assert.deepEqual(askedIn(), names);
});

test("a program waits for another writer of the lists, and keeps what that one wrote", async () => {
  const lock = path.join(home, "hubs.lock");
  const list = fs.readFileSync(listFile, "utf8"),
    trust = JSON.parse(fs.readFileSync(trustFile, "utf8"));
  // the other writer is in the middle of its change: it holds the lock, and has read both files
  fs.mkdirSync(lock);
  fs.writeFileSync(path.join(lock, "pid"), String(process.pid));
  const made = hub("waited");
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(made.ended(), false, "it waits");
  const other = path.join(home, "other");
  fs.mkdirSync(path.join(other, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(other, ".paperboat", "hub.toml"), 'id = "hother"\nname = "other"\n');
  fs.writeFileSync(listFile, `${list}\n[[hub]]\nid = "hother"\npath = ${JSON.stringify(other)}\nplace = "local"\n`);
  fs.writeFileSync(
    trustFile,
    JSON.stringify({
      ...trust,
      hubs: [{ id: "hother", path: other, at: 1 }],
      asked: [...trust.asked, { id: "hother", path: other, name: "mytools", version: "0.1.0" }],
    }),
  );
  fs.rmSync(lock, { recursive: true });
  assert.equal(await made.code, 0, made.err());
  assert.deepEqual(listed(), [...names, "other", "waited"].sort());
  assert.deepEqual(askedIn(), [...names, "other", "waited"].sort());
  assert.equal(JSON.parse(fs.readFileSync(trustFile, "utf8")).hubs.length, 1, "the hub that one trusted");
  assert.ok(!fs.existsSync(lock), "it lets the lock go");
});
