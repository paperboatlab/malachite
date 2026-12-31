// The page server's routes for a hub's packages: opening asks `paperboat package check <hub>`; a hub
// you trust installs its own from its folder; the NeedsNotice's install takes a package from the hub or an index, and
// refuses a name or a path that isn't one.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";
import { HUB, trust, trustedHubs } from "./standIn.ts";

const tmp = (p: string) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));
const bin = path.join(tmp("hubpk-bin-"), "paperboat"),
  said = path.join(path.dirname(bin), "said");
fs.writeFileSync(
  bin,
  `#!/bin/sh
printf '%s\\n' "$*" >> "${said}"
case "$1 $2" in
  "package check") printf '[{"kind":"package","name":"mytools","range":"0.2.0","state":"missing","have":null,"from":null,"install":{"package":"mytools","version":"0.2.0","update":false,"path":"%s/packages/mytools"}},{"kind":"package","name":"optimization","range":"^0.2","state":"missing","have":null,"from":null,"install":{"package":"optimization","version":"0.2.0","update":false}}]' "$3" ;;
  "package install") echo '{"name":"x","installed":[{}],"pending":[],"skipped":[]}' ;;
  "hub trust" | "hub untrust") exec node "${HUB}" "$@" ;;
  *) echo '{"error":"no"}'; exit 2 ;;
esac
`,
  { mode: 0o755 },
);
process.env.PAPERBOAT_BIN = bin;
process.env.PAPERBOAT_HOME = tmp("hubpk-pb-");
process.env.HOME = tmp("hubpk-home-");

test("opening a hub you trust installs its own packages; the notice's install takes the hub's or an index's", async () => {
  const dir = tmp("hubpk-hub-");
  fs.mkdirSync(path.join(dir, ".paperboat"));
  fs.writeFileSync(path.join(dir, ".paperboat", "hub.toml"), 'id = "h_route"\nname = "Pump study"\nschema = 3\n');
  trust("h_route", dir);
  const { server } = serve(dir, 0, new Control(path.join(dir, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const port = (server.address() as import("node:net").AddressInfo).port;
  const post = (url: string, body: object) =>
    fetch(`http://127.0.0.1:${port}${url}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: `http://127.0.0.1:${port}` },
      body: JSON.stringify(body),
    }).then(async (r) => ({ status: r.status, json: await r.json() }));
  try {
    const o = await post("/api/hub/packages/open", {});
    assert.equal(o.status, 200, JSON.stringify(o.json));
    assert.deepEqual(o.json.installed, [{ name: "mytools", version: "0.2.0", update: false, addons: 1 }]);
    // the notice: the hub's needs as they are after opening installed, checked again (this stand-in's check says the same)
    assert.deepEqual(
      o.json.notice.map((r: { name: string }) => r.name),
      ["mytools", "optimization"],
    );
    const c = await post("/api/hub/packages/check", {});
    assert.equal(c.status, 200, JSON.stringify(c.json));
    assert.equal(c.json.trusted, true);
    // Settings › Hub › Packages: Trust this hub, off and on again (kept in your settings, never in the hub)
    assert.equal((await post("/api/hub/trust", { trusted: false })).status, 200);
    assert.equal((await post("/api/hub/packages/check", {})).json.trusted, false);
    assert.equal((await post("/api/hub/trust", { trusted: true })).status, 200);
    assert.equal((await post("/api/hub/packages/check", {})).json.trusted, true);
    assert.deepEqual(
      c.json.notice.map((r: { name: string; folder?: string }) => [r.name, r.folder ?? null]),
      [
        ["mytools", "packages/mytools"],
        ["optimization", null],
      ],
    );
    // a dry run, for what it would update first: nothing installed, the hub's own not asked about again
    const before = fs.readFileSync(said, "utf8"),
      own = path.join(dir, "packages", "mytools");
    for (const body of [
      { package: "optimization", version: "0.2.0", dry: true },
      { package: "mytools", version: "0.2.0", path: own, dry: true },
    ])
      assert.equal((await post("/api/hub/packages/install", body)).status, 200);
    assert.deepEqual(fs.readFileSync(said, "utf8").slice(before.length).trim().split("\n"), [
      "package install optimization@0.2.0 --dry-run --json",
      `package install --from ${own} --hub ${dir} --dry-run --json`,
    ]);
    fs.writeFileSync(said, before); // what follows reads the installs alone
    assert.equal((await post("/api/hub/packages/install", { package: "optimization", version: "0.2.0" })).status, 200);
    // the row's path as the CLI says it, absolute; one outside the hub is refused
    assert.equal(
      (
        await post("/api/hub/packages/install", {
          package: "mytools",
          version: "0.2.0",
          path: path.join(dir, "packages", "mytools"),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await post("/api/hub/packages/install", {
          package: "mytools",
          version: "1",
          path: path.join(path.dirname(dir), "elsewhere"),
        })
      ).status,
      400,
    );
    // a folder in the hub that is a link leading out is outside too
    fs.mkdirSync(path.join(dir, "packages"), { recursive: true });
    fs.symlinkSync(tmp("hubpk-out-"), path.join(dir, "packages", "linked"));
    assert.equal(
      (await post("/api/hub/packages/install", { package: "linked", version: "1", path: "packages/linked" })).status,
      400,
    );
    assert.equal(
      (
        await post("/api/hub/packages/install", {
          package: "linked",
          version: "1",
          path: path.join(dir, "packages", "linked"),
        })
      ).status,
      400,
    );
    assert.equal((await post("/api/hub/packages/install", { package: "--from", version: "1" })).status, 400);
    assert.equal(
      (await post("/api/hub/packages/install", { package: "mytools", version: "1", path: "../elsewhere" })).status,
      400,
    );
    const lines = fs
      .readFileSync(said, "utf8")
      .split("\n")
      .filter((l) => l.startsWith("package "));
    assert.deepEqual(lines, [
      `package check ${dir} --json`,
      `package install --from ${path.join(dir, "packages", "mytools")} --hub ${dir} --json`,
      `package check ${dir} --json`,
      `package check ${dir} --json`,
      `package check ${dir} --json`,
      `package check ${dir} --json`,
      "package install optimization@0.2.0 --json",
      `package install --from ${path.join(dir, "packages", "mytools")} --hub ${dir} --json`,
    ]);
  } finally {
    server.close();
  }
});

test("in a hub you don't trust, the notice's install of its own package asks the question again instead", async () => {
  const dir = tmp("hubpk-hub-");
  fs.mkdirSync(path.join(dir, ".paperboat"));
  fs.mkdirSync(path.join(dir, "packages", "mytools"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, ".paperboat", "hub.toml"),
    'id = "h_other"\nname = "Pump study"\nauthor = "Mara Lind"\nschema = 3\n',
  );
  const { server } = serve(dir, 0, new Control(path.join(dir, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const port = (server.address() as import("node:net").AddressInfo).port;
  const post = (url: string, body: object) =>
    fetch(`http://127.0.0.1:${port}${url}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: `http://127.0.0.1:${port}` },
      body: JSON.stringify(body),
    }).then(async (r) => ({ status: r.status, json: await r.json() }));
  try {
    fs.writeFileSync(said, "");
    const i = await post("/api/hub/packages/install", {
      package: "mytools",
      version: "0.2.0",
      path: path.join(dir, "packages", "mytools"),
    });
    assert.equal(i.status, 200, JSON.stringify(i.json));
    assert.deepEqual(
      i.json.ask?.ask?.map((a: { name: string }) => a.name),
      ["mytools"],
      "the question, not an install",
    );
    const a = await post("/api/hub/packages/ask", { packages: ["mytools", "optimization"] });
    assert.equal(a.status, 200, JSON.stringify(a.json));
    assert.deepEqual(
      a.json.ask.map((x: { name: string }) => x.name),
      ["mytools"],
    );
    const installs = fs
      .readFileSync(said, "utf8")
      .split("\n")
      .filter((l) => l.startsWith("package install") && !l.includes("--dry-run"));
    assert.deepEqual(installs, [], "nothing installed");
    // an index package is still your click: it installs
    assert.equal((await post("/api/hub/packages/install", { package: "optimization", version: "0.2.0" })).status, 200);
  } finally {
    server.close();
  }
});

test("only this computer's own page trusts a hub: not a page in the hub, nor with a Paperboat that has no command for it", async () => {
  const dir = tmp("hubpk-hub-");
  fs.mkdirSync(path.join(dir, ".paperboat"));
  fs.writeFileSync(path.join(dir, ".paperboat", "hub.toml"), 'id = "h_door"\nname = "Pump study"\nschema = 3\n');
  const { server } = serve(dir, 0, new Control(path.join(dir, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const at = `http://127.0.0.1:${(server.address() as import("node:net").AddressInfo).port}`;
  const post = (url: string, body: object, origin = at) =>
    fetch(`${at}${url}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify(body),
    }).then(async (r) => ({ status: r.status, json: await r.json() }));
  const before = trustedHubs();
  const asked = [{ name: "mytools", version: "0.2.0" }];
  const words = () => fs.readFileSync(said, "utf8");
  const heard = words();
  const bin = process.env.PAPERBOAT_BIN;
  try {
    // a web page of the hub runs without an origin of its own; another site has another
    for (const origin of ["null", "http://example.org"]) {
      assert.equal((await post("/api/hub/trust", { trusted: true }, origin)).status, 403, origin);
      assert.equal((await post("/api/hub/packages/answer", { install: [], trust: true, asked }, origin)).status, 403);
      assert.equal((await post("/api/hubs/new", { name: "Mine" }, origin)).status, 403);
    }
    assert.equal(words(), heard, "Paperboat was asked nothing");
    assert.deepEqual(trustedHubs(), before);

    // an older Paperboat: nothing is trusted, nothing installs, and the question isn't taken for answered
    const older = path.join(tmp("hubpk-older-"), "paperboat");
    fs.writeFileSync(
      older,
      `#!/bin/sh
printf '%s\\n' "$*" >> "${said}"
case "$1" in
  hub) echo '{"error":"no command","msg":"paperboat.msg.no-command-in-group"}'; exit 2 ;;
  *) exec "${bin}" "$@" ;;
esac
`,
      { mode: 0o755 },
    );
    process.env.PAPERBOAT_BIN = older;
    const file = fs.readFileSync(path.join(process.env.PAPERBOAT_HOME!, "trusted-hubs.json"), "utf8");
    for (const [url, body] of [
      ["/api/hub/trust", { trusted: true }],
      ["/api/hub/packages/answer", { install: ["mytools"], trust: true, asked }],
    ] as const) {
      const r = await post(url, body);
      assert.equal(r.status, 501, url);
      assert.equal(r.json.error, "Trusting a hub needs Paperboat 0.17.0 or newer");
    }
    assert.ok(!words().slice(heard.length).includes("package install"), "nothing installed");
    assert.equal(fs.readFileSync(path.join(process.env.PAPERBOAT_HOME!, "trusted-hubs.json"), "utf8"), file);

    // and with one that has it
    process.env.PAPERBOAT_BIN = bin;
    assert.deepEqual((await post("/api/hub/trust", { trusted: true })).json, { trusted: true });
    assert.ok(words().includes(`hub trust ${dir} --json`), "Paperboat trusts it");
    assert.deepEqual((await post("/api/hub/trust", { trusted: false })).json, { trusted: false });
    assert.deepEqual(trustedHubs(), before);
  } finally {
    process.env.PAPERBOAT_BIN = bin;
    server.close();
  }
});

test("reopen: package install --reopen --dry-run falls back on older Paperboat, and /api/apps/reopen validates inputs", async () => {
  const dir = tmp("hubpk-reopen-"),
    cliDir = tmp("hubpk-reopen-bin-"),
    oldFlag = path.join(cliDir, "old"),
    log = path.join(cliDir, "said"),
    reopenCli = path.join(cliDir, "paperboat");
  fs.mkdirSync(path.join(dir, ".paperboat"));
  fs.writeFileSync(path.join(dir, ".paperboat", "hub.toml"), 'id = "h_reopen"\nname = "Reopen"\nschema = 3\n');
  fs.writeFileSync(
    reopenCli,
    `#!/bin/sh
printf '%s\\n' "$*" >> "${log}"
case "$1 $2" in
  "app update"|"app install")
    if [ -e "${oldFlag}" ]; then echo '{"msg":"paperboat.msg.unknown-flag","error":"unknown flag --reopen"}'; exit 2; fi
    case " $* " in
      *" --dry-run "*) echo '{"app":"malachite","ends":[{"kind":"people","words":"2 people are in Lab; what runs there ends"}]}' ;;
      *) echo '{"handed":true}' ;;
    esac ;;
  "package install")
    case " $* " in
      *" --dry-run "*)
        case " $* " in
          *" --reopen "*)
            if [ -e "${oldFlag}" ]; then echo '{"msg":"paperboat.msg.unknown-flag","error":"unknown flag --reopen"}'; exit 2; fi
            echo '{"app_updates":[{"app":"malachite","label":"Malachite","from":"0.22.1","to":"0.99.0"}],"ends":[{"kind":"people","words":"2 people are in Lab; what runs there ends"}]}' ;;
          *) echo '{"app_updates":[{"app":"malachite","label":"Malachite","from":"0.22.1","to":"0.99.0"}]}' ;;
        esac ;;
      *) echo '{"handed":true}' ;;
    esac ;;
  *) echo '{}' ;;
esac
`,
    { mode: 0o755 },
  );
  process.env.PAPERBOAT_BIN = reopenCli;
  const { server } = serve(dir, 0, new Control(path.join(dir, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const at = `http://127.0.0.1:${(server.address() as import("node:net").AddressInfo).port}`;
  const post = (url: string, body: object) =>
    fetch(`${at}${url}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: at },
      body: JSON.stringify(body),
    }).then(async (r) => ({ status: r.status, json: await r.json() }));
  try {
    const dry = await post("/api/apps/reopen", { action: "update", app: "malachite", dry: true });
    assert.equal(dry.status, 200);
    assert.equal(dry.json.ends.length, 1);
    const ran = await post("/api/apps/reopen", { action: "update", app: "malachite", example: "malachite/tank" });
    assert.equal(ran.status, 200);
    assert.equal(ran.json.handed, true);
    assert.equal((await post("/api/apps/reopen", { action: "remove", app: "malachite" })).status, 400);
    assert.equal((await post("/api/apps/reopen", { action: "update", app: "--bad" })).status, 400);
    assert.equal(
      (await post("/api/apps/reopen", { action: "update", app: "malachite", example: "--bad" })).status,
      400,
    );
    const plan = await post("/api/hub/packages/install", {
      package: "control",
      version: "0.3.1",
      dry: true,
      reopen: true,
    });
    assert.equal(plan.status, 200);
    assert.equal(plan.json.ends.length, 1);
    const inst = await post("/api/hub/packages/install", {
      package: "control",
      version: "0.3.1",
      reopen: true,
    });
    assert.equal(inst.status, 200);

    // older Paperboat: app/reopen fails 502, package install dry-run retries without --reopen
    fs.writeFileSync(oldFlag, "");
    assert.equal((await post("/api/apps/reopen", { action: "update", app: "malachite", dry: true })).status, 502);
    const oldPlan = await post("/api/hub/packages/install", {
      package: "control",
      version: "0.3.1",
      dry: true,
      reopen: true,
    });
    assert.equal(oldPlan.status, 200);
    assert.equal(oldPlan.json.app_updates.length, 1);
    assert.equal("ends" in oldPlan.json, false);

    const lines = fs
      .readFileSync(log, "utf8")
      .trim()
      .split("\n")
      .filter((l) => l.startsWith("app ") || l.startsWith("package "));
    assert.deepEqual(lines, [
      "app update malachite --reopen --dry-run --json",
      "app update malachite --reopen --example malachite/tank --json",
      "package install control@0.3.1 --reopen --dry-run --json",
      "package install control@0.3.1 --reopen --json",
      "app update malachite --reopen --dry-run --json",
      "package install control@0.3.1 --reopen --dry-run --json",
      "package install control@0.3.1 --dry-run --json",
    ]);
  } finally {
    process.env.PAPERBOAT_BIN = bin;
    server.close();
  }
});
