// Settings › Hub › Packages in the page: the hub's packages, what
// it wants, where from and what you have; Install for one that isn't; Trust this hub, on and off; Add to this hub…
// and × (an entry off hub.toml, never an uninstall).
// Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { isTrustedHub } from "@paperboatlab/ui/app-server";
import { shoot } from "./shots.ts";
import { skip, startApp, tempDir } from "./browser.ts";
import { HUB } from "./standIn.ts";

/** An icon's drawing, as the kit's registry (iconSet.ts) has it. */
function iconBody(name: string): string {
  const src = fs.readFileSync(
    path.join(import.meta.dirname, "../node_modules/@paperboatlab/ui/src/icons/iconSet.ts"),
    "utf8",
  );
  const m = new RegExp(`"${name}": \\["[^"]*", ("(?:[^"\\\\]|\\\\.)*")`).exec(src);
  assert.ok(m, `${name} is not in the kit's icon set`);
  return JSON.parse(m[1]);
}

/** A stand-in CLI: the hub wants optimization (an index's, missing until installed) and mytools (its own, installed). */
function cli(tmp: string, hub: string): string {
  const bin = path.join(tmp, "paperboat-standin"),
    done = path.join(tmp, "installed"),
    own = path.join(hub, "packages", "mytools");
  fs.writeFileSync(
    bin,
    `#!/usr/bin/env node
const fs = require("node:fs"), [a, b, c] = process.argv.slice(2), has = fs.existsSync(${JSON.stringify(done)});
if (a === "hub") process.exit(require("node:child_process").spawnSync(process.execPath, [${JSON.stringify(HUB)}, ...process.argv.slice(2)], { stdio: "inherit" }).status);
else if (a === "package" && b === "check") {
  console.log(JSON.stringify([
    has ? { kind: "package", name: "optimization", range: "^0.2", state: "ok", have: "0.2.0", from: "index:paperboat-index optimization@0.2.0", install: null }
        : { kind: "package", name: "optimization", range: "^0.2", state: "missing", have: null, from: null, install: { package: "optimization", version: "0.2.0", update: false, index: "paperboat-index" } },
    { kind: "package", name: "mytools", range: "0.3.0", state: "ok", have: "0.3.0", from: ${JSON.stringify(own)}, install: null, path: ${JSON.stringify(own)} },
  ]));
} else if (a === "package" && b === "status") {
  console.log(JSON.stringify({ packages: [{ name: "mytools", version: "0.3.0", hub: { id: "h_hubset", name: "Pump study", path: ${JSON.stringify(hub)} }, dependencies: {}, pinned_by: null },
    { name: "optimization", version: "0.2.0", hub: null, dependencies: {}, pinned_by: null }] }));
} else if (a === "package" && b === "list") {
  console.log(JSON.stringify([{ name: "control", version: "0.3.1" }, { name: "mytools", version: "0.3.0" }, { name: "optimization", version: "0.2.0" }]));
} else if (a === "package" && b === "remove") {
  fs.writeFileSync(${JSON.stringify(done)} + "-removed", c); console.log("{}");
} else if (a === "package" && b === "install" && c === "optimization@0.2.0") {
  fs.writeFileSync(${JSON.stringify(done)}, ""); console.log("{}");
} else console.log("[]");
`,
    { mode: 0o755 },
  );
  return bin;
}

test("Settings › Hub › Packages in a narrow window: no word is split, and a long folder wraps behind its slashes", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("malachite-hubwords-");
  const hub = path.join(tmp, "hub"),
    own = path.join(hub, "packages", "identification", "rotary-inverted-pendulum");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.mkdirSync(own, { recursive: true });
  fs.writeFileSync(
    path.join(hub, ".paperboat", "hub.toml"),
    'id = "h_hubwords"\nname = "Furuta Lab"\nschema = 3\n\n[packages]\nfuruta-estimators = "^0.2"\npendulum-identification = { path = "packages/identification/rotary-inverted-pendulum" }\n',
  );
  const bin = path.join(tmp, "paperboat-standin"),
    needs = [
      {
        kind: "package",
        name: "furuta-estimators",
        range: "^0.2",
        state: "missing",
        have: null,
        from: null,
        install: { package: "furuta-estimators", version: "0.2.0", update: false, index: "paperboat-index" },
      },
      {
        kind: "package",
        name: "pendulum-identification",
        range: "0.3.0",
        state: "ok",
        have: "0.3.0",
        from: own,
        install: null,
        path: own,
      },
    ];
  fs.writeFileSync(
    bin,
    `#!/usr/bin/env node
const [a, b] = process.argv.slice(2);
console.log(JSON.stringify(a === "package" && b === "check" ? ${JSON.stringify(needs)} : a === "package" && b === "status" ? { packages: [] } : []));
`,
    { mode: 0o755 },
  );

  const { browser, url, close } = await startApp(hub, { tmp, bin });
  try {
    const page = await (await browser.newContext({ viewport: { width: 700, height: 760 } })).newPage();
    await page.goto(url);
    await page.getByRole("note", { name: /needs 1 package/ }).waitFor({ timeout: 10_000 });
    await page.keyboard.press("ControlOrMeta+,");
    await page
      .getByRole("button", { name: "Hub", exact: true })
      .or(page.getByRole("tab", { name: "Hub" }))
      .first()
      .click();
    const table = page.locator("table.hub-packages");
    await table.waitFor({ timeout: 10_000 });
    // a word: what stands between spaces, hyphens and slashes, where a line may break
    const split = await table.evaluate((t) => {
      const found: string[] = [],
        texts = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
      for (let n = texts.nextNode(); n; n = texts.nextNode())
        for (const m of (n.textContent ?? "").matchAll(/[^\s/-]+/g)) {
          const word = document.createRange();
          word.setStart(n, m.index);
          word.setEnd(n, m.index + m[0].length);
          if (new Set([...word.getClientRects()].map((r) => Math.round(r.top))).size > 1) found.push(m[0]);
        }
      return found;
    });
    assert.deepEqual(split, []);
    const over = await table.evaluate((t) => t.scrollWidth - t.parentElement!.clientWidth);
    assert.ok(over <= 0, `the columns fit, ${over} px over`);
    assert.equal(
      await table.locator('tr[data-package="pendulum-identification"] td').nth(2).innerText(),
      "this hub · packages/identification/rotary-inverted-pendulum",
    );
  } finally {
    await close();
  }
});

test("Settings › Hub › Packages: the table, Install, Trust this hub; removing the hub offers what only it brought", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("malachite-hubset-");
  const hub = path.join(tmp, "hub");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.mkdirSync(path.join(hub, "packages", "mytools"), { recursive: true });
  const toml = path.join(hub, ".paperboat", "hub.toml");
  fs.writeFileSync(
    toml,
    'id = "h_hubset"\nname = "Pump study"\nschema = 3\n\n[packages]\noptimization = "^0.2"\nmytools = { path = "packages/mytools" }\n',
  );

  const { browser, url, close } = await startApp(hub, { tmp, bin: cli(tmp, hub) });
  try {
    const page = await (await browser.newContext()).newPage();
    await page.goto(url);
    await page.getByRole("note", { name: /needs 1 package/ }).waitFor({ timeout: 10_000 }); // the hub is open
    await page.keyboard.press("ControlOrMeta+,");
    // the Hub page has the hub glyph, as in the other apps; the Malachite page keeps the app's mark
    // (the page's drawing and the registry's, each through the same svg parser)
    const tabIs = (name: string, icon: string) =>
      page.evaluate(
        ([label, body]) => {
          const mine = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          mine.innerHTML = body;
          const tab = [...document.querySelectorAll(".settings-nav button")].find((b) => b.textContent === label);
          return tab?.querySelector("svg")?.innerHTML === mine.innerHTML;
        },
        [name, iconBody(icon)],
      );
    assert.equal(await tabIs("Hub", "hub"), true, "Settings › Hub: the hub glyph");
    assert.equal(await tabIs("Malachite", "mark-malachite"), true, "Settings › Malachite: the app's mark");
    assert.equal(await tabIs("Hub", "folder"), false, "and no longer the folder");
    // Settings › Malachite says the mode a note opens in, by its name today
    await page
      .getByRole("button", { name: "Malachite", exact: true })
      .or(page.getByRole("tab", { name: "Malachite" }))
      .first()
      .click();
    const opensIn = page.locator(".set-row").filter({ has: page.getByText("A note opens in", { exact: true }) });
    await opensIn.waitFor({ timeout: 10_000 });
    assert.match(await opensIn.innerText(), /Blocks/);
    assert.doesNotMatch(await opensIn.innerText(), /\bLive\b|\bRead\b/);
    // the File menu's own words
    await page.locator(".set-row", { hasText: "New hub makes them here; Open a hub… opens one anywhere" }).waitFor();
    await page
      .getByRole("button", { name: "Hub", exact: true })
      .or(page.getByRole("tab", { name: "Hub" }))
      .first()
      .click();
    const table = page.locator("table.hub-packages");
    await table.waitFor({ timeout: 10_000 });
    const row = (n: string) => table.locator(`tr[data-package="${n}"]`);
    assert.deepEqual((await row("optimization").locator("td").allInnerTexts()).slice(0, 4), [
      "optimization",
      "^0.2",
      "paperboat-index",
      "not installedInstall",
    ]);
    assert.deepEqual((await row("mytools").locator("td").allInnerTexts()).slice(0, 4), [
      "mytools",
      "0.3.0",
      "this hub · packages/mytools",
      "0.3.0",
    ]);
    await table.scrollIntoViewIfNeeded();
    await shoot(page, "hub-packages");
    await row("optimization").getByRole("button", { name: "Install" }).click();
    await row("optimization").locator("td").nth(3).filter({ hasText: "0.2.0" }).waitFor({ timeout: 10_000 });

    const trust = page.getByRole("switch", { name: "Trust this hub" });
    assert.equal(await trust.getAttribute("aria-checked"), "false", "a hub opened here isn't trusted until you say");
    await trust.click();
    await page.waitForFunction(
      () =>
        document.querySelector('[role="switch"][aria-label="Trust this hub"]')?.getAttribute("aria-checked") === "true",
    );
    assert.equal(isTrustedHub("h_hubset", hub), true, "kept in your settings");
    await trust.click();
    await page.waitForFunction(
      () =>
        document.querySelector('[role="switch"][aria-label="Trust this hub"]')?.getAttribute("aria-checked") ===
        "false",
    );
    assert.equal(isTrustedHub("h_hubset", hub), false);

    // Add to this hub…: what you have that the hub doesn't ask for; it goes in at ^ the version you have
    await page.getByRole("button", { name: "Add to this hub…" }).click();
    const add = page.getByRole("dialog", { name: "Add a package to Pump study" });
    await add.getByRole("radio").first().waitFor(); // the packages you have, once asked
    assert.equal(await add.getByRole("radio").count(), 1, "mytools and optimization are in the hub already");
    await add.getByRole("radio", { name: /control/ }).check();
    await add.getByText("0.3.1 installed · would add control = ^0.3.1").waitFor();
    await shoot(page, "add-to-hub");
    await add.getByRole("button", { name: "Add to this hub" }).click();
    await add.waitFor({ state: "detached" });
    assert.match(fs.readFileSync(toml, "utf8"), /^control = "\^0\.3\.1"$/m);

    // ×: the entry off hub.toml, nothing uninstalled; the line under the table says so
    await page.getByText("Taking one off the hub never uninstalls it: that is the Launcher's Packages page.").waitFor();
    await row("mytools").getByRole("button", { name: "Take mytools off this hub" }).click();
    for (let i = 0; i < 100 && /mytools/.test(fs.readFileSync(toml, "utf8")); i++)
      await new Promise((r) => setTimeout(r, 100));
    assert.doesNotMatch(fs.readFileSync(toml, "utf8"), /mytools/);
    assert.ok(!fs.existsSync(path.join(tmp, "installed-removed")), "never uninstalled");

    // Remove from the list: what only this hub brought, ticked; what stays, and why
    await page.getByRole("button", { name: "Remove from the list" }).click();
    const dlg = page.getByRole("dialog", { name: "Remove Pump study from your hubs?" });
    await dlg.waitFor();
    assert.equal(await dlg.getByRole("checkbox", { name: /Also remove mytools 0\.3\.0/ }).isChecked(), true);
    await dlg.getByText("optimization stays: you installed it yourself.").waitFor();
    await shoot(page, "remove-hub");
    await dlg.getByRole("button", { name: "Remove" }).click();
    for (let i = 0; i < 100 && !fs.existsSync(path.join(tmp, "installed-removed")); i++)
      await new Promise((r) => setTimeout(r, 100));
    assert.equal(fs.readFileSync(path.join(tmp, "installed-removed"), "utf8"), "mytools");
  } finally {
    await close();
  }
});
