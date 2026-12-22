// Where a hub's views are kept, when the hub is in the user's own Git repository (malachite#484): `.paperboat/views/`,
// unless the repository ignores it (a hub's .gitignore with `**/.paperboat/*`, as the examples ship), which would make a
// commit drop every view. Malachite asks Git (`check-ignore`, on a git directory of its own that stands for the
// repository: its ignore lists and the user's are read, no setting of it) and, when one line in the hub's own .gitignore
// keeps the views in Git, adds that line; where no added line can help (the whole `.paperboat/` ignored, or the rule in
// a file that is not the hub's) the views stay in `views/`. So they do where Git can't answer (a `.git` that leads to no
// repository, Git missing or only an installer stub, or one that doesn't come back): the user may still commit with
// another client. Only Git's clear "not ignored", or no repository at all, moves them. Nothing of the repository is ever
// staged, committed or changed.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { withLock } from "./fileLock.ts";
import { gitProgram, ownEnv, ownSettings, userSettings } from "./git.ts";

// the line that keeps the views: the folder .paperboat/views/ taken out of what **/.paperboat/* hides
export const VIEWS_LINE = "!**/.paperboat/views/";

/** A regular file's text, up to 1 MiB; "" for anything else. */
function small(file: string): string {
  try {
    const st = fs.statSync(file);
    return st.isFile() && st.size <= 1 << 20 ? fs.readFileSync(file, "utf8") : "";
  } catch {
    return "";
  }
}

/** The repository `root` is in: its work tree, and the git directory it shares with its other worktrees. "none": no
 *  `.git` in the folder or any above it; "unclear": a `.git` that leads to no repository. Told from those files alone. */
function repository(root: string): { top: string; common: string } | "none" | "unclear" {
  let odd = false;
  for (let d = path.resolve(root); ; d = path.dirname(d)) {
    const dot = path.join(d, ".git");
    if (fs.existsSync(dot)) {
      const folder = fs.statSync(dot).isDirectory(); // else a file that names one: a worktree's or a submodule's
      const named = folder ? "" : (/^gitdir: ([^\r\n]+)/.exec(small(dot))?.[1] ?? "");
      const dir = folder ? dot : named && path.resolve(d, named);
      if (dir && fs.existsSync(path.join(dir, "HEAD")))
        return { top: d, common: path.resolve(dir, small(path.join(dir, "commondir")).trim()) };
      if (!folder) return "unclear";
      odd = true;
    }
    if (path.dirname(d) === d) return odd ? "unclear" : "none";
  }
}

/** One Git command about the user's repository: its exit code, or null where Git can't run. */
type Ask = (args: string[]) => { code: number; out: string } | null;

/** `run` with Git on a git directory of our own, in the temp folder, that stands for the repository: of theirs only
 *  `info/exclude`, their list of what it ignores, is taken. null where none can be made. */
function onOwn<T>(root: string, repo: { top: string; common: string }, run: (ask: Ask) => T): T | null {
  const program = gitProgram(root);
  if (!program) return null;
  let dir: string;
  try {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "malachite-ignore-"));
  } catch {
    return null;
  }
  try {
    for (const d of ["objects", "refs", "info"]) fs.mkdirSync(path.join(dir, d));
    fs.writeFileSync(path.join(dir, "HEAD"), "ref: refs/heads/main\n");
    // names are one in either case where their git directory reads them so; macOS also writes accents two ways
    const folds = fs.existsSync(path.join(repo.common, "head"));
    fs.writeFileSync(
      path.join(dir, "config"),
      `[core]\n\trepositoryformatversion = 0\n\tbare = false\n\tignorecase = ${folds}\n\tprecomposeunicode = ${process.platform === "darwin"}\n` +
        ownSettings(userSettings(root, program), dir),
    );
    fs.writeFileSync(path.join(dir, "info", "exclude"), small(path.join(repo.common, "info", "exclude")));
    const env = { ...ownEnv(root, dir, repo.top), GIT_OPTIONAL_LOCKS: "0" };
    return run((args) => {
      try {
        const out = execFileSync(program, args, {
          cwd: root,
          env,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
          timeout: 10_000,
        });
        return { code: 0, out };
      } catch (e) {
        const x = e as { status?: number | null; stdout?: string };
        return typeof x.status === "number" ? { code: x.status, out: x.stdout ?? "" } : null;
      }
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Whether Git can answer here at all: it runs, and says the folder is in a work tree. (The Mac's installer stub, a
 *  Git that times out: no.) */
const answers = (ask: Ask) => ask(["rev-parse", "--is-inside-work-tree"])?.out.trim() === "true";

/** Whether the repository ignores `rel` (a path in the hub): "yes" and "no" are Git's clear answers (exit 0, exit 1);
 *  "unclear" is anything else (it refused, is missing, gave no answer). */
function asked(ask: Ask, rel: string): "yes" | "no" | "unclear" {
  if (!answers(ask)) return "unclear";
  // --no-index: as for a file that is not tracked yet, which is what a view is when it moves
  const q = ask(["check-ignore", "-q", "--no-index", "--", rel]);
  return q?.code === 0 ? "yes" : q?.code === 1 ? "no" : "unclear";
}

/** The file whose rule ignores `rel`, as an absolute path ("" when it can't be said). */
function ruleFile(ask: Ask, top: string, rel: string): string {
  const v = ask(["check-ignore", "-v", "--no-index", "--", rel]);
  const m = v?.code === 0 ? /^(.*?):(\d+):/.exec(v.out.split("\n")[0] ?? "") : null;
  return m ? path.resolve(top, m[1]) : "";
}

const same = (a: string, b: string) => {
  try {
    return fs.realpathSync(a) === fs.realpathSync(b);
  } catch {
    return false;
  }
};

export type ViewsPlace = {
  /** Where views are made and moved to: `.paperboat/views`, or `views` where the repository ignores the first. */
  home: ".paperboat/views" | "views";
  /** The line added to the hub's .gitignore, and which file. */
  added?: { file: string; line: string };
  /** Why the views are in `views/`: the whole `.paperboat/` is ignored, the rule is in a file that isn't the hub's, Git
   *  gave no clear answer, or the hub's .gitignore could not be read or written. */
  kept?: "folder" | "elsewhere" | "unclear" | "file";
};

/** Where the hub's views go, adding the one line to the hub's own .gitignore when it keeps them in Git. `lock` is a
 *  path (not made yet) the servers of one machine share for this hub: two servers opening it at the same instant
 *  take turns, so the second finds the line the first added (malachite#488). */
export function viewsPlace(root: string, lock: string): ViewsPlace {
  const repo = repository(root);
  if (repo === "none") return { home: ".paperboat/views" }; // no repository: nothing can hide them
  const unclear: ViewsPlace = { home: "views", kept: "unclear" };
  if (repo === "unclear") return unclear;
  return withLock(lock, () => onOwn(root, repo, (ask) => viewsPlaceNow(root, repo.top, ask)) ?? unclear);
}

function viewsPlaceNow(root: string, top: string, ask: Ask): ViewsPlace {
  const home = ".paperboat/views" as const;
  const kept = (why: NonNullable<ViewsPlace["kept"]>): ViewsPlace => ({ home: "views", kept: why });
  const probe = `${home}/view.toml`;
  const by = asked(ask, probe);
  if (by === "no") return { home };
  if (by === "unclear") return kept("unclear"); // the user may commit with another client: views/, as 0.7.3 had them
  const file = ruleFile(ask, top, probe);
  const own = path.join(root, ".gitignore");
  if (!file || !same(file, own)) return kept("elsewhere");
  if (asked(ask, ".paperboat") !== "no") return kept("folder"); // a file in an ignored folder can't be taken back
  let was: Buffer;
  try {
    was = fs.readFileSync(own);
  } catch {
    return kept("file");
  }
  const text = was.toString("utf8");
  if (text.split(/\r?\n/).some((l) => l.trim() === VIEWS_LINE)) return kept("folder"); // a later rule hides it again
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  // appended: the rest of the file is the same bytes, a missing last newline is made first
  const back = () => {
    try {
      // the line was only appended: cut to the old length, the user's bytes are never written again (a full disk
      // empties a file that is rewritten, and then fails)
      fs.truncateSync(own, was.length);
      return true;
    } catch {
      return false;
    }
  };
  try {
    fs.appendFileSync(own, `${text.length && !text.endsWith("\n") ? eol : ""}${VIEWS_LINE}${eol}`);
  } catch {
    back(); // a write that failed half way is taken back; a file that can't be written is as it was
    return kept("file");
  }
  const after = asked(ask, probe);
  if (after !== "no") {
    back(); // the line did not help (or Git no longer answers): the file as it was, as far as it can be written
    return kept(after === "yes" ? "folder" : "unclear");
  }
  return { home, added: { file: ".gitignore", line: VIEWS_LINE } };
}
