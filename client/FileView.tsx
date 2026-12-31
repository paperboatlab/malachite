// A file that isn't a note, shown in its tab: another app's (open it there; in an example, or copy it out), a picture,
// a video or a sound, a 3D file, a CSV's plot, a results file's, and its text in the kit's editor.
import { isWebPage, Key, WebPageBar } from "@paperboatlab/ui";
import { type DocStates, Editor, languageFor, type Session } from "@paperboatlab/ui/editor";
import { FileIcon } from "@paperboatlab/ui/files";
import { baseName, isPbr } from "@paperboatlab/ui/workspace";
import { EditorView, type KeyBinding } from "@codemirror/view";
import { type ReactNode, useMemo } from "react";
import type { Lang } from "../shared/langs.ts";
import { api } from "./api.ts";
import { CsvPlot } from "./CsvPlot.tsx";
import { Mesh } from "./EmbedCards.tsx";
import { extOf, isMesh, mediaOf, ownerOf, type RegistryApp } from "./files.tsx";
import { guest } from "./guest.ts";
import { MediaEmbed } from "./Media.tsx";
import type { CodeLook } from "./Note.tsx";
import { ResultsFile } from "./ResultsEmbed.tsx";

// the editor asks the hub's running session (lint, complete): /api/ask answers only while one runs
const SESSIONS: Record<Lang, Session> = {
  julia: { request: (op, args) => api.ask("julia", op, args) },
  python: { request: (op, args) => api.ask("python", op, args) },
};

/** A file that isn't a note: another app's (its name and type), an image, or text in the kit's editor
 *  with its language, linted and completed by the hub's session for Julia and Python. */
export function FileView({
  path,
  text,
  look,
  readOnly,
  keys,
  onChange,
  media,
  kept,
  apps,
  onApp,
  example = false,
  states,
  editorKey,
  onView,
  onLines,
  version,
  changed = () => undefined,
}: {
  /** The file's time in the list: a 3D file and a results file are read again when it changes. */
  version?: number;
  /** Any file's time in the list: a results file's source may have changed since it ran. */
  changed?: (path: string) => number | undefined;
  states?: DocStates;
  /** The key of the file's editor, the same while it is renamed or moved (steadyKeys.ts). */
  editorKey?: number;
  onLines?: (lines: number) => void;
  onView?: (v: EditorView | null) => void;
  path: string;
  text: string | null;
  look: CodeLook;
  readOnly?: boolean;
  keys: readonly KeyBinding[];
  onChange: (t: string) => void;
  media: (p: string, alt: string) => ReactNode;
  /** The bytes of a file that is gone: its picture, video or sound is drawn from them. */
  kept?: Blob;
  apps: readonly RegistryApp[];
  onApp: (app: string, copy: boolean) => void;
  /** An example: its app's Copy to as well, as an embed's card has (a hub's file only opens there: opening never
   *  makes a file, and a copy beside Open in took a click meant for it). */
  example?: boolean;
}) {
  const lines = useMemo(() => {
    if (!onLines) return;
    const count = (view: EditorView) => {
      const doc = view.state.doc;
      onLines(doc.lines - (doc.line(doc.lines).length === 0 ? 1 : 0));
    };
    return {
      count,
      extension: EditorView.updateListener.of((u) => {
        if (u.docChanged) count(u.view);
      }),
    };
  }, [onLines]);
  const t = extOf(path),
    o = ownerOf(path),
    owner = o?.label,
    language = languageFor(path);
  const app = o && apps.find((a) => a.name === o.name);
  const session =
    language.runtime === "julia" || language.runtime === "python" ? SESSIONS[language.runtime] : undefined;
  return (
    <div className="fileview">
      {(owner || mediaOf(path) || text === null) && (
        <div className="fcard">
          <FileIcon name={path} />
          <b>{baseName(path)}</b>
          <small>
            {app
              ? example
                ? `${owner}'s file: open it there as the example, or copy it out to work on it alone.`
                : `${owner}'s file: open it there on this hub.`
              : owner && guest
                ? `${owner}'s file: Malachite shows its text.`
                : owner
                  ? `${owner} draws this once it is installed (paperboat app install ${owner.toLowerCase()}); until then Malachite shows its text.`
                  : mediaOf(path)
                    ? `a ${mediaOf(path) === "image" ? "picture" : mediaOf(path)} in the hub`
                    : isMesh(path)
                      ? "a mesh in the hub"
                      : isPbr(path)
                        ? "a results file in the hub"
                        : "a file in the hub"}
          </small>
          {app && (
            <span className="fcard-keys">
              <Key
                size="sm"
                icon="link-external"
                onClick={() => onApp(app.name, false)}
                title={
                  example
                    ? `${owner} opens this example and this file`
                    : `${owner} opens this hub and this file; what you change is in the hub`
                }
              >
                Open in {owner}
              </Key>
              {example && (
                <Key
                  size="sm"
                  icon="copy"
                  onClick={() => onApp(app.name, true)}
                  title={`A copy in ${owner}'s own folder, outside the example`}
                >
                  Copy to {owner}
                </Key>
              )}
            </span>
          )}
        </div>
      )}
      {mediaOf(path) && (kept ? <MediaEmbed path={path} alt="" from={kept} /> : media(path, ""))}
      {isMesh(path) && <Mesh path={path} version={version} />}
      {isPbr(path) && <ResultsFile path={path} version={version} changed={changed} apps={apps} onApp={onApp} />}
      {t === "csv" && text !== null && <CsvPlot text={text} />}
      {isWebPage(path) && !guest && <WebPageBar path={path} />}
      {text !== null && (
        <div className="fedit">
          <Editor
            key={`${editorKey ?? path}:${extOf(path)}`} // its language is its name's
            path={path}
            states={states}
            extra={lines?.extension}
            onView={(v) => {
              onView?.(v);
              if (v) lines?.count(v);
            }}
            value={text}
            language={language}
            session={session}
            settings={look.settings}
            appTheme={look.appTheme}
            ariaLabel={`${baseName(path)}, ${language.label}`}
            readOnly={readOnly}
            keys={keys}
            onChange={onChange}
          />
        </div>
      )}
    </div>
  );
}
