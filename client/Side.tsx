// The Links card (backlinks with their line, the note's links, its history from the log), its Versions (Restore, asked
// with the diff of what a version would bring back) and the runtimes key (the kit's RuntimesKey, fed from paperboatd
// through the server).
import {
  Dialog,
  Icon,
  Key,
  PersonDisc,
  RuntimesKey,
  Segmented,
  sessionRuntime,
  useRuntimesPeek,
  type Runtime,
  shortWhen,
  DialogList,
  DialogWork,
  Panel,
} from "@paperboatlab/ui";
import { DiffView } from "@paperboatlab/ui/diff";
import { FileIcon } from "@paperboatlab/ui/files";
import { baseName } from "@paperboatlab/ui/workspace";
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { VersionDiffFile, VersionDiffResponse } from "../shared/types.ts";
import { isWebAddress, wikiLink } from "../shared/wikilink.ts";
import { api, type LogEvent, type Links, type Version } from "./api.ts";
import { guest, NO_WHOLE_HUB } from "./guest.ts";
import { HELP } from "./help.ts";
import { groupBursts } from "./versionBursts.ts";
import { count } from "./viewFiles.ts";

/** A backlink's line (words but for its wikilinks), those shown as their text, the ones naming this note highlighted. */
function Context({ text, self }: { text: string; self: string }) {
  const me = baseName(self).replace(/\.md$/i, "").toLowerCase();
  return (
    <p>
      {text.split(/(\[\[[^\]]+\]\])/).map((part, i) => {
        const m = wikiLink("", { bang: "", start: true, end: true }).exec(part);
        if (!m) return part;
        const words = m[4] || m[2],
          target = baseName(m[2]).replace(/\.md$/i, "").trim().toLowerCase();
        return target === me && !isWebAddress(m[2]) ? (
          <mark key={i} className="me">
            {words}
          </mark>
        ) : (
          <b key={i}>{words}</b>
        );
      })}
    </p>
  );
}

/** Who a row is by: their disc, as the top bar and Files draw it, then their name, which alone is read out. */
function Who({ name, color, others }: { name: string; color?: number; others: readonly string[] }) {
  return (
    <span className="rowby">
      <span aria-hidden="true">
        <PersonDisc name={name} color={color} others={others} small />
      </span>
      <em>{name}</em>
    </span>
  );
}

/** In a person's place for changes made outside Malachite. */
function Outside() {
  return (
    <span className="outside" role="img" aria-label={OUTSIDE} title={OUTSIDE}>
      <Icon name="file" />
    </span>
  );
}
const OUTSIDE = "Outside Malachite";

export function LinksCard({
  links,
  self,
  graph,
  onOpen,
  onCreate,
  onRestore,
  reveal,
}: {
  links: Links | null;
  self: string;
  graph?: ReactNode;
  reveal?: AskedVersion | null;
  onOpen: (p: string) => void;
  onCreate: (name: string) => void;
  /** Restore a version of `path` ("" for the whole hub). */
  onRestore: (v: Version, path: string) => void;
}) {
  if (!links) return <p className="empty-state">No note open.</p>;
  const actors = links.history.flatMap((e) => ("actor" in e ? [e.actor] : []));
  return (
    <>
      {graph && (
        <>
          <div className="sh">
            <b>Local graph</b>
          </div>
          <div className="lgraph">{graph}</div>
        </>
      )}
      <div className="sh">
        <b>Backlinks</b>
        <code>{links.backlinks.length}</code>
      </div>
      {links.backlinks.length === 0 && <p className="empty-note">Nothing links here yet.</p>}
      {links.backlinks.map((b) => (
        <button key={b.path} type="button" className="bl" onClick={() => onOpen(b.path)}>
          <div>
            <FileIcon name={b.path} />
            {b.title}
            <small aria-label={count(b.count, "link")}>{b.count}</small>
          </div>
          {b.context && <Context text={b.context} self={self} />}
        </button>
      ))}
      <div className="sh hr">
        <b>Links</b>
        <code>{links.links.length}</code>
      </div>
      {links.links.length === 0 && <p className="empty-note">This note links to nothing yet.</p>}
      <div className="ol">
        {links.links.map((l) =>
          l.path ? (
            <button key={l.link} type="button" onClick={() => onOpen(l.path!)}>
              <FileIcon name={l.path} />
              {l.link}
            </button>
          ) : (
            <button
              key={l.link}
              type="button"
              className="miss"
              onClick={() => onCreate(l.link)}
              title="Not written yet: click to create"
            >
              <Icon name="file" />
              {l.link}
              <small>not yet</small>
            </button>
          ),
        )}
      </div>
      <div className="sh hr">
        <b>History</b>
        <code>log/</code>
      </div>
      {links.history.length === 0 && <p className="empty-note">Nothing logged for this note yet.</p>}
      <div className="lev">
        {links.history.map((e, i) => (
          <Ev key={i} e={e} others={actors} />
        ))}
      </div>
      <Versions path={self} changed={links} reveal={reveal} onRestore={onRestore} />
    </>
  );
}

/** When a version was, as the list shows it: the time today, the day otherwise. */
const whenShown = (v: Version) =>
  new Date(v.time).toDateString() === new Date().toDateString() ? v.time.slice(11, 16) : v.time.slice(5, 10);

/** One version's row: when, what, who, Restore (not on the newest: it is what is there now; `off`: why it can't).
 *  `others`: the names in the list, so that two who start alike get two letters. */
function Ver({
  v,
  newest,
  asked,
  others,
  off,
  onRestore,
}: {
  v: Version;
  newest: boolean;
  asked: boolean;
  others: readonly string[];
  off?: string;
  onRestore: () => void;
}) {
  return (
    <div className="ver" aria-current={asked || undefined}>
      <time title={v.time}>{whenShown(v)}</time>
      <span>
        {v.what} {v.outside ? <Outside /> : <Who name={v.author} color={v.color} others={others} />}
      </span>
      {!newest && (
        <Key size="sm" kind="quiet" disabled={!!off} title={off} onClick={onRestore}>
          Restore
        </Key>
      )}
    </div>
  );
}

/** Show a note's Versions, at one of them: a new object each time it is asked. */
export type AskedVersion = { path: string; version?: string };
/** The askings already answered: the panel mounts again with its page. */
const brought = new WeakSet<object>();

/** The note's versions, or the whole hub's (the switch in its head): when, who, what, Restore. A run of versions made
 *  seconds apart by an older Malachite is one row that opens to show each of them (versionBursts.ts). */
function Versions({
  path,
  changed,
  reveal,
  onRestore,
}: {
  path: string;
  changed: unknown;
  reveal?: AskedVersion | null;
  onRestore: (v: Version, path: string) => void;
}) {
  const [whole, setWhole] = useState(false);
  const [open, setOpen] = useState<readonly string[]>([]);
  const [vs, setVs] = useState<(Awaited<ReturnType<typeof api.versions>> & { p: string }) | null>(null);
  const p = whole ? "" : path;
  useEffect(() => {
    let live = true;
    api.versions(p).then(
      (v) => live && setVs({ ...v, p }),
      () => live && setVs(null),
    );
    return () => {
      live = false;
    };
  }, [p, changed, reveal]);
  // asked for: this note's, brought into view once its list is read, a row of rapid edits opened for the one in it
  const head = useRef<HTMLDivElement>(null);
  const asked = reveal && reveal.path === p ? reveal.version : undefined;
  useEffect(() => {
    if (reveal?.path === path) setWhole(false);
  }, [reveal]);
  useEffect(() => {
    if (!reveal || brought.has(reveal) || reveal.path !== vs?.p || !head.current) return;
    const row = groupBursts(vs.versions.slice(0, 30)).find(
      (r) => r.kind === "burst" && r.versions.some((v) => v.id === asked),
    );
    if (row?.kind === "burst" && !open.includes(row.id)) return setOpen([...open, row.id]);
    brought.add(reveal);
    const at = head.current.parentElement?.querySelector(".ver[aria-current]");
    if (at) at.scrollIntoView({ block: "center" });
    else head.current.scrollIntoView({ block: "start" });
  }, [reveal, vs, open]);
  if (!vs || vs.p !== p) return null;
  // the one asked for has words the note hasn't, so it can be looked at and restored even when it is the newest
  const newest = vs.versions[0]?.id,
    off = whole ? NO_WHOLE_HUB : undefined,
    others = vs.versions.flatMap((v) => (v.outside ? [] : [v.author]));
  return (
    <>
      <div className="sh hr" ref={head}>
        <b>Versions</b>
        <Segmented
          size="sm"
          label="Versions of"
          options={[
            { value: "note", label: "This note" },
            { value: "hub", label: "Whole hub" },
          ]}
          value={whole ? "hub" : "note"}
          onChange={(v) => setWhole(v === "hub")}
        />
        <code>{vs.versions.length || ""}</code>
      </div>
      {!vs.ok && (
        <p className="empty-note">
          {vs.example
            ? "An example keeps no versions: a copy of it does."
            : vs.full
              ? `No versions: the disk ${guest ? "of the computer that shares this hub" : "of your settings"} is full. Free some room${guest ? " there" : ""}, then open the hub again.`
              : "History needs Git on this computer."}
        </p>
      )}
      {off && <p className="empty-note">{off}.</p>}
      {vs.ok && vs.versions.length === 0 && <p className="empty-note">Saved changes become versions here.</p>}
      <div className="vers">
        {groupBursts(vs.versions.slice(0, 30)).map((row) =>
          row.kind === "one" ? (
            <Ver
              key={row.version.id}
              v={row.version}
              newest={row.version.id === newest && row.version.id !== asked}
              asked={row.version.id === asked}
              others={others}
              off={off}
              onRestore={() => onRestore(row.version, p)}
            />
          ) : (
            <Fragment key={row.id}>
              <div className="ver">
                <time title={row.versions[0].time}>{whenShown(row.versions[0])}</time>
                <span>
                  <Key
                    size="sm"
                    kind="quiet"
                    aria-expanded={open.includes(row.id)}
                    onClick={() =>
                      setOpen((was) => (was.includes(row.id) ? was.filter((x) => x !== row.id) : [...was, row.id]))
                    }
                  >
                    {row.versions.length} rapid edits
                  </Key>{" "}
                  <Who name={row.versions[0].author} color={row.versions[0].color} others={others} />
                </span>
              </div>
              {open.includes(row.id) &&
                row.versions.map((v) => (
                  <Ver
                    key={v.id}
                    v={v}
                    newest={v.id === newest && v.id !== asked}
                    asked={v.id === asked}
                    others={others}
                    off={off}
                    onRestore={() => onRestore(v, p)}
                  />
                ))}
            </Fragment>
          ),
        )}
      </div>
    </>
  );
}

/** A file a version would change, with what: a file with no line added or removed is not text (a picture, an export). */
const isText = (f: VersionDiffFile) => f.added + f.removed > 0;

/** Restore, asked with what the version would bring back: the kit's DiffView (Unified or Split) of the file, and for
 *  a folder or the whole hub the files it changes, each one to look at. The current version stays in its versions. */
export function RestoreDialog({
  version,
  path,
  onClose,
  onRestored,
  saveFirst,
  fail,
}: {
  version: Version;
  /** What is restored: a file, a folder, or "" for the whole hub. */
  path: string;
  onClose: () => void;
  /** The restore is done: the files that came back (what the version changed). */
  onRestored: (files: string[]) => void;
  /** Saves what is typed in the files it writes over; false: one couldn't be, and nothing is restored. */
  saveFirst: (over: (path: string) => boolean) => Promise<boolean>;
  fail: (e: unknown, title?: string) => number;
}) {
  const when = version.time.slice(0, 16).replace("T", " ");
  const [sum, setSum] = useState<VersionDiffResponse | null>(null); // the files this version changes
  const [shown, setShown] = useState<VersionDiffResponse | null>(null); // the one file's diff drawn
  const [file, setFile] = useState<string | null>(null); // the file picked in the list (a folder or the hub)
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  // one answer at a time: the one for an earlier pick is dropped when another was asked for
  const seq = useRef(0);
  const ask = useCallback(
    (p: string | undefined) => {
      const n = ++seq.current;
      setLoading(true);
      setProblem("");
      return api.versionDiff(version.id, p).then(
        (d) => (seq.current === n ? d : null),
        (e) => {
          if (seq.current !== n) return null;
          setProblem((e as Error)?.message ?? String(e));
          setLoading(false);
          return null;
        },
      );
    },
    [version.id],
  );
  useEffect(() => {
    void ask(path || undefined).then((s) => {
      if (!s) return;
      setSum(s);
      // one file (a note, or a folder with one change): what came back is that file's diff; several: the first
      // one with text is picked, as the server picks it
      const first = s.files.length > 1 ? s.files.find(isText) : undefined;
      if (s.files.length <= 1) {
        setFile(null);
        setShown(s);
        setLoading(false);
      } else if (!first) {
        setFile(null);
        setShown(null);
        setLoading(false);
      } else {
        setFile(first.path);
        void ask(first.path).then((d) => {
          if (!d) return;
          setShown(d);
          setLoading(false);
        });
      }
    });
  }, [ask, path]);
  const pick = (f: VersionDiffFile) => {
    setFile(f.path);
    void ask(f.path).then((d) => {
      if (!d) return;
      setShown(d);
      setLoading(false);
    });
  };
  const restore = async () => {
    setBusy(true);
    // the files it writes over: the version's, or all under `path` while their list is still being asked for
    const over = (p: string) =>
      p === path || (sum ? sum.files.some((f) => f.path === p) : !path || p.startsWith(`${path}/`));
    if (!(await saveFirst(over))) return setBusy(false);
    api.restoreVersion(version.id, path).then(
      () => {
        onClose();
        onRestored([...(path ? [path] : []), ...(sum?.files.map((f) => f.path) ?? [])]);
      },
      (e) => {
        setBusy(false);
        fail(e, "Couldn't restore this version");
      },
    );
  };
  const text = !!shown && (shown.before !== null || shown.after !== null);
  const sealed = sum?.files.filter((f) => f.sealed === "stays").length ?? 0,
    fixed = sealed > 0 && sealed === sum?.files.length, // nothing here that Restore changes
    back = sum?.files.length === 1 && sum.files[0].sealed === "back";
  return (
    <Dialog
      type="finder"
      help={HELP["restore-version"]}
      className="restore-diff-dialog"
      title={`Restore ${path ? baseName(path) : "the whole hub"} as it was ${when}?`}
      tags={[version.what, version.outside ? OUTSIDE : version.author]}
      onClose={onClose}
      foot={
        <span className="restore-diff-note">
          {back && "This is the text that was sealed. "}
          {fixed && sealed === 1
            ? "This note is sealed. It stays as it is."
            : sealed > 0 &&
              `${sealed === 1 ? "1 sealed note stays as it is." : `${sealed} sealed notes stay as they are.`} `}
          {!fixed && "The current version stays in its versions; you can come back to it."}
        </span>
      }
      mainKey={
        <Key
          size="sm"
          kind="primary"
          busy={busy}
          onClick={restore}
          disabled={fixed}
          title={fixed ? "It is sealed" : undefined}
        >
          Restore this version
        </Key>
      }
    >
      {sum && sum.files.length > 1 && (
        <DialogList name="Files" count={sum.files.length} width={250}>
          <ul className="restore-diff-files" aria-label="Files this version changes">
            {sum.files.map((f) => (
              <li key={f.path}>
                <button
                  type="button"
                  className={f.path === file ? "on" : undefined}
                  aria-current={f.path === file ? "true" : undefined}
                  onClick={() => pick(f)}
                >
                  <span className="rd-path">{f.path}</span>
                  {f.sealed === "stays" ? (
                    <span className="rd-status">sealed</span>
                  ) : (
                    <>
                      <span className="rd-status">{f.status}</span>
                      <span className="rd-count">
                        <span className="add">+{f.added}</span> <span className="del">-{f.removed}</span>
                      </span>
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </DialogList>
      )}
      <DialogWork>
        <Panel name={file ?? "Changes"} showName={!!problem || loading || !text} fill>
          {!problem && !loading && text ? (
            <DiffView
              className="restore-diff"
              name={file}
              before={shown?.before ?? ""}
              after={shown?.after ?? ""}
              labels={{ before: when, after: "Current" }}
              emptyText="No changes from current copy"
            />
          ) : (
            <div className="restore-diff-side">
              {problem ? (
                <p className="restore-diff-quiet" role="alert">
                  {problem}
                </p>
              ) : loading ? (
                <p className="restore-diff-quiet">Looking at what changed…</p>
              ) : (
                <p className="restore-diff-quiet">
                  {sum?.files.length ? "Binary or non-text file — no text diff" : "No changes from current copy"}
                </p>
              )}
            </div>
          )}
        </Panel>
      </DialogWork>
    </Dialog>
  );
}

/** `others`: draws the person's disc, and these are the names it stands with. */
export function Ev({ e, path, others }: { e: LogEvent; path?: boolean; others?: readonly string[] }) {
  if ("damaged" in e)
    return (
      <>
        <time>!</time>
        <span className="bad">damaged line · {e.damaged}</span>
      </>
    );
  return (
    <>
      <time title={e.time}>{shortWhen(e.time, { date: "month-day" })}</time>
      <span>
        {e.action}
        {path && e.target ? <> · {e.target}</> : null}{" "}
        {others ? <Who name={e.actor} color={e.color} others={others} /> : <em>{e.actor}</em>}
      </span>
    </>
  );
}

/** The hub's runtimes on the kit's key: asked from paperboatd when the peek opens and on news while open (the kit's
 *  useRuntimesPeek), each session a row by the kit's sessionRuntime. */
export function Runtimes({ running, version }: { running: number; version: number }) {
  const { peek, error, act, onOpenChange } = useRuntimesPeek(api.runtimes, version);
  const started = new Set<string>(peek?.sessions.map((s) => s.lang));
  const rows: Runtime[] | undefined = peek
    ? [
        ...peek.sessions.map((s) =>
          sessionRuntime(s, {
            name: s.runtime,
            lang: s.lang,
            busy: s.running.length > 0,
            now: s.running[0] && `running a cell in ${s.running[0].title ?? s.running[0].note}`,
            onInterrupt: () => act(() => api.interrupt(s.lang)),
            onRestart: () => act(() => api.restart(s.lang)),
          }),
        ),
        ...peek.runtimes
          .filter((r) => !started.has(r.name))
          .map((r): Runtime => ({ id: r.name, name: `${r.name} ${r.version}`, lang: r.name, state: "off" })),
      ]
    : undefined;
  return (
    <RuntimesKey
      scope="this hub"
      live={running > 0}
      count={running}
      runtimes={rows}
      error={error || undefined}
      onOpenChange={onOpenChange}
      footer={<span>Each cell names its runtime by its language.</span>}
    />
  );
}
