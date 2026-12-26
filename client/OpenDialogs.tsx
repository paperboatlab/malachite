// The workflow's dialogs: Open and Save as over a hub, a typed path, Copy to, a folder that isn't a hub, the
// unsaved note before the hub or the file goes, a name or a yes, and New note from a template.
import { AskDialog, HelpScope, hubsWindow } from "@paperboatlab/ui";
import type { FileEntry } from "@paperboatlab/ui/files";
import { OpenFile, SaveFile } from "@paperboatlab/ui/hub";
import { baseName, NotAHub, TypedPath, Unsaved } from "@paperboatlab/ui/workspace";
import { useEffect, type JSX } from "react";
import type { KnownHub, Workspace } from "./api.ts";
import type { Mode } from "./commands.ts";
import { extOf } from "./files.tsx";
import { HELP } from "./help.ts";
import { kitHub } from "./SettingsDialog.tsx";
import { useDialogs } from "./state/context.tsx";
import { TemplatePicker } from "./TemplatePicker.tsx";
import type { TemplateRow, TemplateShelf } from "./templateWords.ts";

export type OpenDialogsProps = {
  copyExample: (to: string) => void;
  current: string | null;
  describe: (e: FileEntry) => JSX.Element | undefined;
  dropAll: () => void;
  dropDraft: (path?: string) => void;
  entries: FileEntry[];
  saveAll: (paths?: string[]) => Promise<boolean>;
  unsavedFiles: () => string[];
  /** A file that isn't there any more, whose words go into another file (`saveElsewhere`, then `then`). */
  held: (path: string) => boolean;
  saveElsewhere: (path: string, then: () => void) => void;
  hubs: KnownHub[];
  nameFromTemplate: (t: TemplateRow) => void;
  open: (p: string, side?: boolean, view?: Mode, glance?: boolean) => void;
  openFolder: () => void;
  openPath: (p: string, make?: boolean) => void;
  saveAs: (to: string) => void;
  shelf: TemplateShelf[];
  ws: Workspace | null | undefined;
};

export function OpenDialogs(o: OpenDialogsProps) {
  const {
    copyExample,
    current,
    describe,
    dropAll,
    dropDraft,
    held,
    saveElsewhere,
    entries,
    hubs,
    nameFromTemplate,
    open,
    openFolder,
    openPath,
    saveAll,
    saveAs,
    shelf,
    unsavedFiles,
    ws,
  } = o;
  const { dlg, notHub, unsaved, ask, picking, setDlg, setNotHub, setUnsaved, setAsk, setPicking } = useDialogs();
  // after the dialog's own effect, which chooses the whole value
  useEffect(() => {
    const field = document.activeElement;
    if (ask?.chosen && field instanceof HTMLInputElement) field.setSelectionRange(...ask.chosen);
  }, [ask]);
  // what Save and Don't save are about: before the hub goes every file with unsaved text, else the one that closes
  const one = unsaved?.path ?? current;
  const asked = () => (unsaved?.closing ? unsavedFiles() : one ? [one] : []);
  /** Saves `paths`, then `then`: a gone file's words go into another file first. A save that failed goes no further:
   *  the text stays, its toast says why (#530). */
  const save = (paths: string[], then: () => void) => {
    const lost = paths.find(held),
      rest = paths.filter((p) => p !== lost);
    if (lost) return saveElsewhere(lost, () => save(rest, then));
    void saveAll(paths).then((ok) => ok && then());
  };
  const first = asked()[0],
    more = asked().length - 1;
  return (
    <>
      {dlg === "open" && ws && (
        <HelpScope id={HELP["open-from-hub"]}>
          <OpenFile
            what="a note"
            types={["md"]}
            kinds="Notes"
            hub={kitHub(
              hubs.find((h) => h.id === ws.hub) ?? { id: ws.hub, name: ws.name, shown: ws.root, place: "local" },
            )}
            list={async () => entries}
            describe={describe}
            onOpen={(p) => {
              setDlg("");
              open(p);
            }}
            onClose={() => setDlg("")}
          />
        </HelpScope>
      )}
      {dlg === "save" && ws && current && (
        <HelpScope id={HELP["save-to-hub"]}>
          <SaveFile
            what={extOf(current) === "md" ? "the note" : "the file"}
            types={[extOf(current)]}
            name={baseName(current).replace(/\.[^.]+$/, "")}
            hub={kitHub(
              hubs.find((h) => h.id === ws.hub) ?? { id: ws.hub, name: ws.name, shown: ws.root, place: "local" },
            )}
            list={async () => entries}
            onSave={saveAs}
            onClose={() => setDlg("")}
          />
        </HelpScope>
      )}
      {(dlg === "folder" || dlg === "file") && (
        <HelpScope id={HELP["typed-path"]}>
          <TypedPath
            title={dlg === "folder" ? "Open folder" : "Open a local file"}
            what={dlg}
            onOpen={(p) => openPath(p)}
            onClose={() => setDlg("")}
          />
        </HelpScope>
      )}
      {dlg === "copy" && (
        <HelpScope id={HELP["typed-path"]}>
          <TypedPath
            title="Copy the example to a folder"
            onOpen={(p) => {
              setDlg("");
              copyExample(p);
            }}
            onClose={() => setDlg("")}
          />
        </HelpScope>
      )}
      {notHub && (
        <HelpScope id={HELP["not-a-hub"]}>
          <NotAHub
            name={notHub.name}
            onMake={() => {
              openPath(notHub.path, true);
              setNotHub(null);
            }}
            // the Hubs window where a Launcher can draw it; else another folder
            onOpenHub={() => {
              setNotHub(null);
              (hubsWindow(ws?.root) ?? openFolder)();
            }}
            onClose={() => setNotHub(null)}
          />
        </HelpScope>
      )}
      {unsaved && first && (
        <HelpScope id={HELP.unsaved}>
          <Unsaved
            name={more > 0 ? `${baseName(first)} and ${more} more` : baseName(first)}
            closing={unsaved.closing}
            onSave={() => {
              const then = unsaved.then,
                paths = asked();
              setUnsaved(null);
              save(paths, then);
            }}
            onDiscard={() => {
              const then = unsaved.then;
              setUnsaved(null);
              if (unsaved.closing) dropAll();
              else dropDraft(one ?? undefined);
              then();
            }}
            onClose={() => setUnsaved(null)}
          />
        </HelpScope>
      )}
      {ask && <AskDialog ask={ask} onClose={() => setAsk(null)} />}
      {picking && (
        <HelpScope id={HELP["template-picker"]}>
          <TemplatePicker shelf={shelf} onNext={nameFromTemplate} onClose={() => setPicking(false)} />
        </HelpScope>
      )}
    </>
  );
}
