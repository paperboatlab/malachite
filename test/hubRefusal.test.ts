// One of a hub's packages that doesn't install as the hub opens (malachite#694), in the page: its toast has the first
// line of what the CLI said, and Details opens all of it; words of one line are in the toast whole, with no Details.
// Needs the built page (npm run build) and a Chrome, as f1.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { trust } from "../server/trust.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { standInCli } from "./standIn.ts";

const LINES = `old-tools 0.1.0 was not installed: paperboat package install failed (exit 1):
ERROR: The following 1 direct dependency failed to precompile:

OldTools

Failed to precompile OldTools [5f0a2c1e-8b7d-4c43-9d55-0c1b6f6d2e11]
ERROR: LoadError: syntax: incomplete: premature end of input
in expression starting at OldTools/src/OldTools.jl:3`;
const LINE = "rig-tools needs package control ^2: install it first";

/** A paperboat whose `package check` names the hub's two packages and whose `package install` refuses both. */
function refusingCli(tmp: string) {
  const own = (name: string) => ({
    kind: "package",
    name,
    range: "0.1.0",
    state: "missing",
    have: null,
    from: null,
    install: { package: name, version: "0.1.0", update: false, path: path.join(tmp, "hub/packages", name) },
  });
  const rest = standInCli(tmp),
    cli = path.join(tmp, "paperboat-refuses");
  const refuse = (why: string) => JSON.stringify({ error: why });
  fs.writeFileSync(path.join(tmp, "check.json"), JSON.stringify([own("old-tools"), own("rig-tools")]));
  fs.writeFileSync(path.join(tmp, "lines.json"), refuse(LINES));
  fs.writeFileSync(path.join(tmp, "line.json"), refuse(LINE));
  fs.writeFileSync(
    cli,
    `#!/bin/sh
case "$*" in
  "package check"*) cat '${tmp}/check.json' ;;
  "package install"*old-tools*) cat '${tmp}/lines.json'; exit 1 ;;
  "package install"*) cat '${tmp}/line.json'; exit 1 ;;
  *) exec '${rest}' "$@" ;;
esac
`,
    { mode: 0o755 },
  );
  return cli;
}

test("a hub's package that doesn't install: the first line in the toast, Details for all of them, none for one line", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("malachite-refusal-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_refusal", name: "Furuta Lab" });
  const { browser, url, close } = await startApp(hub, { tmp, bin: refusingCli(tmp) });
  try {
    trust("h_refusal", hub);
    const page = await (await browser.newContext()).newPage();
    await page.goto(url);
    const toast = (name: string) =>
      page.locator(".toast", { hasText: `${name} 0.1.0 from hub Furuta Lab isn't installed` });
    const old = toast("old-tools"),
      rig = toast("rig-tools");
    assert.equal(
      await old.locator("small").innerText(),
      "old-tools 0.1.0 was not installed: paperboat package install failed (exit 1) · nothing was changed",
    );
    assert.equal(await rig.locator("small").innerText(), `${LINE} · nothing was changed`);
    assert.deepEqual(await rig.locator(".toast-acts button").allInnerTexts(), []);
    await old.locator("button.toast-more").click(); // Learn more: the docs window at the message's own lines
    await page.waitForFunction(() => {
      const f = document.querySelector<HTMLIFrameElement>(".pb-docs-window:not(.closed) .pb-docs-frame");
      return (
        !!f?.contentDocument?.getElementById("pb-app-look") &&
        f.contentWindow?.location.hash === "#malachite.msg.hub-package-failed"
      );
    });
    await page.keyboard.press("F1"); // the keys are in it: it closes
    await page.locator(".pb-docs-window.closed").waitFor({ state: "attached" });
    await old.getByRole("button", { name: "Details" }).click();
    const all = page.getByRole("dialog", { name: "old-tools 0.1.0 from hub Furuta Lab isn't installed" });
    assert.equal(await all.locator("pre").innerText(), `paperboat package install: ${LINES}`);
  } finally {
    await close();
  }
});
