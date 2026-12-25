// Whose program a connection to the server is (the kit's ownUserOnly): the user's own work as ever, a second user of the
// computer gets one sentence, whatever is asked. That user is made with sudo or podman, else the test is skipped.
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { makeHub, tempDir } from "./browser.ts";

const somebody = [
  ["sudo", "-n", "-u", "nobody"],
  ["podman", "unshare", "setpriv", "--reuid=33", "--clear-groups"],
].find(([c, ...rest]) => spawnSync(c, [...rest, "true"]).status === 0);

test("the server answers the user it runs as, and a second user of the computer with one sentence", {
  skip: !somebody && "neither sudo nor podman lets this be another user",
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mlc-whose-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_whose", name: "Furuta Lab" }),
    was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  fs.writeFileSync(path.join(hub, "a.md"), "# Swing up\n");
  const { server } = serve(hub, 0, new Control(path.join(tmp, "none.sock"), false));
  try {
    await new Promise((r) => server.once("listening", r));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
      note = `${url}/api/note?path=a.md`;
    const mine = await fetch(note);
    assert.equal(mine.status, 200);
    assert.match(await mine.text(), /Swing up/);

    const [as, ...rest] = somebody ?? [];
    const upgrade = ["-H", "Connection: Upgrade", "-H", "Upgrade: websocket"];
    const write = ["-X", "PUT", "-H", "Content-Type: application/json", "-d", '{"text":"# Taken\\n"}'];
    for (const ask of [[url], [note], [...write, note], [`${url}/events`], [...upgrade, `${url}/api/live/socket`]]) {
      const curl = [...rest, "curl", "-si", "--max-time", "20", ...ask];
      const { stdout } = await promisify(execFile)(as, curl);
      assert.match(
        stdout,
        /^HTTP\/1\.1 403 [\s\S]*\r\n\r\nThis Malachite belongs to another user of this computer\.\n$/,
      );
    }
    assert.equal(fs.readFileSync(path.join(hub, "a.md"), "utf8"), "# Swing up\n");
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    if (was === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = was;
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
