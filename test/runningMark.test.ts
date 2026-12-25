// The Runtimes key counts the sessions with a cell running, also in a window loaded while one runs: this window's, and
// that of somebody the hub is shared with (malachite#772). A fake paperboatd and runtime (fakes.ts) keep the cell busy.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { readCode, spoken } from "../server/shareCode.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { fakeDaemon, fakeRuntime } from "./fakes.ts";

const NAME = "hub.test";
const here = skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it");

test("a window loaded while a cell runs marks the Runtimes key, the owner's and a guest's", {
  skip: here,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mlc-busy-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_busy", name: "Furuta Lab" }),
    ipc = path.join(tmp, "ipc"),
    sock = path.join(tmp, "control.sock");
  fs.writeFileSync(path.join(hub, "a.md"), "# Run\n\n```python\nhang\n```\n"); // the fake runtime never answers it
  fs.mkdirSync(ipc);
  const rsrv = fakeRuntime(path.join(ipc, "runtime.sock"), []),
    dsrv = fakeDaemon(sock, ipc, { calls: [] });
  const { browser, url, close, share } = await startApp(hub, {
    tmp,
    sock,
    share: { at: [{ ip: "127.0.0.2", name: NAME }], cells: true },
    args: [`--host-resolver-rules=MAP ${NAME} 127.0.0.2`],
  });
  const badge = (page: Page) => page.locator(".runtimes-key .badge.live");
  try {
    const owner = await (await browser.newContext()).newPage();
    await owner.goto(`${url}?open=a.md`);
    await owner.getByRole("button", { name: "Run", exact: true }).click();
    await badge(owner).waitFor();
    // the same page loaded anew hears nothing of the run's start
    await owner.reload();
    await owner.locator(".pm-doc h1").waitFor();
    await badge(owner).waitFor();
    assert.equal(await badge(owner).textContent(), "1");

    const guest = await (await browser.newContext()).newPage(),
      theirs = share!.urls()[0];
    await guest.goto(theirs);
    await guest.getByLabel("Your name").fill("Ada");
    await guest.getByLabel("Code").fill(spoken(readCode(hub)!));
    await guest.getByRole("button", { name: "Open the hub" }).click();
    await guest.locator("header.bar").waitFor();
    await guest.goto(`${theirs}?open=a.md`);
    await badge(guest).waitFor();
    assert.equal(await badge(guest).textContent(), "1");
  } finally {
    await close();
    rsrv.close();
    dsrv.close();
  }
});
