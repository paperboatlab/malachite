// A note stays a note when it is renamed: a name typed without an ending keeps `.md` (malachite#772), from Rename… and
// over the server's own route.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { keptEnding } from "../shared/noteName.ts";
import { makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

test("keptEnding: a note keeps .md unless the name typed has an ending of its own", () => {
  for (const [from, to, is] of [
    ["Pump log.md", "Tank notes", "Tank notes.md"],
    ["a/Pump log.md", "b/Tank notes", "b/Tank notes.md"],
    ["a/Pump log.MD", "a/Tank", "a/Tank.MD"],
    ["Pump log.md", "Release v2.0", "Release v2.0.md"],
    ["Pump log.md", "J.Smith", "J.Smith.md"],
    ["Pump log.md", "e.g. pumps", "e.g. pumps.md"],
    ["Pump log.md", "Tank.md", "Tank.md"],
    ["Pump log.md", "Tank.txt", "Tank.txt"],
    ["Pump log.md", "Tank.PY", "Tank.PY"],
    ["Pump log.md", "folder/", "folder/"],
    ["run.jl", "run2", "run2"],
    ["Makefile", "Notes", "Notes"],
  ])
    assert.equal(keptEnding(from, to), is, `${from} → ${to}`);
});

test("Rename…: a name typed over the whole path without .md leaves the note a note, and the same name does nothing", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mlc-ending-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_ending", name: "Furuta Lab" }),
    at = (rel: string) => path.join(hub, rel);
  fs.mkdirSync(at("runs"));
  fs.writeFileSync(at("runs/Pump log.md"), "# Pump log\n\nWords.\n");
  fs.writeFileSync(at("Start.md"), "# Start\n\nSee [[Pump log]].\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext()).newPage(),
      field = page.getByRole("dialog", { name: "Rename" }).getByRole("textbox");
    await page.goto(`${url}?open=runs%2FPump%20log.md`);
    await page.locator(".pm-doc h1").waitFor();
    const rename = async (from: string, typed: string) => {
      await page.locator(`.file-row[data-path="${from}"]`).click();
      await page.keyboard.press("F2");
      await field.fill(typed);
      await page.keyboard.press("Enter");
      await field.waitFor({ state: "detached" });
    };
    await rename("runs/Pump log.md", "runs/Pump log"); // its own name, the ending left out
    await page.waitForTimeout(500);
    assert.ok(fs.existsSync(at("runs/Pump log.md")));
    assert.equal(await page.locator(".toast").count(), 0, "nothing was moved, and nothing went wrong");
    await rename("runs/Pump log.md", "runs/Tank notes");
    await waitForFile(at("runs/Tank notes.md"), (t) => t.includes("Words."));
    await page.locator('.file-row[data-path="runs/Tank notes.md"]').waitFor();
    assert.ok(!fs.existsSync(at("runs/Tank notes")));
    // the server's own route, which every window's rename passes
    const moved = await page.evaluate(async () =>
      (
        await fetch("/api/move", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ from: "runs/Tank notes.md", to: "Dry run" }),
        })
      ).json(),
    );
    assert.equal(moved.path, "Dry run.md");
  } finally {
    await close();
  }
});
