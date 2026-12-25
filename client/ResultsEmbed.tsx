// A results file (`.pbr`) in a note, and in its own tab: `![[runs/x.pbr]]` its first view, `![[runs/x.pbr#name]]` another
// of its views, drawn by the kit's plot. Paperboat's pbr service reads it, through this server, and sends what the plot
// can show, so a file of any size is drawn. Above it: what it was made of and when, how the run ended, and whether that
// source changed since; the plot's own bar says when the file was edited.
import { Key, shortWhen, Spinner } from "@paperboatlab/ui";
import { pbrClient } from "@paperboatlab/ui/pbr";
import { ResultsPlot } from "@paperboatlab/ui/plot";
import { openResults, type RemoteResults } from "@paperboatlab/ui/results";
import { resultsOwner } from "@paperboatlab/ui/workspace";
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { ask, onBack } from "./connection.ts";
import { type EmbedActs, Frame, nudge } from "./EmbedCards.tsx";
import type { RegistryApp } from "./files.tsx";
import { appBase } from "./guest.ts";
import { madeBy, resultsFacts, type ResultsFacts, viewNamed } from "../shared/reader/results.ts";

/** The service, through this page's own server: asked as every request of the page is (connection.ts). */
const client = pbrClient({
  base: `${appBase}/__paperboat/pbr`,
  fetch: (url, init) => ask(String(url).slice(appBase.length), init),
});

type Got = { path: string; results?: RemoteResults; error?: Error };

/** The file as the service gives it: read again when it changes (`version`), and once the server is back after it could
 *  not be read. When its source changes (`changed` answers a file's time in the list), only its state is asked again,
 *  so the plot keeps what it shows. */
function useResults(path: string, version: number | undefined, changed: (p: string) => number | undefined) {
  const [got, setGot] = useState<Got | null>(null);
  const [, stateRead] = useReducer((n: number) => n + 1, 0);
  const [tries, again] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let live = true;
    openResults(path, { client }).then(
      (results) => live && setGot({ path, results }),
      (error: Error) => live && setGot({ path, error }),
    );
    return () => {
      live = false;
    };
  }, [path, version, tries]);
  const failed = !!got?.error;
  useEffect(() => (failed ? onBack(again) : undefined), [failed]);
  const here = got?.path === path ? got : null,
    results = here?.results;
  const facts = useMemo(() => results && resultsFacts(results.manifest), [results]);
  const time = facts?.source === undefined ? undefined : changed(facts.source);
  const asked = useRef<{ results?: RemoteResults; time?: number }>({});
  useEffect(() => {
    const before = asked.current;
    asked.current = { results, time };
    if (!results || before.results !== results || before.time === time) return;
    results.refresh().then(stateRead, () => {});
  }, [results, time]);
  return { results, facts, error: here?.error };
}

const pill = (kind: string, words: ReactNode, title?: string) => (
  <span className={`rstate ${kind}`} title={title}>
    {words}
  </span>
);
/** How the run ended, when that is worth a word: nothing for one that finished. */
function ended(results: RemoteResults, facts: ResultsFacts) {
  if (results.running)
    return pill(
      "busy",
      <>
        <Spinner size={12} /> running
      </>,
    );
  if (results.stopped || facts.status === "stopped")
    return pill("never", "stopped", "The run stopped before its end: this is what it had by then");
  if (facts.status === "failed") return pill("error", "failed", "The run failed: this is what it had by then");
  // a file edited since says so itself, in the plot's bar
  if (facts.guaranteed && !results.edited)
    return pill("fresh", "guaranteed", "Run again with the same modules, it gives the same bytes");
  return null;
}
/** What its source is now: nothing when it is as the run used it. */
function against(results: RemoteResults, source: string | undefined) {
  const stale = results.stale();
  if (stale === "stale") return pill("stale", "stale · source changed", `${source} changed since this run`);
  if (stale === "missing") return pill("never", "source not here", `${source} isn't in this hub`);
  return null;
}

/** The file's plot, or why there is none. */
function Drawn({ path, part, results }: { path: string; part?: string; results: RemoteResults }) {
  const files = useMemo(() => [results], [results]);
  if (results.opens !== "kind")
    return nudge(
      <>
        Can't draw <b>{path}</b>: a newer Paperboat made it, or it isn't a results file.
      </>,
    );
  const view = part ? viewNamed(results.views, part) : undefined;
  if (part && !view)
    return (
      <>
        {nudge(
          <>
            <b>{path}</b> has no view “{part}”.{results.views.length ? " It has:" : " It has none."}
          </>,
        )}
        {results.views.length > 0 && (
          <ul className="fnames" aria-label={`Views of ${path}`}>
            {results.views.map((v, i) => (
              <li key={i}>
                <b>{String(v.name ?? `view ${i + 1}`)}</b>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  // another view of the file is another plot: the kit's takes the one it starts with
  return (
    <div className="pbrplot">
      <ResultsPlot key={part ?? ""} results={files} view={view} wheel="ctrl" client={client} />
    </div>
  );
}
const wrong = (path: string, e: Error) =>
  nudge(
    <>
      Can't show <b>{path}</b>: {e.message.replace(/\.$/, "")}.
    </>,
  );

/** Today's time, else the date with it, and the year of another one. */
const when = (at: Date) =>
  shortWhen(at, { time: true, date: at.getFullYear() === new Date().getFullYear() ? "day-month" : "year" });

/** What stands beside the file's name: its source, who made it and when, and its states. */
function About({
  results,
  facts,
  apps,
}: {
  results: RemoteResults;
  facts: ResultsFacts;
  apps: readonly RegistryApp[];
}) {
  const by = madeBy(facts, apps.find((a) => a.name === facts.app)?.label);
  return (
    <>
      <span className="pbrfacts">
        {[facts.source, by].filter(Boolean).join(" · ")}
        {facts.at && (
          <>
            {facts.source || by ? " · " : ""}
            <time dateTime={facts.at.toISOString()} title={facts.at.toLocaleString()}>
              {when(facts.at)}
            </time>
          </>
        )}
      </span>
      {ended(results, facts)}
      {against(results, facts.source)}
    </>
  );
}

type Shown = {
  path: string;
  /** The file's time in the list. */
  version?: number;
  /** Any file's: its source's. */
  changed: (p: string) => number | undefined;
  /** The installed apps: the one that made the file opens it. */
  apps: readonly RegistryApp[];
};

/** A results file in a note. */
export function ResultsEmbed({
  path,
  part,
  version,
  changed,
  apps,
  example,
  open,
  openApp,
}: Shown & {
  part?: string;
  example: boolean;
  open: (p: string) => void;
  openApp: (app: string, p: string, copy: boolean) => unknown;
}) {
  const { results, facts, error } = useResults(path, version, changed);
  const app = resultsOwner(facts?.app, apps, "malachite");
  const acts: EmbedActs = { app, open, onApp: (copy) => app && void openApp(app.name, path, copy) };
  return (
    <Frame
      path={path}
      crumb={part}
      tag="results"
      state={results && facts && <About results={results} facts={facts} apps={apps} />}
      example={example}
      acts={acts}
      bad={!!error}
    >
      {error ? (
        wrong(path, error)
      ) : results ? (
        <Drawn path={path} part={part} results={results} />
      ) : (
        <div className="fwait">Reading {path}…</div>
      )}
    </Frame>
  );
}

/** A results file in its own tab. */
export function ResultsFile({
  path,
  version,
  changed,
  apps,
  onApp,
}: Shown & { onApp: (app: string, copy: boolean) => void }) {
  const { results, facts, error } = useResults(path, version, changed);
  if (error) return wrong(path, error);
  if (!results || !facts) return <div className="fwait">Reading {path}…</div>;
  const app = resultsOwner(facts.app, apps, "malachite");
  return (
    <>
      <div className="pbrhead">
        <About results={results} facts={facts} apps={apps} />
        {app && (
          <Key size="sm" icon="link-external" onClick={() => onApp(app.name, false)}>
            Open in {app.label}
          </Key>
        )}
      </div>
      <Drawn path={path} results={results} />
    </>
  );
}
