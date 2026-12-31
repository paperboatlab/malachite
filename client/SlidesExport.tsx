// Export… on a note's slides: PDF or HTML at the left, name and folder at the right. The file goes into the hub. No
// folder is asked where it can't: a guest and an example, which is only read, download it, an example in a Paperboat
// window saves it where Save asks, and a window that can't make a PDF itself prints.
import {
  Dialog,
  DialogList,
  DialogWork,
  Icon,
  type IconName,
  Key,
  Panel,
  SettingRow,
  SettingsSection,
} from "@paperboatlab/ui";
import { useState } from "react";
import type { SlideProblem } from "../shared/slides.ts";
import { HELP } from "./help.ts";
import { problemWords } from "./SlidesKey.tsx";

export type SlidesKind = "pdf" | "html";

const KINDS: { id: SlidesKind; label: string; icon: IconName }[] = [
  { id: "pdf", label: "PDF", icon: "file-pdf" },
  { id: "html", label: "HTML", icon: "file-code" },
];

/** Where each block of each slide stands on the page, by its slide block key: what an export is laid out by. */
export const laidSlides = () =>
  [...document.querySelectorAll(".slides > .slide")].map((s) =>
    Object.fromEntries(
      [...s.querySelectorAll<HTMLElement>("[data-laid]")].map((b) => [
        b.dataset.key ?? b.dataset.at!,
        b.dataset.laid!.split(" ").map(Number),
      ]),
    ),
  );

export function SlidesExport({
  kind: first,
  note,
  folder: of,
  slides,
  downloads,
  saves,
  prints,
  taken,
  problems,
  onExport,
  onClose,
}: {
  /** The kind it opens on. */
  kind: SlidesKind;
  /** The note's name without its ending: the file's, unless another is typed. */
  note: string;
  /** The note's folder in the hub, "" for the top. */
  folder: string;
  /** How many slides. */
  slides: number;
  /** A guest, or an example in a browser: what is made comes to their computer. */
  downloads: boolean;
  /** An example in a Paperboat window: Save asks where it goes. */
  saves: boolean;
  /** This window can't make a PDF: its print window does. */
  prints: boolean;
  /** Whether the hub has a file at this path: saving there replaces it. */
  taken: (path: string) => boolean;
  /** What doesn't fit, or is missing: nothing is exported meanwhile. */
  problems: SlideProblem[];
  /** `path`: where in the hub it goes; absent, it is downloaded or printed, under `name`. */
  onExport: (kind: SlidesKind, name: string, path: string | undefined) => void;
  onClose: () => void;
}) {
  const [kind, setKind] = useState(first);
  const [name, setName] = useState(note);
  const [folder, setFolder] = useState(of);
  const print = kind === "pdf" && prints,
    here = !downloads && !saves && !print;
  const stem = name.trim().replace(new RegExp(`\\.${kind}$`, "i"), ""),
    file = `${stem}.${kind}`,
    at = folder.trim().replace(/^\/+|\/+$/g, ""),
    path = at ? `${at}/${file}` : file;
  const ok =
    !problems.length &&
    !!stem &&
    !/[\\/]/.test(stem) &&
    !stem.startsWith(".") &&
    !at.split("/").some((p) => p.startsWith("."));
  const replaces = ok && here && taken(path);
  const done = () => ok && onExport(kind, file, here ? path : undefined);
  return (
    <Dialog
      type="finder"
      title="Export the slides"
      className="slides-export"
      help={HELP.note}
      foot={
        problems.length
          ? `Before it can be exported: ${problemWords(problems[0])}${problems.length > 1 ? `, and ${problems.length - 1} more` : ""}`
          : undefined
      }
      onClose={onClose}
      mainKey={
        <Key size="sm" kind={replaces ? "danger" : "primary"} disabled={!ok} onClick={done}>
          {replaces ? "Replace" : "Export"}
        </Key>
      }
    >
      <DialogList name="Kinds of export" showName={false}>
        <nav className="settings-nav" aria-label="Kinds of export">
          {KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              aria-current={k.id === kind ? "page" : undefined}
              onClick={() => setKind(k.id)}
            >
              <Icon name={k.icon} />
              {k.label}
            </button>
          ))}
        </nav>
      </DialogList>
      <DialogWork>
        <Panel name={KINDS.find((k) => k.id === kind)!.label} fill>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: Enter in a field does what the window's key says */}
          <div
            className="settings-page"
            onKeyDown={(e) => e.key === "Enter" && (e.target as Element).tagName === "INPUT" && done()}
          >
            <SettingsSection>
              {!print && (
                <SettingRow label="Name">
                  <label className="well sm">
                    <input aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
                    <em>.{kind}</em>
                  </label>
                </SettingRow>
              )}
              {here && (
                <SettingRow label="Folder">
                  <label className="well sm">
                    <input
                      aria-label="Folder"
                      value={folder}
                      placeholder="The hub's top"
                      onChange={(e) => setFolder(e.target.value)}
                    />
                  </label>
                </SettingRow>
              )}
            </SettingsSection>
            <p className="settings-note">
              {kind === "html"
                ? "One file that opens in any browser without a connection. Plots zoom and 3D parts turn; code does not run."
                : `${slides} ${slides === 1 ? "page, one for the slide" : "pages, one for each slide"}. Plots, 3D parts and what cells put out are pictures in it.`}
              {print && " Your browser's print window opens: choose Save as PDF there."}
              {downloads && !print && " It is downloaded to this computer."}
            </p>
          </div>
        </Panel>
      </DialogWork>
    </Dialog>
  );
}
