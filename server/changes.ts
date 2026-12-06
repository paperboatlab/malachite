// Package changes (paperboat#258): paperboatd passes on `packages.changed` after every install, update or remove,
// wherever it was made (the Launcher, a terminal, another app). Malachite acts on those that touch a kind it uses,
// with no restart: the runtimes' paths have the user's environment, so a running session imports a new package, and
// completions are asked of the session each time. The page says what is ready.

/** The kinds Malachite uses: PAPERBOAT_USES, which `paperboat app open` sets from apps.toml; Julia and Python
 *  packages otherwise. */
export function usedKinds(env = process.env): string[] {
  const k = (env.PAPERBOAT_USES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return k.length ? k : ["julia-package", "python-package"];
}

type Addon = { kind: string; name: string; version: string };
export type PackageNews = {
  type: "packages";
  ready: { kind: string; name: string; version: string }[];
  removed: { kind: string; name: string; version: string }[];
  /** The package that brought them, and where the change was made (paperboat's `from`). */
  package: { name: string; version: string } | null;
  from: string;
};

/** A `packages.changed` that touches a kind Malachite uses (paperboat's eventForApp), as the page's news; else null. */
export function packageNews(e: Record<string, any>, kinds: string[]): PackageNews | null {
  if (e.event !== "packages.changed" || !Array.isArray(e.kinds) || !e.kinds.some((k: string) => kinds.includes(k))) return null;
  const mine = (l: unknown) => (Array.isArray(l) ? (l as Addon[]) : []).filter((a) => kinds.includes(a.kind)).map((a) => ({ kind: a.kind, name: a.name, version: a.version ?? "" }));
  const p = Array.isArray(e.packages) ? e.packages[0] : null;
  return { type: "packages", ready: mine(e.added), removed: mine(e.removed), package: p ? { name: p.name, version: p.version ?? "" } : null, from: String(e.from ?? "") };
}

const LANG: Record<string, string> = { "julia-package": "Julia", "python-package": "Python" };

/** The page's toast for it: "ControlSystems 1.10.2 is ready" · "from control 0.3.1 · Julia cells can use it now". */
export function newsNote(n: PackageNews): { title: string; detail: string } {
  const by = n.package ? `from ${n.package.name}${n.package.version ? ` ${n.package.version}` : ""} · ` : "";
  const langs = (l: PackageNews["ready"]) => [...new Set(l.map((a) => LANG[a.kind]).filter(Boolean))].join(" and ") || "the";
  if (n.ready.length) {
    const one = n.ready[0];
    const title = n.ready.length === 1 ? `${one.name}${one.version ? ` ${one.version}` : ""} is ready` : `${n.ready.length} packages are ready`;
    return { title, detail: `${by}${langs(n.ready)} cells can use ${n.ready.length === 1 ? "it" : "them"} now, no restart${n.ready.length > 1 ? `: ${n.ready.map((r) => r.name).join(", ")}` : ""}` };
  }
  const gone = n.removed.map((r) => r.name).join(", ") || "packages";
  return { title: `${gone} removed`, detail: `${by}a running session keeps what it loaded until it restarts` };
}
