// A note's parts around its text: the properties table (the front matter, time and author set by the app) and a
// cell's run card and output, which Blocks draws under a snippet and for a run card's embed.
import {
  copyText,
  commandKey,
  describe,
  clockTime,
  formatBytes,
  Icon,
  Key,
  MenuKey,
  RemoveKey,
  Spinner,
  TextField,
  type IconName,
  type MenuEntry,
} from "@paperboatlab/ui";
import { Editor, julia, python, type EditorSettings } from "@paperboatlab/ui/editor";
import { baseName } from "@paperboatlab/ui/workspace";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../shared/langs.ts";
import { cardState, FIGURE, runResults } from "../shared/cells.ts";
import { localRan } from "../shared/reader/ranTime.ts";
import type { Cell, NoteData, Output, Props, Run } from "./api.ts";
import { webCellHash } from "./cellHash.ts";
import { figureOf, figureSlot } from "./figureSlot.ts";
import { cellRestriction, noCells } from "./guest.ts";

const PROPS: Record<string, [IconName, string]> = {
  created: ["calendar", "created"],
  author: ["person", "author"],
  project: ["symbol-namespace", "project"],
  kind: ["symbol-class", "kind"],
  status: ["pass", "status"],
  tags: ["tag", "tags"],
  run: ["pulse", "run"],
  sealed: ["lock", "sealed"],
};
const HIDE = new Set(["id", "title", "hash", "sealed_by"]);
/** "2026-11-17T14:03:00Z" as "2026-11-17 14:03 UTC"; anything else as written. */
const when = (v: string) =>
  /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?Z$/.test(v) ? `${v.slice(0, 10)} ${v.slice(11, 16)} UTC` : v;

// the properties Malachite sets itself (they show, they don't edit), and the ones offered to add
const SYSTEM = new Set(["created", "author", "sealed"]);
const COMMON = ["kind", "status", "project", "tags", "due", "assignee"];
const today = () => new Date().toISOString().slice(0, 10);
export type AskFn = (title: string, value: string, ok: string, run: (v: string) => void) => void;

/** The note's properties table, editable. Every change is the note's front matter, rewritten. */
export function PropsEditor({
  props,
  sealed,
  choices,
  ask,
  onChange,
}: {
  props: Props;
  sealed: boolean;
  choices: (key: string) => string[];
  ask: AskFn;
  onChange: (next: Props) => void;
}) {
  const keys = Object.keys(props).filter((k) => !HIDE.has(k));
  const set = (k: string, v: string | string[]) => {
    const n = { ...props };
    if (v === "" || (Array.isArray(v) && !v.length)) delete n[k];
    else n[k] = v;
    onChange(n);
  };
  const add = (k: string) => {
    if (k === "tags") return ask("Add a tag", "", "Add", (t) => set("tags", [t.replace(/^#/, "")]));
    if (k === "due") return set("due", today());
    const known = choices(k);
    if (known.length && (k === "kind" || k === "status")) return set(k, known[0]);
    ask(`Set ${k}`, "", "Set", (v) => set(k, v));
  };
  const other = () =>
    ask("Add a property", "", "Add", (line) => {
      const m = /^\s*([A-Za-z_][\w-]*)\s*[:=]?\s*(.*)$/.exec(line);
      if (m && !HIDE.has(m[1]) && !SYSTEM.has(m[1])) set(m[1], m[2].trim() || today());
    });
  return (
    <dl className="props editable">
      {keys.map((k) => {
        const v = props[k],
          [icon, label] = PROPS[k] ?? ["info", k],
          fixed = sealed || SYSTEM.has(k);
        const rm = !fixed && (
          <span className="prm">
            <RemoveKey label={`Remove ${k}`} onClick={() => set(k, "")} />
          </span>
        );
        return [
          <dt key={`${k}-t`}>
            <Icon name={icon} />
            {label}
          </dt>,
          <dd key={`${k}-d`}>
            {fixed ? (
              Array.isArray(v) ? (
                v.map((x) => (
                  <span key={x} className="tg">
                    {x}
                  </span>
                ))
              ) : (
                <span className="v">{when(v)}</span>
              )
            ) : Array.isArray(v) ? (
              <>
                {v.map((x) => (
                  <span key={x} className="tg">
                    {k === "tags" ? `#${x}` : x}
                    <RemoveKey
                      label={`Remove ${x}`}
                      onClick={() =>
                        set(
                          k,
                          v.filter((y) => y !== x),
                        )
                      }
                    />
                  </span>
                ))}
                <button
                  type="button"
                  className="tg add"
                  onClick={() =>
                    ask(k === "tags" ? "Add a tag" : `Add to ${k}`, "", "Add", (t) =>
                      set(k, [...v, t.replace(/^#/, "")]),
                    )
                  }
                >
                  +
                </button>
              </>
            ) : k === "kind" || k === "status" ? (
              <MenuKey
                plain
                menu={`Set ${k}`}
                className="st pick"
                items={[
                  ...[...new Set([...choices(k), v])].map(
                    (x): MenuEntry => ({ id: x, label: x, checked: x === v, run: () => set(k, x) }),
                  ),
                  "-",
                  { id: "other", label: "Other…", run: () => ask(`Set ${k}`, v, "Set", (x) => set(k, x)) },
                ]}
              >
                {v}
                <Icon name="chevron-down" />
              </MenuKey>
            ) : (
              <TextField
                className="pv"
                value={v}
                aria-label={k}
                type={/^\d{4}-\d\d-\d\d$/.test(v) ? "date" : "text"}
                onDone={(text) => set(k, text)}
              />
            )}
            {k === "created" && <span className="auto">set by Malachite</span>}
            {rm}
          </dd>,
        ];
      })}
      {!sealed && (
        <dd className="padd">
          <MenuKey
            plain
            menu="Add a property"
            className="chip add"
            items={[
              ...COMMON.filter((k) => !(k in props)).map((k): MenuEntry => ({ id: k, label: k, run: () => add(k) })),
              "-",
              { id: "other", label: "Other…", run: other },
            ]}
          >
            Add property
          </MenuKey>
        </dd>
      )}
    </dl>
  );
}

/** figure.js, beside the page's script. */
const FIGURE_JS = new URL("figure.js", import.meta.url).href;

/** A figure's picture, and over it the figure itself, to zoom and turn, once it is on screen (figureSlot.ts). */
function FigureOut({ figure, label, children }: { figure: string; label: string; children: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      figureSlot(slot.current!, async () =>
        figureOf((await import(FIGURE_JS)) as typeof import("./figureScript.tsx"), figure, label),
      ),
    [figure, label],
  );
  return (
    <div className="figure-slot" ref={slot}>
      {children}
    </div>
  );
}

function Out({ o }: { o: Output }) {
  if (o.type === "stream") return <pre className={`stream ${o.name}`}>{o.text}</pre>;
  if (o.type === "error")
    return (
      <pre className="err">
        <b>
          {o.error.type ? `${o.error.type}: ` : ""}
          {o.error.message}
        </b>
        {o.error.traceback ? `\n${o.error.traceback}` : ""}
      </pre>
    );
  const d = o.data;
  // a picture shows itself; HTML from a runtime is not trusted in the page, its text stands in
  const src = d["image/png"]
    ? `data:image/png;base64,${d["image/png"]}`
    : d["image/svg+xml"] && `data:image/svg+xml;charset=utf-8,${encodeURIComponent(d["image/svg+xml"])}`;
  if (!src) return <pre className="val">{d["text/plain"] ?? ""}</pre>;
  const label = d["text/plain"] ?? "image",
    img = <img alt={label} src={src} />;
  return (
    <div className={d["image/png"] ? "screen" : "screen paper pb-paper-light"}>
      {d[FIGURE] ? (
        <FigureOut figure={d[FIGURE]} label={label}>
          {img}
        </FigureOut>
      ) : (
        img
      )}
    </div>
  );
}

export type CodeLook = { settings: EditorSettings; appTheme: "light" | "dark" };

/** At a cell that doesn't run from here (a hub shared without --share-cells, guest.ts), in place of its Run. */
const NoCells = ({ why }: { why: string }) => (
  <span className="nocell" title={why}>
    doesn't run from this computer
  </span>
);

export function CellView({
  cell,
  n,
  run,
  sealed,
  look,
  onRun,
  onStop,
}: {
  cell: Cell;
  n: number | string;
  run?: Run;
  sealed: boolean;
  look: CodeLook;
  onRun: () => void;
  onStop: () => void;
}) {
  const restriction = cellRestriction(cell.lang);
  const busy = run?.state === "running" || run?.state === "queued";
  return (
    <div className={`cell${busy ? " run" : ""}`}>
      <div className="chd">
        <span className="tag">{cell.lang}</span>
        <span>[{n}]</span>
        {run?.state === "running" && (
          <span className="runs">
            <Spinner size={12} /> running
          </span>
        )}
        {run?.state === "queued" && <span>queued</span>}
        {run?.state === "skipped" && (
          <span title={noCells() ?? "Run all stopped at a cell before this one"}>skipped</span>
        )}
        {run?.ms !== undefined && !busy && (
          <span title={run.ran}>
            · {run.ms < 1000 ? `${run.ms} ms` : `${(run.ms / 1000).toFixed(1)} s`} ·{" "}
            {run.ran ? new Date(run.ran).toTimeString().slice(0, 5) : ""}
          </span>
        )}
        <span className="row-end">
          {restriction ? (
            <NoCells why={restriction} />
          ) : busy ? (
            <Key size="sm" icon="debug-stop" onClick={onStop} title="Stop (restarts the session if it doesn't stop)">
              Stop
            </Key>
          ) : (
            <Key
              size="sm"
              kind="quiet"
              icon="play"
              onClick={onRun}
              disabled={sealed}
              title={sealed ? "A sealed note's cells keep their outputs" : "Run in the hub's session"}
            >
              Run
            </Key>
          )}
        </span>
      </div>
      <div className="code">
        <Editor
          value={cell.code}
          language={cell.lang === "julia" ? julia : python}
          settings={look.settings}
          appTheme={look.appTheme}
          readOnly
          ariaLabel={`Cell ${n}, ${cell.lang}`}
        />
      </div>
      {run && run.outputs.length > 0 && (
        <div className={`out${busy ? " prev" : ""}`}>
          {run.outputs.map((o, i) => (
            <Out key={i} o={o} />
          ))}
        </div>
      )}
      {run?.runtime && !busy && (
        <div className="ofoot">
          {run.runtime.name} {run.runtime.version} · {run.runtime.backend}
          {run.state === "failed" ? " · failed" : ""}
        </div>
      )}
    </div>
  );
}

export type CardActs = {
  run: (c: Cell) => void;
  stop: (c: Cell) => void;
  open: (path: string) => void;
  clear: (c: Cell) => void;
};
const took = (r: Run) => (r.ms === undefined ? "" : r.ms < 1000 ? `${r.ms} ms` : `${(r.ms / 1000).toFixed(1)} s`);
// a run card has one clock, the viewer's: the time alone for today, else the date and time as the reader writes them
const day = (t?: number | string) => {
  const d = new Date(t ?? Number.NaN);
  return Number.isNaN(d.getTime()) ? "" : localRan(d.toISOString(), d.toDateString() === new Date().toDateString());
};

/** The results files a run wrote: the first few drawn, the others by name. `prev`: not of the file as it is, or not yet. */
function RunResults({
  files = [],
  prev,
  draw,
  open,
}: {
  files?: string[];
  prev: boolean;
  draw: (path: string) => ReactNode;
  open: (path: string) => void;
}) {
  const { drawn, named } = runResults(files);
  if (!drawn.length) return null;
  return (
    <div className={`rresults${prev ? " prev" : ""}`} role="group" aria-label="Results files of this run">
      {drawn.map((p) => (
        <Fragment key={p}>{draw(p)}</Fragment>
      ))}
      {named.length > 0 && (
        <div className="olabel">
          and{" "}
          {named.map((p, i) => (
            <Fragment key={p}>
              {i > 0 && ", "}
              <button type="button" className="rpath" onClick={() => open(p)}>
                {p}
              </button>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

/** A `.jl` or `.py` file the note embeds: its path (Open), its language, its source folded, Run
 *  (Ctrl Enter, Note › Run all too), and its output below, kept against the file's text: fresh, stale once the
 *  file changed (a banner says when, and Rerun), never run, or failed (the last good result kept under the error).
 *  A file over the server's limit is a card that says so. In an example it runs, and its output stays outside it. */
export function RunCard({
  cell,
  runs,
  saved,
  sealed,
  look,
  acts,
  results,
}: {
  cell: Cell;
  runs: Record<string, Run>;
  saved: Record<string, Run>;
  sealed: boolean;
  look: CodeLook;
  acts: CardActs;
  /** A results file its run wrote, drawn as in a note (ResultsEmbed.tsx). */
  results: (path: string) => ReactNode;
}) {
  const restriction = cellRestriction(cell.lang);
  const [src, setSrc] = useState(false);
  const { run, good, state } = cardState(cell, runs, saved),
    file = cell.file!,
    name = baseName(file);
  const busy = state === "busy",
    lines = cell.code.replace(/\n$/, "").split("\n").length,
    again = state === "stale" || state === "error";
  const runTitle = sealed
    ? "A sealed note's cards keep their outputs"
    : `Run the file in the hub's session (${describe("Ctrl Enter")})`;
  const go = () => {
    if (!sealed && !cell.big && !restriction) acts.run(cell);
  };
  const pill = {
    fresh: <>cached · {clockTime(run?.ran)}</>,
    stale: (
      <>
        <Icon name="warning" />
        stale · file changed
      </>
    ),
    never: <>not run</>,
    error: (
      <>
        <Icon name="error" />
        failed · {clockTime(run?.ran)}
      </>
    ),
    busy: (
      <>
        <Spinner size={12} />
        {run?.state === "queued" ? "queued" : "running"}
      </>
    ),
  }[state];
  const why = {
    fresh: "Kept against the file's text: the note opens with it",
    stale: "The file changed since this run: Rerun",
    never: "Not run yet",
    error: "The last run failed",
    busy: "",
  }[state];
  const shown = busy && !run?.outputs.length && !run?.results?.length ? good : run; // while it runs, the last result stays, dimmed, until output comes
  const head = (
    <div className="chd">
      <Icon name="file-code" />
      <button type="button" className="rpath" title="Open the file" onClick={() => acts.open(file)}>
        {file}
      </button>
      <span className="tag">
        <Icon name={cell.lang === "julia" ? "lang-julia" : "lang-python"} /> {cell.lang}
      </span>
      {cell.big ? (
        <span className="rstate big">too big</span>
      ) : (
        <span className={`rstate ${state}`} title={why}>
          {pill}
        </span>
      )}
      <span className="row-end">
        {cell.big ? null : restriction ? (
          <NoCells why={restriction} />
        ) : busy ? (
          <Key
            size="sm"
            icon="debug-stop"
            onClick={() => acts.stop(cell)}
            title="Stop (restarts the session if it doesn't stop)"
          >
            Stop
          </Key>
        ) : (
          <Key size="sm" kind="quiet" icon="play" onClick={go} disabled={sealed} title={runTitle}>
            {again ? "Rerun" : "Run"}
          </Key>
        )}
        <Key size="sm" kind="quiet" round icon="link-external" label="Open the file" onClick={() => acts.open(file)} />
        <MenuKey
          menu={`${file} actions`}
          size="sm"
          kind="quiet"
          round
          icon="kebab-vertical"
          label={`${file} actions`}
          align="end"
          items={[
            { id: "open", label: "Open", icon: "link-external", run: () => acts.open(file) },
            {
              id: "copy",
              label: "Copy path",
              icon: "copy",
              run: () => {
                void copyText(file);
              },
            },
            "-",
            {
              id: "rerun",
              label: "Rerun",
              icon: "play",
              shortcut: "Ctrl Enter",
              disabled: sealed || busy || !!cell.big || !!restriction,
              why: restriction,
              run: go,
            },
            {
              id: "clear",
              label: "Clear output",
              icon: "circle-slash",
              disabled: sealed || busy || state === "never" || !!restriction,
              why: restriction,
              run: () => acts.clear(cell),
            },
          ]}
        />
      </span>
    </div>
  );
  if (cell.big)
    return (
      <div className="cell runcard big" role="group" aria-label={`Run card ${file}`}>
        {head}
        <div className="rnever">
          <b>Too big to run in a note</b>
          <span>
            {name} is {formatBytes(cell.big)}; a run card reads files up to 1 MB. Open it to read it, or run it where it
            lives (Julix, a terminal).
          </span>
        </div>
      </div>
    );
  return (
    <div
      className={`cell runcard ${state}${busy ? " run" : ""}`}
      role="group"
      aria-label={`Run card ${file}`}
      onKeyDown={(e) => {
        if (commandKey(e) && e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.stopPropagation();
          go();
        }
      }}
    >
      {head}
      <button type="button" className="rsrc" aria-expanded={src} onClick={() => setSrc((o) => !o)}>
        <Icon name={src ? "chevron-down" : "chevron-right"} />
        <b>Source</b> {lines} {lines === 1 ? "line" : "lines"}
        <span className="row-end">{cell.hash.slice(0, 7)}</span>
      </button>
      {src && (
        <div className="code">
          <Editor
            value={cell.code}
            language={cell.lang === "julia" ? julia : python}
            settings={look.settings}
            appTheme={look.appTheme}
            readOnly
            ariaLabel={`${file}, ${cell.lang}`}
          />
        </div>
      )}
      {state === "stale" && run && (
        <div className="nudge" role="status">
          <Icon name="warning" />
          <span>
            <b>{name} changed</b>
            {cell.mtime ? ` at ${day(cell.mtime)}` : ""}, after this ran. The output below is from {day(run.ran)}.
          </span>
          <code>
            {run.hash.slice(0, 7)} → {cell.hash.slice(0, 7)}
          </code>
          {!restriction && (
            <span className="row-end">
              <Key size="sm" kind="primary" icon="play" title={runTitle} onClick={go} disabled={sealed}>
                Rerun
              </Key>
            </span>
          )}
        </div>
      )}
      {state === "never" && (
        <div className="rnever">
          <b>Not run yet</b>
          <span>
            {restriction
              ? `${restriction}.`
              : "Run it to see its output here. Malachite keeps the result against the file's text, so the note opens with it next time and knows when the file has changed."}
          </span>
          {!restriction && (
            <Key size="sm" icon="play" title={runTitle} onClick={go} disabled={sealed}>
              Run
            </Key>
          )}
        </div>
      )}
      {shown && shown.outputs.length > 0 && (
        <div className={`out${busy || state === "stale" ? " prev" : ""}`}>
          {shown.outputs.map((o, i) => (
            <Out key={i} o={o} />
          ))}
        </div>
      )}
      {shown && <RunResults files={shown.results} prev={busy || state === "stale"} draw={results} open={acts.open} />}
      {state === "error" && good && (
        <>
          <div className="olabel">
            the last good result ({day(good.ran)}, {good.hash.slice(0, 7)}) is kept: Clear output forgets it
          </div>
          <div className="out prev">
            {good.outputs.map((o, i) => (
              <Out key={i} o={o} />
            ))}
          </div>
        </>
      )}
      {run?.runtime && !busy && (
        <div className="ofoot">
          {run.runtime.name} {run.runtime.version} · {run.runtime.backend}
          {run.ms !== undefined ? ` · ran ${day(run.ran)} · ${took(run)}` : ""}
        </div>
      )}
    </div>
  );
}

/** A cell drawn into the note: known by its hash as the server knows it (the code may be unsaved). */
export function NoteCell({
  lang,
  code,
  note,
  runs,
  look,
  onRun,
  onStop,
}: {
  lang: string;
  code: string;
  note: NoteData;
  runs: Record<string, Run>;
  look: CodeLook;
  onRun: (c: Cell) => void;
  onStop: (c: Cell) => void;
}) {
  const L: Lang = lang.startsWith("j") ? "julia" : "python";
  const [hash, setHash] = useState(() => note.cells.find((c) => c.lang === L && c.code === code)?.hash ?? "");
  useEffect(() => {
    webCellHash(L, code).then(setHash);
  }, [L, code]);
  const at = note.cells.findIndex((c) => c.hash === hash),
    cell: Cell = { lang: L, code, hash, line: at >= 0 ? note.cells[at].line : 0 };
  return (
    <CellView
      cell={cell}
      n={at >= 0 ? at + 1 : "·"}
      run={hash ? (runs[hash] ?? note.outputs[hash]) : undefined}
      sealed={note.sealed}
      look={look}
      onRun={() => onRun(cell)}
      onStop={() => onStop(cell)}
    />
  );
}
