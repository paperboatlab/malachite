// The hubs this machine knows, as Malachite reads the list (server/knownHubs.ts). `paperboat hub` writes it: the commands
// and their tests are Paperboat's.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { defaultFolder, infos, isConflictCopy, placeOf } from "../server/knownHubs.ts";
import { listHub, makeHub, tempDir } from "./browser.ts";

const tmp = tempDir("pbhome-"),
  home = path.join(tmp, "data");
const was = { ...process.env };
before(() => {
  Object.assign(process.env, { PAPERBOAT_HOME: home, HOME: tmp });
});
after(() => {
  process.env = was;
  fs.rmSync(tmp, { recursive: true, force: true });
});
const lab = (id: string, dir: string) => {
  listHub(home, id, makeHub(path.join(tmp, dir), { id, name: path.basename(dir) }));
  return path.join(tmp, dir);
};
const listed = (id: string) => infos().find((h) => h.id === id)!;

test("a path given as the name of a new hub is refused, never made under ~/Documents/paperboat", () => {
  assert.throws(() => defaultFolder(path.join(tmp, "scratch", "lab")), /a hub's name, not a folder/);
  assert.equal(defaultFolder("Furuta Lab"), path.join(tmp, "Documents", "paperboat", "Furuta Lab"));
});

test("a hub that was moved by hand is missing from its folder", () => {
  const dir = lab("h_pump", "pump");
  assert.equal(listed("h_pump").missing, undefined);
  fs.renameSync(dir, path.join(tmp, "moved-pump"));
  assert.equal(listed("h_pump").missing, true);
  assert.equal(listed("h_pump").name, "pump", "it goes by its folder's name");
});

test("the sync client is read from the folder's path; Paperboat syncs nothing itself", () => {
  const cases: [string, string][] = [
    ["/home/a/hubs/x", "local"],
    ["/home/a/Dropbox/hubs/x", "dropbox"],
    ["/home/a/Dropbox (Lab)/x", "dropbox"],
    ["/Users/a/Library/CloudStorage/Dropbox/x", "dropbox"],
    ["/home/a/OneDrive/x", "onedrive"],
    ["C:\\Users\\a\\OneDrive - Uni\\x", "onedrive"],
    ["/Users/a/Library/CloudStorage/GoogleDrive-a@b.c/My Drive/x", "google-drive"],
    ["G:\\My Drive\\x", "google-drive"],
    ["/Users/a/Library/Mobile Documents/com~apple~CloudDocs/x", "icloud"],
    ["/home/a/DropboxNotes/x", "local"],
  ];
  for (const [p, want] of cases) assert.equal(placeOf(p), want, p);
  for (const n of [
    "a (Ana's conflicted copy 2026-11-25).md",
    "a.sync-conflict-20261125-101010-ABCD.md",
    "a.md.conflict1",
  ])
    assert.ok(isConflictCopy(n), n);
  for (const n of ["a.md", "conflict.md", "a (2).md"]) assert.ok(!isConflictCopy(n), n);
});

test("a hub in Dropbox with a conflict copy says so", () => {
  const dir = lab("h_box", "Dropbox/lab");
  const copy = path.join(dir, "a (Ana's conflicted copy 2026-11-25).md");
  fs.writeFileSync(copy, "x");
  assert.equal(listed("h_box").place, "dropbox");
  assert.deepEqual(listed("h_box").conflicts, [path.basename(copy)]);
  fs.rmSync(copy);
  assert.equal(listed("h_box").conflicts, undefined);
});

test("a conflict copy of a view, in .paperboat/views, says so too", () => {
  const dir = lab("h_views", "Dropbox/viewlab");
  fs.mkdirSync(path.join(dir, ".paperboat", "views"));
  fs.writeFileSync(path.join(dir, ".paperboat", "views", "board.toml"), 'name = "Board"\n');
  fs.writeFileSync(path.join(dir, ".paperboat", "views", "board (Ana's conflicted copy 2026-11-25).toml"), "x");
  assert.deepEqual(listed("h_views").conflicts, [".paperboat/views/board (Ana's conflicted copy 2026-11-25).toml"]);
});

// a link to a folder needs a right most Windows accounts don't have
test("a views folder that is a link isn't looked into", { skip: process.platform === "win32" }, () => {
  const dir = lab("h_linked", "Dropbox/linkedlab"),
    beside = path.join(tmp, "beside-linkedlab");
  fs.mkdirSync(beside);
  fs.writeFileSync(path.join(beside, "board (Ana's conflicted copy 2026-11-25).toml"), "x");
  fs.symlinkSync(beside, path.join(dir, ".paperboat", "views"));
  assert.equal(listed("h_linked").conflicts, undefined);
});
