// Git as Malachite runs it over a hub, for the history and for where the views go. The program is the computer's, never
// one in the hub; no GIT_ variable of this process reaches it; it runs on a git directory of Malachite's own, so no
// setting, hook or attribute file of a repository in or around the hub is used; and of the user's own settings only
// those that say which files a version has and with what bytes, none of which names a program.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const real = (p: string) => {
  try {
    return fs.realpathSync.native(p);
  } catch {
    return path.resolve(p);
  }
};

/** Whether `p` is `dir` or lies in it, both as they really are. */
function within(p: string, dir: string): boolean {
  const rel = path.relative(real(dir), real(p));
  return rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

/** The folders of PATH a program may come from: absolute ones that don't lead into the hub. Never none: an empty PATH
 *  is the current folder, which is the hub. Kept while PATH says the same: it is asked at every Git call. */
let last: { key: string; dirs: string[] } | undefined;
function searched(root: string): string[] {
  // (Windows spells it "Path")
  const value = Object.entries(process.env).find(([k]) => k.toUpperCase() === "PATH")?.[1] ?? "/usr/bin:/bin";
  const key = `${root}\0${value}`;
  if (last?.key === key) return last.dirs;
  const found = value
    .split(path.delimiter)
    .map((d) => (process.platform === "win32" ? d.replace(/^"(.*)"$/, "$1") : d))
    .filter((d) => path.isAbsolute(d) && !within(d, root));
  last = { key, dirs: found.length ? found : ["/usr/bin", "/bin"] };
  return last.dirs;
}

/** The `git` to run, by its full path: the first on PATH that is not in the hub, nor a link into it. "" without one. */
export function gitProgram(root: string): string {
  const name = process.platform === "win32" ? "git.exe" : "git";
  for (const dir of searched(root)) {
    const file = path.join(dir, name);
    try {
      fs.accessSync(file, fs.constants.X_OK);
      if (fs.statSync(file).isFile() && !within(file, root)) return file;
    } catch {
      /* not there */
    }
  }
  return "";
}

/** This process's environment as a program run over the hub gets it: no GIT_ variable, and no folder of PATH that is
 *  relative or leads into the hub. */
export function programEnv(root: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) if (!/^(GIT_.*|PATH)$/i.test(k)) env[k] = v;
  env.PATH = searched(root).join(path.delimiter);
  return env;
}

/** The environment of a Git on Malachite's own git directory `gitDir`, with `workTree`: it reads the settings there. */
export function ownEnv(root: string, gitDir: string, workTree: string): NodeJS.ProcessEnv {
  return {
    ...programEnv(root),
    GIT_DIR: gitDir,
    GIT_WORK_TREE: workTree,
    GIT_CONFIG_NOSYSTEM: "1",
    // read in place of the user's own settings (Git 2.32 and later): it is never there
    GIT_CONFIG_GLOBAL: path.join(gitDir, "none"),
    GIT_ATTR_NOSYSTEM: "1",
    LC_ALL: "C", // what Git says is read (history.ts's plainGit)
  };
}

// The user's settings a version depends on: what is left out of it, the line endings of its files, and how Git finds,
// names and writes them.
const KEPT = new Set([
  "core.excludesfile",
  "core.autocrlf",
  "core.eol",
  "core.quotepath",
  "core.symlinks",
  "core.longpaths",
  "core.fscache",
  "core.checkstat",
  "core.trustctime",
]);

/** Those of the user's and the system's settings, as Git lists them where there is no repository. One from a file in
 *  the hub is not taken. */
export function userSettings(root: string, program: string): Map<string, string> {
  const nowhere = path.parse(path.resolve(root)).root,
    home = os.homedir();
  // where Git looks for the list of what it leaves out when no setting names one
  const out = new Map([
    ["core.excludesfile", path.join(process.env.XDG_CONFIG_HOME || path.join(home, ".config"), "git", "ignore")],
  ]);
  let listed = "";
  try {
    listed = execFileSync(program, ["config", "-z", "--show-origin", "--list"], {
      cwd: nowhere,
      env: { ...programEnv(root), GIT_DIR: path.join(os.tmpdir(), "malachite-no-repository") },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 10_000,
    });
  } catch {
    /* settings Git can't read: none of them */
  }
  const parts = listed.split("\0"); // "file:<path>", "<key>\n<value>", …
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const file = parts[i].startsWith("file:") ? path.resolve(nowhere, parts[i].slice(5)) : "",
      at = parts[i + 1].indexOf("\n"),
      key = at < 0 ? parts[i + 1] : parts[i + 1].slice(0, at),
      value = at < 0 ? "true" : parts[i + 1].slice(at + 1);
    if (file && KEPT.has(key) && !within(file, root))
      out.set(
        key,
        value.replace(/^~(?=\/|$)/, () => home),
      );
  }
  return out;
}

/** The settings of a git directory of Malachite's own, as a config file: the user's that `kept` has, and no hook, file
 *  system monitor, attributes file, signature or walk into another repository. */
export function ownSettings(kept: Map<string, string>, gitDir: string): string {
  const none = path.join(gitDir, "none"); // never there
  const set = new Map([
    ...kept,
    ["core.hookspath", none],
    ["core.attributesfile", none],
    ["core.fsmonitor", "false"],
    ["commit.gpgsign", "false"],
    ["log.showsignature", "false"],
    ["submodule.recurse", "false"],
  ]);
  const quoted = (v: string) => `"${v.replace(/[\\"]/g, "\\$&").replace(/\n/g, "\\n")}"`;
  return [...set]
    .map(([key, v]) => {
      const [section, name] = key.split(".");
      return `[${section}]\n\t${name} = ${quoted(v)}\n`;
    })
    .join("");
}
