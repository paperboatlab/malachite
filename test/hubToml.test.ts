// A hub's `[packages]` changed from Settings › Hub › Packages:
// Add to this hub… writes `name = "^<version>"`, × takes an entry off. As text, so the rest of hub.toml stays as it
// was; a [packages] written in a form this doesn't edit is refused, never half changed. And a settings change (the
// hub's name, its author) keeps the file's tables: it used to write the top-level keys only, and [packages] went.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { packagesIn, withoutPackage, withPackage, withSetting } from "../server/hubToml.ts";
import { serve } from "../server/main.ts";
import { makeHub, tempDir } from "./browser.ts";

const HEAD = 'id = "h1"\nname = "Pump study"\nschema = 3\n';

test("Add to this hub: a new [packages] table at the end, or the entry in the one there, the rest as it was", () => {
  const added = withPackage(HEAD, "control", '"^0.3.1"');
  assert.equal(added, HEAD + '\n[packages]\ncontrol = "^0.3.1"\n');
  assert.deepEqual(packagesIn(added), { control: '"^0.3.1"' });

  const there =
    HEAD + '\n[packages]\n# what the hub wants\nmytools = { path = "packages/mytools" }\n\n[other]\nkeep = 1\n';
  const two = withPackage(there, "control", '"^0.3.1"');
  assert.equal(
    two,
    HEAD +
      '\n[packages]\n# what the hub wants\nmytools = { path = "packages/mytools" }\ncontrol = "^0.3.1"\n\n[other]\nkeep = 1\n',
  );
  assert.deepEqual(packagesIn(two), { mytools: '{ path = "packages/mytools" }', control: '"^0.3.1"' });
  // one there already: its value replaced, in its place
  assert.equal(withPackage(two, "control", '"^0.4.0"'), two.replace('"^0.3.1"', '"^0.4.0"'));
});

test("× takes an entry off: only its line; the table stays, as do its comments", () => {
  const there =
    HEAD +
    '\n[packages]\n# what the hub wants\nmytools = { path = "packages/mytools" }\n"control" = "^0.3.1"  # added here\n';
  assert.equal(
    withoutPackage(there, "control"),
    HEAD + '\n[packages]\n# what the hub wants\nmytools = { path = "packages/mytools" }\n',
  );
  assert.equal(withoutPackage(there, "nothing"), null, "not there: nothing to take off");
});

test("a [packages] written in a form this doesn't edit is refused, not half changed", () => {
  for (const text of [
    HEAD + 'packages = { control = "^0.3" }\n',
    HEAD + 'packages.control = "^0.3"\n',
    HEAD + '[packages.control]\nversion = "^0.3"\n',
    HEAD + '[packages]\nmytools = { path = "packages/mytools",\n  extra = 1 }\n',
  ])
    assert.throws(
      () => withPackage(text, "x", '"^1.0.0"'),
      /hub\.toml's \[packages\] is written in a way Malachite doesn't change/,
      text,
    );
});

test("a settings change keeps hub.toml's tables: renaming the hub never drops its [packages]", () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "malachite-hubtoml-")));
  try {
    fs.mkdirSync(path.join(root, ".paperboat"));
    const file = path.join(root, ".paperboat", "hub.toml");
    fs.writeFileSync(file, HEAD + '\n[packages]\nmytools = { path = "packages/mytools" }\n');
    const hub = new Hub(root);
    hub.set("name", "Pump study 2");
    const text = fs.readFileSync(file, "utf8");
    assert.match(text, /^name = "Pump study 2"$/m);
    assert.deepEqual(packagesIn(text), { mytools: '{ path = "packages/mytools" }' });
    hub.setPackage("control", '"^0.3.1"');
    hub.set("author", "Mara Lind");
    assert.deepEqual(packagesIn(fs.readFileSync(file, "utf8")), {
      mytools: '{ path = "packages/mytools" }',
      control: '"^0.3.1"',
    });
    assert.equal(hub.setPackage("control", null), true);
    assert.equal(hub.setPackage("control", null), false);
    assert.deepEqual(packagesIn(fs.readFileSync(file, "utf8")), { mytools: '{ path = "packages/mytools" }' });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("a setting is changed in its own line, and the rest of hub.toml stays as written", () => {
  const text =
    '# the lab\'s hub\r\nid = "h1"\nname = "Pump study"  # since May\ncolour = "blue"\n\n[packages]\nname = "^1.0"\n';
  assert.equal(withSetting(text, "name", "Rig 2"), text.replace('"Pump study"', '"Rig 2"'));
  // one that isn't there: behind the last setting, before the tables
  assert.equal(withSetting(text, "keep", "1y"), text.replace('"blue"\n', '"blue"\nkeep = "1y"\n'));
  assert.equal(withSetting("", "keep", "1y"), 'keep = "1y"\n');
  // a # is read back as one, not as a comment
  assert.equal(withSetting('name = "a"\n', "name", "Lab # 2"), 'name = "Lab \\u0023 2"\n');
  // there twice: the one that is read
  assert.equal(withSetting('name = "a"\nname = "b"\n', "name", "c"), 'name = "a"\nname = "c"\n');
});

test("a setting changed outside while the hub is open is kept, with one that Malachite doesn't know, and shows", async () => {
  const tmp = tempDir("mlc-outside-"),
    root = makeHub(path.join(tmp, "hub"), { id: "h_outside", name: "Furuta Lab" }),
    file = path.join(root, ".paperboat", "hub.toml"),
    home = process.env.PAPERBOAT_HOME;
  fs.writeFileSync(path.join(root, "a.md"), "# A\n");
  fs.writeFileSync(path.join(root, "a.old"), "x\n");
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  const { server } = serve(root, 0, new Control(path.join(tmp, "none.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`,
    headers = { origin: base, "content-type": "application/json" },
    ask = async (url: string, body?: object) =>
      (await fetch(base + url, { headers, ...(body && { method: "POST", body: JSON.stringify(body) }) })).json(),
    files = async () => ((await ask("/api/index")) as { path: string }[]).map((i) => i.path);
  try {
    assert.deepEqual(await files(), ["a.md", "a.old"]);
    // as `paperboat hub config` writes it: its line, in the file as it is
    const outside = withSetting(withSetting(fs.readFileSync(file, "utf8"), "name", "Lab # 2"), "ignore", "*.old");
    fs.writeFileSync(file, `colour = "blue"\n${outside}`);
    const hub = await ask("/api/hub/config", { key: "keep", value: "1y" });
    assert.deepEqual([hub.name, hub.ignore, hub.keep], ["Lab # 2", "*.old", "1y"]);
    assert.deepEqual(await files(), ["a.md"], "the files as the new ignore has them");
    assert.equal(fs.readFileSync(file, "utf8"), withSetting(`colour = "blue"\n${outside}`, "keep", "1y"));
    // and the page has what the file says now, also with no change of its own
    fs.writeFileSync(file, withSetting(fs.readFileSync(file, "utf8"), "name", "Furuta Lab"));
    assert.equal((await ask("/api/hub")).name, "Furuta Lab");
    // a file that can't be read just now: as it was
    fs.writeFileSync(file, "");
    assert.equal((await ask("/api/hub")).name, "Furuta Lab");
    // a hub made in a folder with a # in its name has that name when it opens again
    const other = path.join(tmp, "Rig # 3");
    fs.mkdirSync(other);
    assert.deepEqual([new Hub(other).name, new Hub(other).name], ["Rig # 3", "Rig # 3"]);
  } finally {
    server.closeAllConnections();
    server.close();
    process.env.PAPERBOAT_HOME = home;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
