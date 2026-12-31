// Someone on another computer opens a shared hub that asks for packages the sharing computer hasn't (paperboat#1254): the
// needs notice says the host has to install them, with no key. Needs the built page (npm run build) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { readCode, spoken } from "../server/shareCode.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

const NAME = "hub.test";
const here = skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it");

test("a guest of a shared hub is told that the host has to install what the hub needs, with no key", {
  skip: here,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mlc-shareneeds-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_needs", name: "Pump study" });
  const bin = path.join(tmp, "paperboat");
  const rows = [
    {
      kind: "package",
      name: "optimization",
      range: "^0.2",
      state: "missing",
      have: null,
      from: null,
      install: { package: "optimization", version: "0.2.0", update: false },
    },
  ];
  fs.writeFileSync(
    bin,
    `#!/usr/bin/env node
const all = process.argv.slice(2).join(" ");
console.log(all.startsWith("package check ") ? ${JSON.stringify(JSON.stringify(rows))} : "[]");
`,
    { mode: 0o755 },
  );
  const app = await startApp(hub, {
    tmp,
    bin,
    share: { at: [{ ip: "127.0.0.2", name: NAME }], cells: false },
    args: [`--host-resolver-rules=MAP ${NAME} 127.0.0.2`],
  });
  try {
    const page = await (await app.browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(app.share!.urls()[0]);
    await page.getByLabel("Your name").fill("Eve");
    await page.getByLabel("Code").fill(spoken(readCode(hub)!));
    await page.getByRole("button", { name: "Open the hub" }).click();
    const notice = page.locator(".needs-notice");
    await notice.waitFor();
    assert.equal(await notice.getAttribute("aria-label"), "Pump study needs 1 package.");
    await notice.getByText("isn't installed. The host has to install it.").waitFor();
    assert.equal(await notice.getByRole("button", { name: /^(Install|Update|Find in Packages)/ }).count(), 0);
    // MALACHITE_SHOTS=<folder>: what the guest sees, light and dark
    if (process.env.MALACHITE_SHOTS)
      for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(process.env.MALACHITE_SHOTS, `guest-needs-${colorScheme}.png`) });
      }
    assert.deepEqual(errors, []);
  } finally {
    await app.close();
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
