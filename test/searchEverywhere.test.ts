// Ctrl K's rows from everywhere, in a browser: what is not installed, with what a click does; an app that is installed; a
// single setting; the guide's pages. Paperboat's list is asked once, and again when paperboatd says that it changed. With
// a Paperboat that has no list the search is what it was. On a shared hub nothing installs and nothing of the host's is
// named. Paperboat, paperboatd and the share are stand-ins. Needs the built page (npm run build) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { launched } from "../server/hub.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";
import { carryStreams } from "./stream.ts";

const row = (id: string, more: object = {}) => ({
  id,
  kind: id.split(":")[0],
  label: id.slice(id.indexOf(":") + 1),
  description: "",
  alias: [],
  installed: false,
  from: "built-in",
  ...more,
});
const LIST = [
  row("app:malachite", { label: "Malachite", installed: true }),
  row("app:julix", { label: "Julix", description: "Notebooks.", alias: ["notebook"], installed: true }),
  row("app:articula", { label: "Articula", description: "Models.", alias: ["modelica"] }),
  row("package:control", { description: "Control blocks.", package: "control" }),
  row("block:control/kalman", { label: "Kalman filter", alias: ["observer"], package: "control" }),
];
const PLAN = {
  dry_run: true,
  ok: true,
  package: { name: "control", version: "0.3.1" },
  addons: [{ kind: "toolkit", name: "control", state: "install", handler: { label: "Simplicial toolkit" } }],
};

/** A hub with one note, and `paperboat` standing in for the real one: `cases` are its commands (a shell `case`). */
function stage(cases: string) {
  const tmp = tempDir("mlc-search-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_shared", name: "lab" }),
    bin = path.join(tmp, "paperboat"),
    said = path.join(tmp, "said");
  fs.writeFileSync(path.join(hub, "a.md"), "# Tank\n\nThe tank empties.\n");
  fs.writeFileSync(said, "");
  fs.writeFileSync(
    bin,
    `#!/bin/sh\necho "$*" >> '${said}'\ncase "$*" in\n${cases}\n  "app list --json") echo '[{"name":"malachite","label":"Malachite","installed":{},"opens":["md"]},{"name":"julix","label":"Julix","installed":{},"opens":["jl"]}]';;\n  *) echo '[]';;\nesac\n`,
    { mode: 0o755 },
  );
  const asked = () => fs.readFileSync(said, "utf8").trim().split("\n");
  return { tmp, hub, bin, asked, lists: () => asked().filter((c) => c === "list --json").length };
}
async function until(what: string, ok: () => boolean | Promise<boolean>, ms = 10_000) {
  for (const end = Date.now() + ms; !(await ok()); await new Promise((r) => setTimeout(r, 50)))
    assert.ok(Date.now() < end, `waited for ${what}`);
}
const rows = (page: Page) => page.locator(".search-row").allTextContents();
async function search(page: Page, text: string) {
  if (!(await page.locator(".search input").count())) await page.keyboard.press("ControlOrMeta+k");
  await page.locator(".search input").fill(text);
  await page.waitForTimeout(100);
  return rows(page);
}

test("Ctrl K lists what is not installed, other apps, single settings and the guide, and installs a package", {
  skip: skip || (process.platform === "win32" && "a Unix socket"),
  timeout: 90_000,
}, async () => {
  const files = tempDir("mlc-search-list-"),
    list = path.join(files, "list.json"),
    after = path.join(files, "after.json");
  fs.writeFileSync(list, JSON.stringify(LIST));
  fs.writeFileSync(after, JSON.stringify(LIST.map((r) => ("package" in r ? { ...r, installed: true } : r))));
  const s = stage(
    `  "list --json") cat '${list}';;
  "package install control --dry-run --json") echo '${JSON.stringify(PLAN)}';;
  "package install control@0.3.1 --json") cp '${after}' '${list}'; echo '{}';;
  "app open julix "*) echo '{"url":"http://127.0.0.1:9/"}';;`,
  );
  // paperboatd's place: whoever subscribes is told
  const told = new Set<net.Socket>(),
    sock = path.join(s.tmp, "control.sock");
  const daemon = net.createServer((c) => {
    c.on("error", () => {});
    c.on("close", () => told.delete(c));
    createInterface({ input: c }).on("line", (line) => {
      const m = JSON.parse(line);
      if (m.op === "subscribe") told.add(c);
      c.write(
        `${JSON.stringify({ id: m.id, ok: true, result: m.op === "ps" ? [] : { runtimes: [], instances: [] } })}\n`,
      );
    });
  });
  await new Promise<void>((up) => daemon.listen(sock, up));
  const t = await startApp(s.hub, { tmp: s.tmp, bin: s.bin, sock });
  try {
    const page = await (await t.browser.newContext()).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${t.url}?open=a.md`);
    await page.getByText("The tank empties.").waitFor();
    await until("the list", () => s.lists() === 1);
    await until("paperboatd followed", () => told.size === 1);

    assert.match((await search(page, "notebook")).join("\n"), /Julix/);
    assert.match((await search(page, "modelica")).join("\n"), /Articula/);
    await page.locator(".search-help").getByText("Opens Paperboat, where you install it").waitFor();
    assert.match((await search(page, "keep running")).join("\n"), /General/);
    assert.match((await search(page, "getting started")).join("\n"), /Getting started/);
    assert.equal(s.lists(), 1, "asked once: not on a key, nor when the search opens");

    // a block of a package: Malachite has no use for it, so it is the package that is offered
    assert.match((await search(page, "kalman"))[0], /Kalman filter.*package control/);
    await page.locator(".search-help").getByText("Installs the package control").waitFor();
    await page.keyboard.press("Enter");
    const offer = page.locator(".dialog").filter({ hasText: "control 0.3.1" });
    await offer.getByRole("button", { name: "Install", exact: true }).click();
    await offer.waitFor({ state: "detached" });
    assert.ok(s.asked().includes("package install control@0.3.1 --json"));
    await until("the list asked for again, as this page installed", () => s.lists() === 2);
    assert.ok(!(await search(page, "kalman")).some((r) => r.includes("Kalman")), "it is here now");

    // paperboatd says that the list changed
    fs.writeFileSync(list, JSON.stringify(LIST));
    for (const c of told) c.write(`${JSON.stringify({ event: "list.changed" })}\n`);
    await until("the list asked for once more", () => s.lists() === 3);
    await until("the block again", async () => (await search(page, "kalman")).some((r) => r.includes("Kalman")));

    // another app, on this hub
    await search(page, "julix");
    await page.locator(".search-row").filter({ hasText: "Julix" }).first().click();
    await until("the app asked for", () => s.asked().includes(`app open julix ${s.hub} --no-open --json`));
    assert.deepEqual(errors, []);
  } finally {
    await t.close();
    daemon.close();
    for (const c of told) c.destroy();
    fs.rmSync(files, { recursive: true });
  }
});

test("with a Paperboat that has no list, the search is what it was", { skip, timeout: 60_000 }, async () => {
  const s = stage(
    `  "list --json") echo '{"error": "no command (list) · paperboat help lists them", "msg": "paperboat.msg.no-command"}'; exit 2;;`,
  );
  const t = await startApp(s.hub, { tmp: s.tmp, bin: s.bin });
  try {
    const page = await (await t.browser.newContext()).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${t.url}?open=a.md`);
    await page.getByText("The tank empties.").waitFor();
    await until("the list asked for", () => s.lists() > 0);
    assert.match((await search(page, "tank")).join("\n"), /Tank/);
    await search(page, "install");
    assert.equal(await page.getByText("Not installed", { exact: true }).count(), 0);
    assert.equal(await page.locator(".toast").count(), 0, "nothing is said of it");
    assert.deepEqual(errors, []);
  } finally {
    await t.close();
  }
});

// a guest may edit a hub, and only look at a shared example: neither installs, nor finds what the host has
for (const access of ["edit", "look"] as const)
  test(`a guest who may ${access === "edit" ? "edit" : "only look"} finds nothing to install and nothing of the host's`, {
    skip,
    timeout: 60_000,
  }, async () => {
    const secret = row("package:thesis-secret", { installed: true, package: "thesis-secret" });
    const s = stage(`  "list --json") echo '${JSON.stringify([secret])}';;`);
    const key = "x".repeat(48);
    process.env.PAPERBOAT_GATEWAY_TOKEN = key;
    if (access === "look") launched(s.hub, { PAPERBOAT_EXAMPLE: "malachite/lab" });
    const t = await startApp(s.hub, { tmp: s.tmp, bin: s.bin }).finally(() => {
      delete process.env.PAPERBOAT_GATEWAY_TOKEN;
      launched(null);
    });
    const asGuest = {
      "x-paperboat-gateway": key,
      "x-paperboat-hub-id": "h_shared",
      "x-paperboat-base": "/h/h_shared/malachite",
      "x-paperboat-person-id": "ada",
      "x-paperboat-person-name": "Ada",
      "x-paperboat-person-color": "1",
      "x-paperboat-session-id": "guest1",
    };
    try {
      for (const [method, at] of [
        ["GET", "list"],
        ["POST", "apps/page"],
        ["POST", "launcher"],
        ["POST", "examples/install"],
      ]) {
        const r = await fetch(`${t.url}api/${at}`, {
          method,
          headers: { ...asGuest, "content-type": "application/json", origin: new URL(t.url).origin },
          body: method === "POST" ? JSON.stringify({ app: "julix", page: "apps", package: "control" }) : undefined,
        });
        assert.equal(r.status, 403, at);
      }
      const page = await (await t.browser.newContext()).newPage();
      await carryStreams(page, (url) => url.replace("/h/h_shared/malachite/", "/"), asGuest);
      let listed = 0;
      await page.route("**/*", (route) => {
        const request = route.request(),
          url = new URL(request.url());
        // a share that told more than it must would still get no row
        if (url.pathname === "/h/h_shared/api/launcher/list")
          return (listed++, route.fulfill({ json: { rows: [...LIST, secret] } }));
        url.pathname = url.pathname.replace(/^\/h\/h_shared\/malachite(?=\/)/, "");
        return route.continue({ url: url.href, headers: { ...request.headers(), ...asGuest } });
      });
      await page.goto(`${t.url}h/h_shared/malachite/?open=a.md`);
      await page.getByText("The tank empties.").waitFor();
      await until("the guest's own list", () => listed > 0);
      for (const word of ["kalman", "control", "articula", "julix", "thesis", "install"]) {
        await search(page, word);
        // the guide's own pages are a guest's too, and a heading there names Articula
        const found = await page.locator('.search-row:not([id*="guide:"])').allTextContents();
        assert.ok(!found.some((r) => /Kalman|package control|Articula|Julix|thesis/.test(r)), `${word}: ${found}`);
        assert.equal(await page.getByText("Not installed", { exact: true }).count(), 0, word);
      }
      // what is a guest's as well: a setting, a page of the guide
      assert.match((await search(page, "getting started")).join("\n"), /Getting started/);
      assert.match((await search(page, "text size")).join("\n"), /Interface scale/);
      assert.equal(s.lists(), 0, "the host's own list is never asked for a guest");
    } finally {
      await t.close();
    }
  });

test("a tag opens Views with its notes, and a note is found by its file's name", {
  skip,
  timeout: 60_000,
}, async () => {
  const s = stage("");
  fs.writeFileSync(path.join(s.hub, "run-4.md"), "---\ntitle: Balance test\ntags: [rig]\n---\n\nUpright for 40 s.\n");
  const t = await startApp(s.hub, { tmp: s.tmp, bin: s.bin });
  try {
    const page = await (await t.browser.newContext()).newPage();
    await page.goto(`${t.url}?open=a.md`);
    await page.getByText("The tank empties.").waitFor();
    for (const name of ["run-4", "run-4.md"]) assert.match((await search(page, name))[0], /^Balance test/, name);
    await search(page, "#rig");
    await page.keyboard.press("Enter");
    await page.locator(".chip.set", { hasText: "rig" }).waitFor();
    assert.deepEqual(await page.locator(".ic2 b").allTextContents(), ["Balance test"]);
    assert.equal(fs.existsSync(path.join(s.hub, ".paperboat", "views")), false, "no view is written");
  } finally {
    await t.close();
  }
});
