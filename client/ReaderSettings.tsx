// Settings › Hub › Reader: how Malachite reader shows the hub, `.paperboat/reader.toml` (server/readerConf.ts). Nine
// rows: Title, Icon (a picture of the hub's), Accent (one of the kit's five), Links (how many the bar has: they are
// written in the file), Start (a note), Other pages (Listed or Hidden), Margin (Zen, Normal or
// Fill, the same presets as Settings › Malachite › Margin), On this page and Hidden (the folders, files and globs the
// reader leaves out: a chip each, a picker for the hub's own and a well for a glob); a key that reads as its default says why under its row.
// An example shows them read-only.
import { Icon, Segmented, Select, SettingRow, SettingsSection, type SelectOption } from "@paperboatlab/ui";
import { READER_ACCENTS, READER_MARGINS } from "@paperboatlab/ui/reader";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "./api.ts";
import type { Said } from "../shared/messages.ts";
import type { Entry, ReaderConf, ReaderKey } from "../shared/types.ts";

const PICTURE = /\.(png|jpe?g|gif|webp|svg)$/i;

/** The hub's pictures and notes, by path, from its tree (not `.paperboat/`). */
export function readerChoices(tree: Entry[]): { pictures: string[]; notes: string[]; paths: string[] } {
  const pictures: string[] = [],
    notes: string[] = [],
    paths: string[] = []; // every folder and file, for Hidden
  const walk = (es: Entry[]) => {
    for (const e of es) {
      if (e.path === ".paperboat") continue;
      paths.push(e.path);
      if (e.kind === "dir") walk(e.children ?? []);
      else if (PICTURE.test(e.path)) pictures.push(e.path);
      else if (e.path.endsWith(".md")) notes.push(e.path);
    }
  };
  walk(tree);
  const byPath = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return { pictures: pictures.sort(byPath), notes: notes.sort(byPath), paths: paths.sort(byPath) };
}

/** A Select's options: the paths, with `now` among them even when it isn't in the hub (a missing icon shows). */
const options = (paths: string[], now: string, first?: SelectOption<string>): SelectOption<string>[] => [
  ...(first ? [first] : []),
  ...(now && !paths.includes(now) ? [{ value: now, label: now, meta: "not in the hub" }] : []),
  ...paths.map((p) => ({ value: p, label: p })),
];

export function ReaderSettings({ readOnly, onFail }: { readOnly?: boolean; onFail: (e: unknown) => void }) {
  const [conf, setConf] = useState<ReaderConf | null>(null);
  const [choices, setChoices] = useState<{ pictures: string[]; notes: string[]; paths: string[] }>({
    pictures: [],
    notes: [],
    paths: [],
  });
  const [glob, setGlob] = useState("");
  const [title, setTitle] = useState("");
  const sending = useRef(Promise.resolve());
  const waiting = useRef(0);
  useEffect(() => {
    api.readerConf().then((c) => {
      setConf(c);
      setTitle(c.written.title);
    }, onFail);
    api.tree().then((t) => setChoices(readerChoices(t)), onFail);
  }, []);
  if (!conf) return null;
  // one change at a time, each shown at once: the next is made on it, not on what the server last answered
  // (malachite#539)
  const set = (key: ReaderKey, value: string): Promise<void> => {
    setConf((c) => c && { ...c, written: { ...c.written, [key]: value } });
    waiting.current++;
    sending.current = sending.current.then(() =>
      api.readerSet(key, value).then(
        (c) => {
          if (!--waiting.current) setConf(c);
          if (key === "title") setTitle(c.written.title); // another row's answer never resets what is typed here
        },
        (e) => {
          waiting.current--;
          onFail(e);
          return api.readerConf().then(setConf, onFail); // not saved: what the file says
        },
      ),
    );
    return sending.current;
  };
  const withWrong = (text: string, wrong: Said[]): ReactNode =>
    wrong.length ? (
      <>
        {text}
        {wrong.map((w) => (
          <span key={w.title} className="reader-wrong" role="status">
            <Icon name="warning" />
            {w.detail ? `${w.title} · ${w.detail}` : w.title}
          </span>
        ))}
      </>
    ) : (
      text
    );
  const hint = (text: string, key: ReaderKey) => withWrong(text, conf.wrong[key] ? [conf.wrong[key]] : []);
  const w = conf.written;
  const hidden: string[] = w.hidden ? JSON.parse(w.hidden) : []; // as written: a row shows what the file says
  return (
    <SettingsSection title="Reader">
      <SettingRow label="Title" hint={hint("The reader's bar names the hub this way, with its icon", "title")}>
        {readOnly ? (
          <span className="set-fact">{conf.title}</span>
        ) : (
          <label className="well">
            <input
              aria-label="Title"
              value={title}
              placeholder="Malachite reader"
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => title !== w.title && set("title", title)}
              onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
            />
          </label>
        )}
      </SettingRow>
      <SettingRow label="Icon" hint={hint("A square picture in the hub, beside the title", "icon")}>
        <Select
          label="Icon"
          size="sm"
          readOnly={readOnly}
          value={w.icon}
          options={options(choices.pictures, w.icon, { value: "", label: "Malachite's mark" })}
          onChange={(v) => set("icon", v)}
        />
      </SettingRow>
      <SettingRow label="Accent" hint={hint("The colour of the reader and of an exported site", "accent")}>
        <Segmented
          label="Accent"
          readOnly={readOnly}
          value={conf.accent}
          onChange={(v) => set("accent", v)}
          options={READER_ACCENTS.map((a) => ({ value: a.value, label: a.label }))}
        />
      </SettingRow>
      <SettingRow
        label="Links"
        hint={withWrong(
          "Keys at the end of the bar, up to three: [[links]] in .paperboat/reader.toml",
          conf.wrongLinks,
        )}
      >
        <span className="set-fact">
          {conf.links.length ? `${conf.links.length} ${conf.links.length === 1 ? "link" : "links"}` : "None"}
        </span>
      </SettingRow>
      <SettingRow
        label="Start"
        hint={hint("The page the reader opens on; the contents start there when it has a toctree", "start")}
      >
        <Select
          label="Start"
          size="sm"
          readOnly={readOnly}
          value={w.start || "index.md"}
          options={options(choices.notes, w.start || "index.md")}
          onChange={(v) => set("start", v)}
        />
      </SettingRow>
      <SettingRow label="Other pages" hint={hint("The notes in no toctree: listed apart, or left out", "other_pages")}>
        <Segmented
          label="Other pages"
          readOnly={readOnly}
          value={conf.other_pages}
          onChange={(v) => set("other_pages", v)}
          options={[
            { value: "listed", label: "Listed" },
            { value: "hidden", label: "Hidden" },
          ]}
        />
      </SettingRow>
      <SettingRow
        label="On this page"
        hint={hint(
          "The page's headings at the right: open with them shown or hidden; a reader's own choice wins",
          "on_this_page",
        )}
      >
        <Segmented
          label="On this page"
          readOnly={readOnly}
          value={conf.on_this_page}
          onChange={(v) => set("on_this_page", v)}
          options={[
            { value: "shown", label: "Shown" },
            { value: "hidden", label: "Hidden" },
          ]}
        />
      </SettingRow>
      <SettingRow
        label="Margin"
        hint={hint("The note column: a narrow, calm one, today's, or one that takes the pane", "margin")}
      >
        <Segmented
          label="Margin"
          readOnly={readOnly}
          value={conf.margin}
          onChange={(v) => set("margin", v)}
          options={READER_MARGINS.map((m) => ({ value: m.value, label: m.label }))}
        />
      </SettingRow>
      <SettingRow label="Hidden" hint={hint("Folders, files and globs the reader leaves out", "hidden")}>
        <div className="reader-hidden">
          {hidden.map((p) => (
            <button
              key={p}
              type="button"
              className="chip"
              disabled={readOnly}
              aria-label={`Show ${p} again`}
              title={`Show ${p} again`}
              onClick={() => set("hidden", JSON.stringify(hidden.filter((x) => x !== p)))}
            >
              {p}
              <Icon name="remove" />
            </button>
          ))}
          {!readOnly && (
            <>
              <Select
                label="Hide a folder or file"
                size="sm"
                value=""
                options={[
                  { value: "", label: "Hide a folder or file…" },
                  ...choices.paths.filter((p) => !hidden.includes(p)).map((p) => ({ value: p, label: p })),
                ]}
                onChange={(v) => v && set("hidden", JSON.stringify([...hidden, v]))}
              />
              <label className="well">
                <input
                  aria-label="Hide a glob"
                  value={glob}
                  placeholder="diagrams/*.svg"
                  onChange={(e) => setGlob(e.target.value)}
                  onKeyDown={(e) => {
                    const typed = glob.trim();
                    if (e.key !== "Enter" || !typed) return;
                    const added = hidden.includes(typed)
                      ? undefined
                      : set("hidden", JSON.stringify([...hidden, typed]));
                    // what was typed meanwhile stays
                    void Promise.resolve(added).then(() => setGlob((g) => (g.trim() === typed ? "" : g)));
                  }}
                />
              </label>
            </>
          )}
        </div>
      </SettingRow>
      {/* shots_scale is written in the file and has no row: only what is wrong with it shows */}
      {conf.wrong.shots_scale && <div className="settings-note">{withWrong("", [conf.wrong.shots_scale])}</div>}
    </SettingsSection>
  );
}
