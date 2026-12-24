// A hub's `ignore`, case by case: test/data/hub-ignore.json, the table `paperboat hub` and @paperboat/client are held to
// too (paperboat's tests/data/hub-ignore.json). The copies must stay identical, byte for byte: its sha256 is beside it.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ignoreTest } from "../server/hub.ts";

const data = path.join(path.dirname(fileURLToPath(import.meta.url)), "data");
const table = fs.readFileSync(path.join(data, "hub-ignore.json"));

test("the table is the one its sha256 names", () => {
  const named = fs.readFileSync(path.join(data, "hub-ignore.json.sha256"), "utf8").split(/\s+/)[0];
  assert.equal(createHash("sha256").update(table).digest("hex"), named);
});

test("what a hub's ignore leaves out, as paperboat says it", () => {
  const { cases } = JSON.parse(table.toString("utf8")) as {
    cases: { why: string; patterns: string; path: string; leftOut: boolean }[];
  };
  for (const c of cases) assert.equal(ignoreTest(c.patterns)(c.path), c.leftOut, `${c.why}: ${c.patterns} · ${c.path}`);
});
