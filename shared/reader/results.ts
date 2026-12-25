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
  /** The file it was made of, as a hub path. */
  source?: string;
  /** The app that made it (`simplicial`), and its version. */
  app?: string;
  version?: string;
  /** When the run ended, else began, else when the file was made. */
  at?: Date;
  /** How the run ended, or `running`. */
  status?: string;
  /** Computed again by the same modules, the same bytes come out. */
  guaranteed: boolean;
};

export function resultsFacts(manifest: Table): ResultsFacts {
  const origin = table(manifest.origin),
    results = table(manifest.results),
    run = table(results.run),
    app = word(origin.app);
  const when = [run.finished, run.started, manifest.created].find((v) => v instanceof Date || word(v));
  const at = when === undefined ? undefined : new Date(when as Date | string);
  return {
    source: word(tables(manifest.source).find((s) => PRIMARY.includes(String(s.role)))?.path),
    app,
    // a script names its language there: "julia 1.11.2"
    version: app === "script" ? word(origin.engine_version) : word(origin.app_version),
    at: at && !Number.isNaN(at.getTime()) ? at : undefined,
    status: word(run.status),
    guaranteed: results.guaranteed === true,
  };
}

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
