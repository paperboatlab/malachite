// An example of a package you don't have, in a browser, with a stand-in paperboat: the offer says what the package adds,
// Cancel installs nothing, a failed install is said and tried again, and an open that fails after it is tried again
// without installing twice.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { standInCli } from "./standIn.ts";

test("an example's package is offered, installed and the example opened; each step that fails can be tried again", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("mlc-example-offer-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_offer", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "a.md"), "# A\n");
  const log = path.join(tmp, "commands.log"),
    tried = path.join(tmp, "install-tried"),
    installed = path.join(tmp, "installed"),
    openFailed = path.join(tmp, "open-failed");
  const offered = {
    id: "tank-tools/tank",
    app: "malachite",
    kind: "",
    name: "Tank notes",
    description: "A tank's notes",
    path: null,
    root: null,
    source: "index",
    package: "tank-tools",
    version: "0.4.0",
    index: "paperboatlab",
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
if (args === "example list --app malachite --index --json") say([${JSON.stringify(offered)}]);
else if (args === "package install tank-tools --dry-run --json")
  say({ dry_run: true, ok: true, addons: [{ kind: "note-template", name: "tank", state: "install" }] });
else if (args === "package install tank-tools@0.4.0 --json") {
  if (fs.existsSync(${JSON.stringify(tried)})) { fs.writeFileSync(${JSON.stringify(installed)}, ""); say({ ok: true }); }
  else { fs.writeFileSync(${JSON.stringify(tried)}, ""); say({ error: "tank-tools was not installed:\\nno room" }, 2); }
} else if (args.startsWith("example open tank-tools/tank ")) {
  if (!fs.existsSync(${JSON.stringify(installed)}))
    say({ error: "package tank-tools is not installed", install: { package: "tank-tools", version: "0.4.0" } }, 2);
  else if (!fs.existsSync(${JSON.stringify(openFailed)})) {
    fs.writeFileSync(${JSON.stringify(openFailed)}, "");
    say({ error: "temporary open failure" }, 2);
  } else say({ session: "opened" });
} else process.exit(cp.spawnSync(process.execPath, [${JSON.stringify(rest)}, ...process.argv.slice(2)], { stdio: "inherit" }).status);
`,
    { mode: 0o755 },
  );
  const { browser, url, close } = await startApp(hub, { tmp, bin: cli });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
    await page.goto(url);
    await page.getByRole("button", { name: "Views", exact: true }).first().waitFor();
    const ran = (start: string) =>
      fs
        .readFileSync(log, "utf8")
        .split("\n")
        .filter((l) => l.startsWith(start)).length;
    const installs = () => ran("package install tank-tools@0.4.0 ");
    const opens = () => ran("example open tank-tools/tank ");
    const offer = async () => {
      await page.keyboard.press("Control+k");
      const search = page.locator(".search-box");
      await search.getByRole("combobox").fill("Tank notes");
      await search.getByText(/Open example: Tank notes/).click();
      const dialog = page.getByRole("dialog", { name: "Open Tank notes?" });
      await dialog.getByRole("button", { name: "Install and open", exact: true }).waitFor();
      return dialog;
    };

    let dialog = await offer();
    await dialog.getByRole("button", { name: /Cancel/ }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(installs(), 0);
    assert.equal(opens(), 0);

    dialog = await offer();
    await dialog.getByRole("button", { name: "Install and open", exact: true }).click();
    await dialog
      .getByRole("alert")
      .getByText(/Install failed:/)
      .waitFor();
    assert.equal(installs(), 1);
    await page.locator(".toast", { hasText: "tank-tools" }).first().waitFor();

    await dialog.getByRole("button", { name: "Install and open", exact: true }).click();
    await dialog
      .getByRole("alert")
      .getByText(/Installed, but the example could not open/)
      .waitFor();
    assert.equal(installs(), 2);
    assert.equal(opens(), 1);

    await dialog.getByRole("button", { name: "Open example", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(installs(), 2);
    assert.equal(opens(), 2);
  } finally {
    await close();
  }
});
