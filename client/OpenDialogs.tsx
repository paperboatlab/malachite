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
import { SilentQuestion } from "./SilentQuestion.tsx";
import { kitHub } from "./SettingsDialog.tsx";
import { useDialogs } from "./state/context.tsx";
import { TemplatePicker } from "./TemplatePicker.tsx";
import type { TemplateRow, TemplateShelf } from "./templateWords.ts";

export type OpenDialogsProps = {
  copyExample: (to: string) => void;
  current: string | null;
  describe: (e: FileEntry) => JSX.Element | undefined;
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
  // what Save and Don't save are about here: before the hub goes every file with unsaved text, else the one that closes
  const one = unsaved?.path ?? current;
  const asked = () => (unsaved?.theirsOnly ? [] : unsaved?.closing ? unsavedFiles() : one ? [one] : []);
  // what the question names: those, and before the hub goes the other windows' too (malachite#541)
  const theirs = unsaved?.others?.held.flatMap((h) => h.files.map((f) => f.path)) ?? [];
  const names = [...new Set([...asked(), ...theirs])];
  const [first] = names,
    name = names.length > 1 ? `${baseName(first)} and ${names.length - 1} more` : first && baseName(first),
    silent = !!unsaved?.others?.silent.length;
  /** Saves `paths`, then `then("save")`: a gone file's words go into another file first. A save that failed goes no
   *  further: the text stays, its toast says why (#530). */
  const save = () => {
    const then = unsaved!.then,
      paths = asked();
    setUnsaved(null);
    const go = (rest: string[]) => {
      const lost = rest.find(held),
        more = rest.filter((p) => p !== lost);
      if (lost) return saveElsewhere(lost, () => go(more));
      void saveAll(rest).then((ok) => ok && then("save"));
    };
    go(paths);
  };
  // what is typed is dropped by `then`: before the hub goes, only once it does
  const discard = () => {
    const then = unsaved!.then;
    setUnsaved(null);
    then("drop");
  };
  // what was asked about was saved or dropped without an answer: with nothing left to ask the question goes, and it
  // goes on only for the save that was on its way as it asked. Saved or dropped in another way, say by another window's
  // answer, it does nothing: what was to follow is too old by then.
  const nothing = !!unsaved?.closing && !first && !silent;
  useEffect(() => {
    if (!nothing) return;
    setUnsaved(null);
    void unsaved.saving?.then((wrote) => wrote && unsaved.then("save"));
  }, [nothing]);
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
      {unsaved && (first || silent) && (
        <HelpScope id={HELP.unsaved}>
          {silent ? (
            <SilentQuestion name={name} onSave={save} onDiscard={discard} onClose={() => setUnsaved(null)} />
          ) : (
            <Unsaved
              name={name!}
              closing={unsaved.closing}
              onSave={save}
              onDiscard={discard}
              onClose={() => setUnsaved(null)}
            />
          )}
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
