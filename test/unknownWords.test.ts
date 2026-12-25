// `malachite` serves one hub folder. Words or options it doesn't know are refused with a message, and nothing is made
// or left running: `malachite export <hub> <folder>` once served on until it was ended (malachite#772).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { makeHub, tempDir } from "./browser.ts";

const main = fileURLToPath(new URL("../server/main.ts", import.meta.url));

test("words and options malachite doesn't know are refused, and no folder is made", () => {
  const tmp = tempDir("mlc-words-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_words", name: "Furuta Lab" }),
    cwd = path.join(tmp, "cwd"),
    home = path.join(tmp, "home");
  fs.mkdirSync(cwd);
  try {
    for (const words of [["export", hub, path.join(tmp, "site")], ["--verison"], [hub, "--verbose"]]) {
      const ran = spawnSync(process.execPath, [main, ...words, "--port", "0"], {
        cwd,
        env: { ...process.env, PAPERBOAT_HOME: home, XDG_CONFIG_HOME: home },
        encoding: "utf8",
        timeout: 20_000, // served, it would run until ended
      });
      assert.equal(ran.status, 2, `${words.join(" ")}: ${ran.stdout}${ran.stderr}`);
      assert.match(ran.stderr, /^malachite: .+ is not a command or an option · malachite --help lists them$/m);
    }
    assert.deepEqual(fs.readdirSync(cwd), []);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a hub command that isn't Malachite's is answered with Malachite's own, as commands.toml has them", () => {
  const home = tempDir("mlc-verbs-");
  try {
    const ran = spawnSync(process.execPath, [main.replace(/main\.ts$/, "cli.ts"), "hub", "show"], {
      env: { ...process.env, PAPERBOAT_HOME: home },
      encoding: "utf8",
    });
    assert.equal(ran.status, 2);
    assert.match(
      ran.stderr,
      /: show is not one of Malachite's hub commands \(site, trust, untrust\) · paperboat help /,
    );
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});
