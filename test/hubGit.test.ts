// A hub's history is made without the settings of any repository in or around the hub: the hub's own `.git` (a user's
// repository) and one in a folder of the hub. Every setting here that names a program names `mark.sh`, which makes the
// empty file `ran` in the test's folder; a plain `git` command shows that the setting is live, and then opening the hub,
// a save, a compare and a restore must leave no `ran`.
import "./ownFolders.ts";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Control } from "../server/control.ts";
import { History } from "../server/history.ts";
import { Hub } from "../server/hub.ts";
import { serve } from "../server/main.ts";

const skip = process.platform === "win32" ? "shell scripts stand in for the programs a setting names" : false;
const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "malachite-git-")));
process.env.PAPERBOAT_HOME = tmp();

const write = (file: string, text: string, mode?: number) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, { mode });
};

/** `git` as the person runs it in `cwd`, without the settings of the machine that runs the tests. */
function git(cwd: string, ...args: string[]): string {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const k of Object.keys(env)) if (k.startsWith("GIT_")) delete env[k];
  return execFileSync("git", ["-c", "user.name=u", "-c", "user.email=u@example.com", ...args], {
    cwd,
    env: { ...env, GIT_CONFIG_NOSYSTEM: "1" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
}

let n = 0;
/** A test's own folder with a hub in it (a note, and one in `sub/`) and the program the settings name. */
function lab() {
  const dir = tmp(),
    root = path.join(dir, "hub"),
    ran = path.join(dir, "ran"),
    mark = path.join(dir, "mark.sh");
  write(mark, `#!/bin/sh\n: > '${ran}'\ncat 2>/dev/null\n`, 0o755);
  write(path.join(root, ".paperboat", "hub.toml"), `schema = 3\nid = "h_git${process.pid}_${++n}"\nname = "Lab"\n`);
  write(path.join(root, "n.md"), "one\n");
  write(path.join(root, "sub", "s.md"), "one\n");
  return { dir, root, ran, mark };
}
type Lab = ReturnType<typeof lab>;
type Case = Lab & { repo: string };

const repository = (repo: string, ...init: string[]) => {
  git(repo, "init", "-q", "-b", "main", ...init);
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "one");
};
const set = (c: Case, key: string, value = c.mark) => git(c.repo, "config", key, value);
const attributes = (c: Case, line: string) => write(path.join(c.repo, ".gitattributes"), `${line}\n`);
const touch = (c: Case) => fs.appendFileSync(path.join(c.repo, c.repo === c.root ? "n.md" : "s.md"), "more\n");

const HOOKS = [
  "pre-commit",
  "prepare-commit-msg",
  "commit-msg",
  "post-commit",
  "post-index-change",
  "reference-transaction",
  "pre-auto-gc",
  "post-checkout",
  "post-merge",
  "post-rewrite",
  "pre-push",
];
const hooks = (folder: string, mark: string) => {
  for (const h of HOOKS) write(path.join(folder, h), `#!/bin/sh\nexec '${mark}'\n`, 0o755);
};

/** Each setting: how the repository is made (`init`), what it is given, and the plain `git` that shows it runs. */
const SETTINGS: { name: string; init?: (c: Case) => void; give: (c: Case) => void; shows: (c: Case) => void }[] = [
  {
    name: "a file system monitor",
    give: (c) => set(c, "core.fsmonitor"),
    shows: (c) => git(c.repo, "status"),
  },
  {
    name: "hooks",
    give: (c) => {
      hooks(path.join(c.repo, ".git", "hooks"), c.mark);
      hooks(path.join(c.dir, "hooks"), c.mark);
      set(c, "core.hooksPath", path.join(c.dir, "hooks"));
    },
    shows: (c) => git(c.repo, "commit", "-q", "--allow-empty", "-m", "two"),
  },
  {
    name: "a clean filter",
    give: (c) => {
      set(c, "filter.x.clean");
      attributes(c, "*.md filter=x");
    },
    shows: (c) => {
      touch(c);
      git(c.repo, "add", "-A");
    },
  },
  {
    name: "a smudge filter",
    give: (c) => {
      set(c, "filter.x.smudge");
      attributes(c, "*.md filter=x");
    },
    shows: (c) => {
      const file = c.repo === c.root ? "n.md" : "s.md";
      fs.rmSync(path.join(c.repo, file));
      git(c.repo, "checkout", "--", file);
    },
  },
  {
    name: "a process filter",
    give: (c) => {
      set(c, "filter.x.process");
      attributes(c, "*.md filter=x");
    },
    shows: (c) => {
      touch(c);
      assert.doesNotThrow(() => {
        try {
          git(c.repo, "add", "-A");
        } catch {
          /* the program does not speak the protocol */
        }
      });
    },
  },
  {
    name: "a text conversion",
    give: (c) => {
      set(c, "diff.x.textconv");
      attributes(c, "*.md diff=x");
    },
    shows: (c) => {
      touch(c);
      git(c.repo, "diff");
    },
  },
  {
    name: "an external diff",
    give: (c) => {
      set(c, "diff.external");
      set(c, "diff.y.command");
      attributes(c, "*.toml diff=y");
    },
    shows: (c) => {
      touch(c);
      git(c.repo, "diff");
    },
  },
  {
    name: "a pager",
    give: (c) => {
      for (const key of ["core.pager", "pager.log", "pager.diff", "pager.status", "pager.commit"]) set(c, key);
    },
    // git starts a pager only on a terminal: `git var` says which program it would start there
    shows: (c) => execFileSync("sh", ["-c", git(c.repo, "var", "GIT_PAGER").trim()]),
  },
  {
    name: "aliases",
    give: (c) => {
      for (const a of ["st", "add", "status", "commit", "log", "diff", "init", "ls-files", "cat-file", "rev-parse"])
        set(c, `alias.${a}`, `!'${c.mark}'`);
    },
    shows: (c) => git(c.repo, "st"),
  },
  {
    name: "included files",
    give: (c) => {
      write(path.join(c.root, "more.cfg"), `[core]\n\tfsmonitor = ${c.mark}\n\thooksPath = ${c.dir}\n`);
      const file = path.relative(path.join(c.repo, ".git"), path.join(c.root, "more.cfg"));
      set(c, "include.path", file);
      set(c, "includeIf.gitdir:**.path", file);
    },
    shows: (c) => git(c.repo, "status"),
  },
  {
    name: "a work tree set elsewhere",
    give: (c) => {
      write(path.join(c.dir, "elsewhere", "elsewhere.md"), "not the hub's\n");
      set(c, "core.worktree", path.join(c.dir, "elsewhere"));
      set(c, "core.fsmonitor");
    },
    shows: (c) => git(c.repo, "status"),
  },
  {
    name: "a .git that is a file",
    init: (c) => repository(c.repo, `--separate-git-dir=${path.join(c.dir, "apart.git")}`),
    give: (c) => {
      assert.ok(fs.statSync(path.join(c.repo, ".git")).isFile());
      set(c, "core.fsmonitor");
    },
    shows: (c) => git(c.repo, "status"),
  },
  {
    name: "a submodule",
    init: (c) => {
      const source = path.join(c.dir, "source");
      write(path.join(source, "i.md"), "one\n");
      repository(source);
      repository(c.repo);
      git(c.repo, "-c", "protocol.file.allow=always", "submodule", "add", "-q", source, "inner");
      git(c.repo, "commit", "-q", "-m", "inner");
    },
    give: (c) => {
      git(path.join(c.repo, "inner"), "config", "core.fsmonitor", c.mark);
      set(c, "diff.submodule", "diff");
      set(c, "submodule.recurse", "true");
      set(c, "status.submoduleSummary", "true");
      git(c.repo, "config", "-f", ".gitmodules", "submodule.inner.ignore", "none");
    },
    shows: (c) => git(c.repo, "status"),
  },
];

/** Opening the hub as the app does, a save, a compare and a restore, with no program run at any of them. Returns the
 *  history and the first version. */
async function walk(l: Lab) {
  const none = (at: string) => assert.ok(!fs.existsSync(l.ran), `no program runs at ${at}`);
  const open = () => {
    const h = new History(new Hub(l.root));
    h.merge();
    h.save(h.versions(".", 1).length ? "Changes while Malachite was closed" : undefined);
    h.pack();
    return h;
  };
  open();
  none("the first opening");
  const h = open();
  none("the next opening");
  const first = h.versions()[0].id;
  fs.appendFileSync(path.join(l.root, "n.md"), "two\n");
  fs.appendFileSync(path.join(l.root, "sub", "s.md"), "two\n");
  h.changed();
  assert.ok(h.save(), "a version");
  none("a save");
  const files = await h.diffSummary(first);
  await h.show(first, "n.md");
  h.versions("n.md");
  h.renames();
  h.hasVersion("n.md", "one\n");
  none("a compare");
  fs.appendFileSync(path.join(l.root, "n.md"), "three\n");
  h.restore(first, "n.md");
  none("a restore of a file");
  h.restore(first);
  none("a restore of the hub");
  assert.equal(fs.readFileSync(path.join(l.root, "n.md"), "utf8"), "one\n", "the version's bytes");
  return { h, first, files: files.map((f) => f.path) };
}

for (const s of SETTINGS)
  for (const place of ["the hub's own repository", "a repository in the hub"])
    test(`${s.name}, in ${place}: not used by the history`, { skip }, async () => {
      const l = lab(),
        nested = place === "a repository in the hub",
        c = { ...l, repo: nested ? path.join(l.root, "sub") : l.root };
      (s.init ?? ((x) => repository(x.repo)))(c);
      s.give(c);
      fs.rmSync(l.ran, { force: true });
      s.shows(c);
      assert.ok(fs.existsSync(l.ran), "the setting is live: a plain git runs the program");
      fs.rmSync(l.ran);
      // the file the control changed or staged is the hub's as it now is
      write(path.join(l.root, "n.md"), "one\n");
      write(path.join(l.root, "sub", "s.md"), "one\n");
      const { h, first, files } = await walk(l);
      assert.equal(await h.show(first, "n.md"), "one\n");
      // a repository of its own keeps its files to itself; the hub's own repository changes nothing of what is kept
      assert.equal(await h.show(first, "sub/s.md"), nested ? null : "one\n");
      assert.deepEqual(files, nested ? ["n.md"] : ["n.md", "sub/s.md"]);
      assert.equal(await h.show(first, "elsewhere.md"), null);
    });

/** `HOME` with a `.gitconfig` of these lines, for the time of `run`. */
async function withOwnSettings(config: string, run: () => Promise<void>) {
  const was = process.env.HOME,
    home = tmp();
  write(path.join(home, ".gitconfig"), config);
  process.env.HOME = home;
  try {
    await run();
  } finally {
    process.env.HOME = was;
  }
}

test("a filter of the person's own, picked by the hub's attributes: not used by the history", { skip }, async () => {
  const l = lab();
  attributes({ ...l, repo: l.root }, "*.md filter=x diff=x");
  attributes({ ...l, repo: path.join(l.root, "sub") }, "*.md filter=x");
  const config = `[filter "x"]\n\tclean = ${l.mark}\n\tsmudge = ${l.mark}\n[diff "x"]\n\ttextconv = ${l.mark}\n`;
  await withOwnSettings(config, async () => {
    const plain = path.join(l.dir, "plain");
    write(path.join(plain, "a.md"), "a\n");
    write(path.join(plain, ".gitattributes"), "*.md filter=x\n");
    repository(plain);
    assert.ok(fs.existsSync(l.ran), "the setting is live");
    fs.rmSync(l.ran);
    await walk(l);
  });
});

test("the person's own settings that name a path in the folder: none runs from the hub", { skip }, async () => {
  const l = lab();
  hooks(path.join(l.root, ".hooks"), l.mark);
  write(path.join(l.root, ".monitor"), `#!/bin/sh\nexec '${l.mark}'\n`, 0o755);
  const config = "[core]\n\thooksPath = .hooks\n\tfsmonitor = ./.monitor\n[commit]\n\tgpgSign = true\n";
  await withOwnSettings(`${config}[gpg]\n\tprogram = ${l.mark}\n`, async () => {
    await walk(l);
  });
});

test("no GIT_ variable of the environment decides anything", { skip }, async () => {
  const l = lab(),
    away = path.join(l.dir, "away");
  write(path.join(away, "hooks", "post-commit"), `#!/bin/sh\nexec '${l.mark}'\n`, 0o755);
  const vars = {
    GIT_DIR: away,
    GIT_WORK_TREE: away,
    GIT_INDEX_FILE: path.join(away, "index"),
    GIT_OBJECT_DIRECTORY: path.join(away, "objects"),
    GIT_EXTERNAL_DIFF: l.mark,
    GIT_PAGER: l.mark,
    GIT_EXEC_PATH: away,
    GIT_TEMPLATE_DIR: away,
    GIT_CONFIG_PARAMETERS: `'core.fsmonitor'='${l.mark}'`,
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "core.hooksPath",
    GIT_CONFIG_VALUE_0: path.join(away, "hooks"),
    GIT_AUTHOR_DATE: "2001-01-01T00:00:00Z",
  };
  Object.assign(process.env, vars);
  try {
    const { h } = await walk(l);
    assert.ok(h.versions().every((v) => !v.time.startsWith("2001")));
    assert.ok(!fs.existsSync(path.join(away, "HEAD")), "nothing is made where the variables point");
  } finally {
    for (const k of Object.keys(vars)) delete process.env[k];
  }
});

test("the git that runs is never one in the hub, nor one a relative part of PATH finds there", { skip }, async () => {
  const l = lab();
  for (const f of ["git", "bin/git"]) write(path.join(l.root, f), `#!/bin/sh\nexec '${l.mark}'\n`, 0o755);
  fs.symlinkSync(path.join(l.root, "bin"), path.join(l.dir, "into-the-hub"));
  const was = process.env.PATH,
    cwd = process.cwd();
  process.env.PATH = [".", "bin", path.join(l.root, "bin"), path.join(l.dir, "into-the-hub"), was].join(path.delimiter);
  process.chdir(l.root);
  try {
    const { h } = await walk(l);
    assert.ok(h.ok);
  } finally {
    process.chdir(cwd);
    process.env.PATH = was;
  }
});

test("what is in place of a bundle is not read as a repository", { skip }, () => {
  const l = lab(),
    history = path.join(l.root, ".paperboat", "history"),
    other = path.join(l.dir, "other");
  write(path.join(other, "o.md"), "o\n");
  repository(other);
  fs.cpSync(path.join(other, ".git"), path.join(history, "folder.bundle"), { recursive: true });
  write(path.join(history, "file.bundle"), `gitdir: ${path.join(other, ".git")}\n`);
  const h = new History(new Hub(l.root));
  assert.deepEqual(h.merge(), []);
  assert.equal(h.versions().length, 0);
});

/** The history of a hub as Malachite 0.14 made it: `git add -A` with the hub as the work tree. */
function madeBefore(l: Lab) {
  const hub = new Hub(l.root),
    gitDir = path.join(process.env.PAPERBOAT_HOME!, "hubs", hub.id, "git");
  const old = (...args: string[]) =>
    git(l.root, "-c", "core.autocrlf=false", `--git-dir=${gitDir}`, `--work-tree=${l.root}`, ...args);
  fs.mkdirSync(gitDir, { recursive: true });
  old("init", "-q", "-b", "main");
  write(path.join(gitDir, "info", "exclude"), ".*\n!/.paperboat/\n/.paperboat/*\n!/.paperboat/hub.toml\n*.tmp\n");
  const save = (what: string) => {
    old("add", "--ignore-errors", "-A");
    old("commit", "-q", "--no-verify", "-m", what);
  };
  return { hub, gitDir, old, save };
}

test("a history from before stays readable, nothing is recorded twice, and it covers the same files", async () => {
  const l = lab(),
    linked = path.join(l.root, "linked"),
    at = (f: string) => path.join(l.root, f);
  write(path.join(linked, "x.md"), "x\n");
  repository(linked);
  const before = madeBefore(l);
  before.save("one"); // a link to linked's commit, and the files of sub/
  repository(path.join(l.root, "sub")); // sub/ gets a repository of its own after its files were recorded
  fs.appendFileSync(at("sub/s.md"), "two\n");
  before.save("two");
  const ids = before.old("log", "--format=%h", "--abbrev=12").trim().split("\n");
  const link = before.old("ls-tree", "HEAD", "--", "linked");
  assert.match(link, /^160000 /);

  const h = new History(before.hub);
  assert.equal(h.save("Changes while Malachite was closed"), null, "nothing new: no version");
  assert.deepEqual(
    h.versions().map((v) => v.id),
    ids,
  );
  assert.equal(await h.show(ids[1], "sub/s.md"), "one\n");
  assert.deepEqual(h.changed(), []);

  // a commit in the linked folder is that repository's own; the files of sub/ are still the hub's, a new one too
  git(linked, "commit", "-q", "--allow-empty", "-m", "theirs");
  write(at("linked/y.md"), "y\n");
  assert.equal(h.save(), null);
  write(at("sub/new.md"), "new\n");
  fs.appendFileSync(at("sub/s.md"), "three\n");
  assert.ok(h.save());
  assert.equal(h.versions()[0].what, "Changed 2 files: new.md, s.md");
  assert.equal(before.old("ls-tree", "HEAD", "--", "linked"), link, "the link stays as it was");

  // a repository made now is left to itself
  write(at("fresh/f.md"), "f\n");
  repository(at("fresh"));
  write(at("empty/e.md"), "e\n");
  git(at("empty"), "init", "-q"); // with no commit yet
  assert.equal(h.save(), null);
  assert.deepEqual(h.changed(), []);

  // the linked folder taken away leaves the history once, and a plain folder of that name is the hub's again
  fs.rmSync(linked, { recursive: true });
  assert.ok(h.save());
  assert.equal(h.versions()[0].what, "Removed linked");
  write(at("linked/z.md"), "z\n");
  assert.ok(h.save());
  assert.equal(await h.show(h.versions()[0].id, "linked/z.md"), "z\n");
});

test("a hub with nothing but a repository of its own and a link opens and saves", () => {
  const l = lab(),
    linked = path.join(l.root, "linked");
  fs.rmSync(path.join(l.root, "n.md"));
  fs.rmSync(path.join(l.root, "sub"), { recursive: true });
  write(path.join(linked, "x.md"), "x\n");
  repository(linked);
  const before = madeBefore(l);
  before.old("add", "-A", "linked");
  before.old("commit", "-q", "-m", "the link alone");
  write(path.join(l.root, "fresh", "f.md"), "f\n");
  repository(path.join(l.root, "fresh"));
  fs.rmSync(path.join(l.root, ".paperboat"), { recursive: true });
  const h = new History(before.hub);
  assert.doesNotThrow(() => h.save());
  assert.match(before.old("ls-tree", "-r", "HEAD"), /^160000 [^\n]*linked$/m);
});

test("a version the person's Git LFS filter made restores the file, not its pointer, and runs no filter", {
  skip,
}, async () => {
  const l = lab(),
    filter = path.join(l.dir, "lfs.mjs"),
    big = path.join(l.root, "run.bin");
  // what `git lfs clean` does: the bytes into the Git folder, a pointer into the version
  write(
    filter,
    `import crypto from "node:crypto";
import fs from "node:fs";
const bytes = fs.readFileSync(0),
  oid = crypto.createHash("sha256").update(bytes).digest("hex"),
  dir = \`\${process.env.GIT_DIR}/lfs/objects/\${oid.slice(0, 2)}/\${oid.slice(2, 4)}\`;
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(\`\${dir}/\${oid}\`, bytes);
fs.writeFileSync(${JSON.stringify(l.ran)}, "");
process.stdout.write(\`version https://git-lfs.github.com/spec/v1\\noid sha256:\${oid}\\nsize \${bytes.length}\\n\`);
`,
  );
  write(path.join(l.root, ".gitattributes"), "*.bin filter=lfs -text\n");
  write(big, "the first run\n");
  const config = `[filter "lfs"]\n\tclean = '${process.execPath}' '${filter}'\n`;
  await withOwnSettings(config, async () => {
    const before = madeBefore(l),
      past = new Date(Date.now() - 60_000);
    fs.utimesSync(big, past, past); // older than the history's index, as files are: Git need not read it again
    before.save("one");
    assert.match(before.old("cat-file", "blob", "HEAD:run.bin"), /^version https:\/\/git-lfs/);
    fs.rmSync(l.ran);
    const h = new History(before.hub),
      first = h.versions()[0].id;
    assert.equal(h.save(), null, "nothing new: no version");
    // read again, it is recorded as it is on disk (no filter): once
    fs.utimesSync(big, new Date(), new Date());
    assert.ok(h.save());
    assert.equal(h.save(), null);
    write(big, "the second run, longer\n");
    assert.ok(h.save());
    h.restore(first, "run.bin");
    assert.equal(fs.readFileSync(big, "utf8"), "the first run\n");
    assert.ok(!fs.existsSync(l.ran), "no filter runs");
  });
});

test("the person's own settings that say which files are kept, and their line endings, still hold", async () => {
  const l = lab(),
    ignored = path.join(l.dir, "ignored");
  write(ignored, "*.log\n");
  write(path.join(l.root, "run.log"), "log\n");
  await withOwnSettings(`[core]\n\texcludesFile = ${ignored}\n\tautocrlf = input\n`, async () => {
    write(path.join(l.root, "crlf.md"), "a\r\nb\r\n");
    const h = new History(new Hub(l.root)),
      id = h.save()!;
    assert.equal(await h.show(id, "run.log"), null);
    assert.equal(await h.show(id, "crlf.md"), "a\nb\n");
  });
});

test("the app's server opens, saves, compares and restores such a hub, and runs nothing", { skip }, async () => {
  const l = lab();
  repository(l.root);
  for (const [i, s] of SETTINGS.entries()) {
    const repo = path.join(l.root, `repo-${i}`),
      c = { ...l, repo };
    write(path.join(repo, "s.md"), "one\n");
    (s.init ?? ((x) => repository(x.repo)))(c);
    s.give(c);
  }
  SETTINGS[0].give({ ...l, repo: l.root });
  SETTINGS[2].give({ ...l, repo: l.root });
  fs.rmSync(l.ran, { force: true });
  const { server } = serve(l.root, 0, new Control(path.join(l.dir, "no-daemon.sock")));
  await new Promise((r) => (server.listening ? r(0) : server.once("listening", r)));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const call = async (method: string, route: string, body?: object) => {
    const headers = { "content-type": "application/json" };
    const res = await fetch(base + route, { method, headers, body: body && JSON.stringify(body) });
    assert.equal(res.status, 200, `${method} ${route}`);
    assert.ok(!fs.existsSync(l.ran), `no program runs at ${method} ${route}`);
    return (await res.json()) as any;
  };
  try {
    const { versions } = await call("GET", "/api/versions?path=");
    const first = versions.at(-1).id;
    fs.appendFileSync(path.join(l.root, "n.md"), "two\n");
    assert.ok((await call("POST", "/api/versions/checkpoint", {})).id);
    await call("GET", `/api/version-diff?id=${first}&path=`);
    await call("GET", `/api/version-diff?id=${first}&path=n.md`);
    await call("POST", "/api/versions/restore", { id: first, path: "n.md" });
    assert.equal(fs.readFileSync(path.join(l.root, "n.md"), "utf8"), "one\n");
  } finally {
    await new Promise((r) => server.close(r));
  }
  assert.ok(!fs.existsSync(l.ran), "no program runs at the close");
});
