// What a results file (`.pbr`) says above its plot, in the note's embed and in its still form: the file it was made of,
// the app, when, how the run ended. Read from its manifest (Paperboat's docs/pbr/container.md and results.md), whose
// times come as dates or, from the pbr service, as text.

type Table = { [key: string]: unknown };
const table = (v: unknown): Table =>
  typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof Date) ? (v as Table) : {};
const tables = (v: unknown): Table[] => (Array.isArray(v) ? v.map(table) : []);
const word = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);

/** The roles of a source that decides whether the file is stale: the first that has one (the kind's `primary_roles`). */
const PRIMARY = ["flow", "model", "script", "cell"];

export type ResultsFacts = {
  /** The file it was made of, as a hub path, and what its bytes hashed to then (`sha256:…`). */
  source?: string;
  sha256?: string;
  /** The app that made it (`simplicial`), and its version. */
  app?: string;
  version?: string;
  /** When the run ended, else began, else when the file was made. */
  at?: Date;
  /** How the run ended, or `running`. */
  status?: string;
  /** Computed again by the same modules, the same bytes come out. */
  guaranteed: boolean;
  /** Its data was changed since the run, and that change was not undone. */
  edited: boolean;
};

/** Whether an edit's mark says that the data is no longer the run's (container.md 2.8): one of data, or a part of another
 *  file, that no later mark undid. A kind of mark not known counts as one of data. */
function dataEdited(marks: Table[]): boolean {
  const undone = new Set<number>();
  // from the last: a mark counts unless one after it that counts undid it
  for (let i = marks.length - 1; i >= 0; i--) {
    if (undone.has(i + 1)) continue;
    const { what } = marks[i];
    if (what === "undo") undone.add(Number(marks[i].undoes));
    else if (what !== "meta" && what !== "parts") return true;
  }
  return false;
}

export function resultsFacts(manifest: Table): ResultsFacts {
  const origin = table(manifest.origin),
    results = table(manifest.results),
    run = table(results.run),
    app = word(origin.app);
  const source = tables(manifest.source).find((s) => PRIMARY.includes(String(s.role)));
  const when = [run.finished, run.started, manifest.created].find((v) => v instanceof Date || word(v));
  const at = when === undefined ? undefined : new Date(when as Date | string);
  return {
    source: word(source?.path),
    sha256: word(source?.sha256),
    app,
    // a script names its language there: "julia 1.11.2"
    version: app === "script" ? word(origin.engine_version) : word(origin.app_version),
    at: at && !Number.isNaN(at.getTime()) ? at : undefined,
    status: word(run.status),
    guaranteed: results.guaranteed === true,
    edited: dataEdited(tables(manifest.edit)),
  };
}

/** A state of the file beside its name: its words, and the sentence they stand for. */
export type ResultsState = { kind: "fresh" | "never" | "stale" | "error"; words: string; title: string };

/** How the run ended, when that is worth a word: nothing for one that finished. `stopped`: the file itself says the run
 *  never came to its end. */
export function endState(facts: ResultsFacts, stopped: boolean): ResultsState | null {
  if (stopped || facts.status === "stopped")
    return { kind: "never", words: "stopped", title: "The run stopped before its end: this is what it had by then" };
  if (facts.status === "failed")
    return { kind: "error", words: "failed", title: "The run failed: this is what it had by then" };
  if (facts.guaranteed && !facts.edited)
    return {
      kind: "fresh",
      words: "guaranteed",
      title: "Computed again with the same modules, it gives the same bytes",
    };
  return null;
}

/** What its source is now: nothing when it is as the run used it. */
export function sourceState(stale: string | undefined, source: string | undefined): ResultsState | null {
  if (stale === "stale")
    return { kind: "stale", words: "stale · source changed", title: `${source} changed since this run` };
  if (stale === "missing") return { kind: "never", words: "source not here", title: `${source} isn't in this hub` };
  return null;
}

/** What the still form of a file shows (resultsStill.ts): `svg` and the same drawn for a narrow card (`narrow`, its
 *  title and names with it), or why there is none (`why`), or, when it has no view of the name asked for, the names of
 *  those it has (`views`). */
export type StillResults = {
  facts?: ResultsFacts;
  /** The run never came to its end, as the file itself says. */
  stopped?: boolean;
  /** `stale` or `missing`: the file it was made of, now. */
  source?: string;
  svg?: string;
  narrow?: string;
  why?: string;
  views?: string[];
};

/** Who made it: "Simplicial 0.17.0", "script, julia 1.11.2". `label`: the app's name as its manifest writes it. */
export const madeBy = ({ app, version }: ResultsFacts, label?: string): string => {
  if (!app) return "";
  if (app === "script") return version ? `script, ${version}` : "script";
  const name = label ?? app[0].toUpperCase() + app.slice(1);
  return version ? `${name} ${version}` : name;
};

/** The view a link names (`x.pbr#Speed and command`), in any case; undefined when the file has none of that name. */
export const viewNamed = <V extends Table>(views: readonly V[], name: string): V | undefined => {
  const want = name.trim().toLowerCase();
  return (
    views.find((v) => v.name === name) ??
    views.find((v) => typeof v.name === "string" && v.name.trim().toLowerCase() === want)
  );
};
