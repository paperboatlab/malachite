// Every message's title as the reader makes it (shared/reader/reference.ts), its gaps filled with what the message says
// they stand for: a sentence, for the app's own messages and the kit's. What a machine can see of one that isn't.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { titleParts } from "../shared/reader/reference.ts";

const FAULTS: [string, RegExp][] = [
  ["two articles in a row", /\b(a|an|the|its|no) (a|an|the|its)\b/i],
  ["an article before a plural", /\b(a|an) [a-z]*[a-rt-z]s\b/i],
  ["a word said again after an article", /\b([a-z]{3,}) (the|a|an|its) \1\b/i],
];

test("no message's title has two articles in a row, an article before a plural or a word said twice", () => {
  const { messages } = JSON.parse(fs.readFileSync(new URL("../docs/export/messages.json", import.meta.url), "utf8"));
  const wrong = messages.flatMap((m: Record<string, unknown>) => {
    const title = titleParts(m)
      .map((p) => p.text)
      .join("");
    return FAULTS.filter(([, r]) => r.test(title)).map(([what]) => `${m.id}: ${what}: ${title}`);
  });
  assert.deepEqual(wrong, []);
});
