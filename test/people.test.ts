import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { readCode, spoken } from "../server/shareCode.ts";
import type { Presence } from "../shared/types.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

// the kit ships TypeScript, which node doesn't strip under node_modules: bundled
const out = path.join(import.meta.dirname, "../node_modules/.cache/people-rows-test.mjs");
await build({
  entryPoints: [path.join(import.meta.dirname, "../client/peopleRows.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: out,
  jsx: "automatic",
  loader: { ".css": "empty", ".woff2": "empty", ".woff": "empty", ".ttf": "empty", ".webp": "empty", ".png": "empty" },
  logLevel: "silent",
});
const { peopleRows }: typeof import("../client/peopleRows.ts") = await import(pathToFileURL(out).href);

test("desktop people rows keep actor identity, every window location, lost time, and disabled paths", () => {
  const rows = peopleRows([
    { actor: "grace-1", name: "Grace", color: 2, state: "here", note: "a.md" },
    { actor: "grace-1", name: "Grace", color: 2, state: "away", note: "Lab notes.md" },
    { actor: "grace-1", name: "Grace", color: 2, state: "here", note: "a.md" },
    { actor: "grace-2", name: "Grace", color: 5, state: "lost", since: 1_767_000_000_000 },
    { name: "Grace", color: 1, state: "here" },
    { name: "Grace", color: 1, state: "away" },
  ] satisfies Presence[]);

  assert.equal(new Set(rows.map((row) => row.key)).size, rows.length);
  assert.ok(rows.slice(0, 3).every((row) => row.personId === rows[0].personId));
  assert.notEqual(rows[0].key, rows[2].key, "identical rows from separate windows stay individually addressable");
  assert.notEqual(rows[0].personId, rows[3].personId, "same names with different actors stay distinct");
  assert.equal(rows[4].personId, rows[5].personId, "unidentified desktop-owner rows retain the existing name fallback");
  assert.notEqual(rows[4].key, rows[5].key);
  assert.deepEqual(
    rows.map((row) => row.path),
    ["a.md", "Lab notes.md", "a.md", undefined, undefined, undefined],
  );
  assert.match(rows[3].place, /^Disconnected since .+ · In the hub$/);
  assert.equal(rows[3].disc.label, "Grace · " + rows[3].place);
});

test("a long path in the People menu is cut in its middle: the note's name shows, and the disc says it whole", () => {
  const note = "experiments/2026/december/pump-study/repeated-runs/tank-levels.md";
  const [here, lost] = peopleRows([
    { name: "Grace", color: 2, state: "here", note },
    { name: "Ada", color: 3, state: "lost", since: 1_767_000_000_000, note },
  ] satisfies Presence[]);
  assert.equal(here.place.length, 52);
  assert.match(here.place, /^experiments\/2026\/.*…\/tank-levels\.md$/);
  assert.match(lost.place, /^Disconnected since .+ · exp.*…\/tank-levels\.md$/);
  assert.ok(lost.place.length <= 52);
  assert.equal(here.disc.label, "Grace · " + note);
  assert.equal(here.path, note, "it opens the whole path");
  // a name too long for the column keeps its end
  const [long] = peopleRows([{ name: "Bo", color: 1, state: "here", note: `notes/${"x".repeat(60)}-v2.md` }]);
  assert.equal(long.place.length, 52);
  assert.ok(long.place.endsWith("-v2.md"));
});

test("in the page: the People menu's column is wide enough for a path cut to it", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mlc-peoplepath-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_peoplepath", name: "Furuta Lab" }),
    note = "experiments/2026/december/pump-study/repeated-runs/tank-levels.md";
  fs.mkdirSync(path.join(hub, path.dirname(note)), { recursive: true });
  fs.writeFileSync(path.join(hub, note), "# Tank levels\n");
  const app = await startApp(hub, {
    tmp,
    share: { at: [{ ip: "127.0.0.2", name: "hub.test" }], cells: false },
    args: ["--host-resolver-rules=MAP hub.test 127.0.0.2"],
  });
  try {
    const own = await (await app.browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage(),
      ada = await (await app.browser.newContext()).newPage(),
      url = app.share!.urls()[0];
    await own.goto(app.url);
    await ada.goto(url);
    await ada.getByLabel("Your name").fill("Ada");
    await ada.getByLabel("Code").fill(spoken(readCode(hub)!));
    await ada.getByRole("button", { name: "Open the hub" }).click();
    await ada.locator("header.bar").waitFor();
    await ada.goto(`${url}?open=${note}`);
    await ada.locator(".pm-doc h1").waitFor();
    await own.locator(".bar .pb-person", { hasText: "A" }).waitFor();
    await own.getByRole("button", { name: "People" }).click();
    const place = own.getByRole("menu", { name: "People" }).locator(".menu-meta", { hasText: "tank-levels.md" });
    await place.waitFor();
    assert.match(await place.innerText(), /^experiments\/2026\/.*…\/tank-levels\.md$/);
    const hidden = await place.evaluate((e) => e.scrollWidth - e.clientWidth);
    assert.ok(hidden <= 0, `the column cuts ${hidden} px off the path`);
  } finally {
    await app.close();
  }
});
