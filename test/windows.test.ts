// What the server makes of a window whose event stream is down (server/windows.ts, malachite#541): it is still a window
// of the hub, one that doesn't answer until it comes back, and it is closed once it said goodbye or stayed away.
import "./ownFolders.ts";
import assert from "node:assert/strict";
import type http from "node:http";
import { type TestContext, test } from "node:test";
import { Windows } from "../server/windows.ts";

const A = "window-of-a",
  B = "window-of-b",
  NAMED = {
    answer: "save" as const,
    named: [{ window: A, files: [{ path: "one.md", stamp: "1" }] }],
    silent: [],
  };

/** A window's event stream as the server writes it, and what it has heard on it. */
function stream() {
  const heard: any[] = [];
  const res = { writableEnded: false, destroyed: false, write: (s: string) => heard.push(JSON.parse(s.slice(6))) };
  return { res: res as unknown as http.ServerResponse, heard };
}
/** What waits for nothing but its turn is done. */
const turn = () => new Promise(setImmediate);

/** Two windows of the hub, the clock the test's own. */
function two(t: TestContext) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const windows = new Windows(),
    a = stream(),
    b = stream();
  windows.open(a.res, A);
  windows.open(b.res, B);
  const after = async (ms: number) => {
    await turn();
    t.mock.timers.tick(ms);
    await turn();
  };
  /** What B heard of its last round. */
  const found = () => b.heard.filter((e) => e.do === "found").at(-1);
  return { windows, a, b, after, found };
}

test("a window whose stream broke is a silent one, as the others are asked and as Save is pressed", async (t) => {
  const { windows, a, after, found } = two(t);
  windows.closed(a.res);
  assert.deepEqual(windows.others(B), [A]);

  windows.ask(B, "hub");
  await after(3000); // as long as any other is waited for
  assert.deepEqual([found().silent, found().held], [[A], []]);

  windows.ask(B, "hub", NAMED);
  await after(6000); // to save
  assert.deepEqual(found().left, [{ file: "one.md", silent: true }]);
});

test("one that comes back in time is asked then", async (t) => {
  const { windows, a, after, found } = two(t);
  windows.closed(a.res);
  windows.ask(B, "hub");
  await after(1000);
  const again = stream();
  windows.open(again.res, A);
  const [asked] = again.heard;
  assert.equal(asked.do, "tell");
  windows.answered(asked.ask, A, { files: [{ path: "one.md", stamp: "1" }] });
  await turn();
  assert.deepEqual([found().silent, found().held], [[], [{ window: A, files: [{ path: "one.md", stamp: "1" }] }]]);
});

test("one that said goodbye, or stayed away, is closed: neither asked nor waited for", async (t) => {
  const { windows, a, b, after, found } = two(t);
  windows.ask(B, "hub");
  windows.left(A); // goodbye while it is asked
  await turn();
  assert.deepEqual([found().silent, found().held, windows.others(B)], [[], [], []]);
  windows.closed(a.res); // its stream ends after the goodbye
  assert.deepEqual(windows.others(B), []);

  const c = stream();
  windows.open(c.res, "window-of-c");
  windows.closed(c.res);
  await after(10_001);
  assert.deepEqual(windows.others(B), []);
  windows.ask(B, "hub", NAMED);
  await turn();
  assert.deepEqual([found().left, found().silent], [[], []]);
  assert.equal(b.heard.filter((e) => e.do === "found").length, 2);
});

test("a round over before its window's stream is open is said to it once the stream is", async () => {
  const windows = new Windows(),
    first = stream(),
    again = stream();
  const round = windows.ask(A, "hub"); // no other window: over at once
  await turn();
  windows.open(first.res, A);
  assert.deepEqual(first.heard, [{ type: "windows", do: "found", round, held: [], silent: [], left: [] }]);
  windows.open(again.res, A);
  assert.deepEqual(again.heard, []); // it had it
});
