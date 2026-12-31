// An example that needs a newer Malachite, or Paperboat first (paperboat#1254), in a browser with a stand-in paperboat:
// the kit's dialog in place of the error, and its one key opens the Launcher on what is needed.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { standInCli } from "./standIn.ts";

test("an example that needs a newer Malachite says to close it, and its key opens the Launcher", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("mlc-app-offer-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_newer", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "a.md"), "# A\n");
  const log = path.join(tmp, "commands.log"),
    later = path.join(tmp, "paperboat-first");
  const example = {
    id: "malachite/tank",
    app: "malachite",
    kind: "",
    name: "Tank notes",
    description: "A tank's notes",
    path: "/ex/tank",
    root: "/ex/tank",
    source: "examples",
  };
  const needs = {
    app: "malachite",
    label: "Malachite",
    needed: "0.99.0",
    have: "0.22.1",
    action: "update",
    example: "Tank notes",
  };
  const rest = standInCli(tmp);
  const cli = path.join(tmp, "paperboat");
  fs.writeFileSync(
    cli,
    `#!/usr/bin/env node
const fs = require("node:fs"), cp = require("node:child_process");
const args = process.argv.slice(2).join(" ");
fs.appendFileSync(${JSON.stringify(log)}, args + "\\n");
const say = (answer, code = 0) => { console.log(JSON.stringify(answer)); process.exitCode = code; };
if (args === "example list --app malachite --index --json") say([${JSON.stringify(example)}]);
else if (args.startsWith("example open malachite/tank ")) {
  const first = fs.existsSync(${JSON.stringify(later)}) ? { paperboat: "0.99.0" } : {};
  say({ error: "needs a newer Malachite", needs_app: { ...${JSON.stringify(needs)}, ...first } }, 2);
} else if (args.startsWith("launcher ")) say({});
else process.exit(cp.spawnSync(process.execPath, [${JSON.stringify(rest)}, ...process.argv.slice(2)], { stdio: "inherit" }).status);
`,
    { mode: 0o755 },
  );
  const { browser, url, close } = await startApp(hub, { tmp, bin: cli });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
    await page.goto(url);
    await page.getByRole("button", { name: "Views", exact: true }).first().waitFor();
    const asked = (line: string) => fs.readFileSync(log, "utf8").split("\n").includes(line);
    const open = async (title: string) => {
      await page.keyboard.press("Control+k");
      const search = page.locator(".search-box");
      await search.getByRole("combobox").fill("Tank notes");
      await search.getByText(/Open example: Tank notes/).click();
      const dialog = page.getByRole("dialog", { name: title });
      await dialog.waitFor();
      return dialog;
    };

    let dialog = await open("Update Malachite?");
    assert.match(
      (await dialog.textContent()) ?? "",
      /Tank notes opens with Malachite 0\.99\.0; you have 0\.22\.1\. Close Malachite, then update it in the Launcher\./,
    );
    if (process.env.PB_SHOTS) await page.screenshot({ path: path.join(process.env.PB_SHOTS, "malachite-offer.png") });
    await dialog.getByRole("button", { name: "Open Launcher", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    await page.waitForTimeout(500);
    assert.ok(asked("launcher --page apps --json"));

    fs.writeFileSync(later, "");
    dialog = await open("Update Paperboat first");
    await dialog.getByRole("button", { name: "Update Paperboat", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    await page.waitForTimeout(500);
    assert.ok(asked("launcher --update --json"));
  } finally {
    await close();
  }
});

test("an example that needs a newer Malachite with --reopen shows Update and open and runs --example", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("mlc-app-offer-reopen-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_reopen", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "a.md"), "# A\n");
  const log = path.join(tmp, "commands.log");
  const example = {
    id: "malachite/tank",
    app: "malachite",
    kind: "",
    name: "Tank notes",
    description: "A tank's notes",
    path: "/ex/tank",
    root: "/ex/tank",
    source: "examples",
  };
  const needs = {
    app: "malachite",
    label: "Malachite",
    needed: "0.99.0",
    have: "0.22.1",
    action: "update",
    example: "Tank notes",
  };
  const rest = standInCli(tmp);
  const cli = path.join(tmp, "paperboat");
  fs.writeFileSync(
    cli,
    `#!/usr/bin/env node
const fs = require("node:fs"), cp = require("node:child_process");
const args = process.argv.slice(2).join(" ");
fs.appendFileSync(${JSON.stringify(log)}, args + "\\n");
const say = (answer, code = 0) => { console.log(JSON.stringify(answer)); process.exitCode = code; };
if (args === "example list --app malachite --index --json") say([${JSON.stringify(example)}]);
else if (args.startsWith("example open malachite/tank ")) {
  say({ error: "needs a newer Malachite", needs_app: ${JSON.stringify(needs)} }, 2);
} else if (args === "app update malachite --reopen --dry-run --json") {
  say({ app: "malachite", ends: [{ kind: "people", words: "2 people are in Lab; what runs there ends" }] });
} else if (args === "app update malachite --reopen --example malachite/tank --json") {
  say({ handed: true });
} else process.exit(cp.spawnSync(process.execPath, [${JSON.stringify(rest)}, ...process.argv.slice(2)], { stdio: "inherit" }).status);
`,
    { mode: 0o755 },
  );
  const { browser, url, close } = await startApp(hub, { tmp, bin: cli });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
    await page.goto(url);
    await page.getByRole("button", { name: "Views", exact: true }).first().waitFor();
    await page.keyboard.press("Control+k");
    const search = page.locator(".search-box");
    await search.getByRole("combobox").fill("Tank notes");
    await search.getByText(/Open example: Tank notes/).click();
    const dialog = page.getByRole("dialog", { name: "Update Malachite?" });
    await dialog.waitFor();
    const text = (await dialog.textContent()) ?? "";
    assert.match(text, /Malachite saves your work, closes, updates and opens again where you were\./);
    assert.match(text, /2 people are in Lab; what runs there ends\./);
    await dialog.getByRole("button", { name: "Update and open", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    await page.waitForTimeout(500);
    const lines = fs.readFileSync(log, "utf8").split("\n");
    assert.ok(lines.includes("app update malachite --reopen --dry-run --json"));
    assert.ok(lines.includes("app update malachite --reopen --example malachite/tank --json"));
  } finally {
    await close();
  }
});
