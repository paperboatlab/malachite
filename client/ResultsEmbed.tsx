// A results file (`.pbr`) in a note, and in its own tab: `![[runs/x.pbr]]` its first view, `![[runs/x.pbr#name]]` another
// of its views. The card's parts are the kit's (what it was made of and when, how the run ended, whether that source
// changed since, over its plot); Paperboat's pbr service reads the file, through this server.
import { Key } from "@paperboatlab/ui";
import { pbrClient } from "@paperboatlab/ui/pbr";
import { ResultsAbout, ResultsDrawn, useResultsFile } from "@paperboatlab/ui/preview";
import { type RemoteResults, viewNamed } from "@paperboatlab/ui/results";
import { resultsOwner } from "@paperboatlab/ui/workspace";
import { ask, onBack } from "./connection.ts";
import { type EmbedActs, Frame, nudge } from "./EmbedCards.tsx";
import type { RegistryApp } from "./files.tsx";
import { appBase } from "./guest.ts";

/** The service, through this page's own server: asked as every request of the page is (connection.ts). */
const client = pbrClient({
  base: `${appBase}/__paperboat/pbr`,
  fetch: (url, init) => ask(String(url).slice(appBase.length), init),
});

/** The file's plot: the view the link names, or that the file has none of that name. */
function Drawn({ path, part, results }: { path: string; part?: string; results: RemoteResults }) {
  const view = part ? viewNamed(results.views, part) : undefined;
  if (part && !view && results.opens === "kind")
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
  return <ResultsDrawn key={part ?? ""} path={path} results={results} view={view} client={client} />;
}
/** Why the file can't be shown. The service starts a damaged one's message with its code (`not-container: x.pbr: not a
 *  zip: …`): the reader's words for it (resultsStill.ts). */
const wrong = (path: string, e: Error) =>
  nudge(
    <>
      Can't show <b>{path}</b>:{" "}
      {/^(not-container|zip): /.test(e.message)
        ? "it isn't a results file, or it is damaged"
        : e.message.replace(/\.$/, "")}
      .
    </>,
  );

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
  const { results, facts, error } = useResultsFile(path, { client, version, changed, onBack });
  const app = resultsOwner(facts?.app, apps, "malachite");
  const acts: EmbedActs = { app, open, onApp: (copy) => app && void openApp(app.name, path, copy) };
  return (
    <Frame
      path={path}
      crumb={part}
      tag="results"
      state={results && facts && <ResultsAbout results={results} facts={facts} apps={apps} />}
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
  const { results, facts, error } = useResultsFile(path, { client, version, changed, onBack });
  if (error) return wrong(path, error);
  if (!results || !facts) return <div className="fwait">Reading {path}…</div>;
  const app = resultsOwner(facts.app, apps, "malachite");
  return (
    <>
      <div className="pb-results-head">
        <ResultsAbout results={results} facts={facts} apps={apps} />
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
