// Where a hub's views are kept, when the hub is in the user's own Git repository (malachite#484): `.malachite/views/`,
// unless the repository ignores it (a hub's .gitignore with `**/.malachite/*`, as the examples ship), which would make a
// commit drop every view. Malachite asks Git (`check-ignore`, which reads and writes nothing in the repository, in
// the user's own environment) and, when one line in the hub's own .gitignore keeps the views in Git, adds that line;
// where no added line can help (the whole `.malachite/` ignored, or the rule in a file that is not the hub's) the
// views stay in `views/`. Nothing else of the repository is ever staged, committed or changed.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// the line that keeps the views: the folder .malachite/views/ taken out of what **/.malachite/* hides
export const VIEWS_LINE = "!**/.malachite/views/";

/** One Git command in the user's own repository, as the user runs it: Malachite's history variables (GIT_DIR,
 *  GIT_WORK_TREE…) are not passed on, and Git takes no optional locks. Its exit code, or null where Git can't run. */
function userGit(root: string, args: string[]): { code: number; out: string } | null {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_OPTIONAL_LOCKS: "0", LC_ALL: "C" };
  for (const k of Object.keys(env)) if (k.startsWith("GIT_") && k !== "GIT_OPTIONAL_LOCKS") delete env[k];
  try {
    const out = execFileSync("git", args, {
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
}

/** Whether the user's repository ignores `rel` (a path in the hub): false where there is no repository or no Git. With
 *  `file`, the .gitignore (or other file) whose rule it is, as an absolute path ("" when it can't be said). */
function ignored(root: string, rel: string): { file: string } | null {
  // --no-index: as for a file that is not tracked yet, which is what a view is when it moves
  const q = userGit(root, ["check-ignore", "-q", "--no-index", "--", rel]);
  if (!q || q.code !== 0) return null;
  const v = userGit(root, ["check-ignore", "-v", "--no-index", "--", rel]);
  const m = v?.code === 0 ? /^(.*?):(\d+):/.exec(v.out.split("\n")[0] ?? "") : null;
  if (!m) return { file: "" };
  const top = userGit(root, ["rev-parse", "--show-toplevel"])?.out.trim();
  return { file: path.resolve(top || root, m[1]) };
}

const same = (a: string, b: string) => {
  try {
    return fs.realpathSync(a) === fs.realpathSync(b);
  } catch {
    return false;
  }
};

export type ViewsPlace = {
  /** Where views are made and moved to: `.malachite/views`, or `views` where the repository ignores the first. */
  home: ".malachite/views" | "views";
  /** The line added to the hub's .gitignore, and which file. */
  added?: { file: string; line: string };
  /** Why the views are in `views/`: the whole `.malachite/` is ignored, or the rule is in a file that isn't the hub's. */
  kept?: "folder" | "elsewhere";
};

/** Where the hub's views go, adding the one line to the hub's own .gitignore when it keeps them in Git. */
export function viewsPlace(root: string): ViewsPlace {
  const home = ".malachite/views" as const;
  const by = ignored(root, `${home}/view.toml`);
  if (!by) return { home };
  const own = path.join(root, ".gitignore");
  if (!by.file || !same(by.file, own)) return { home: "views", kept: "elsewhere" };
  if (ignored(root, ".malachite")) return { home: "views", kept: "folder" }; // a file in an ignored folder can't be taken back
  const was = fs.readFileSync(own);
  const text = was.toString("utf8");
  if (text.split(/\r?\n/).some((l) => l.trim() === VIEWS_LINE)) return { home: "views", kept: "folder" }; // a later rule hides it again
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  // appended: the rest of the file is the same bytes, a missing last newline is made first
  fs.appendFileSync(own, `${text.length && !text.endsWith("\n") ? eol : ""}${VIEWS_LINE}${eol}`);
  if (ignored(root, `${home}/view.toml`)) {
    fs.writeFileSync(own, was); // the line did not help: the file as it was
    return { home: "views", kept: "folder" };
  }
  return { home, added: { file: ".gitignore", line: VIEWS_LINE } };
}
