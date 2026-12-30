// New note from a template…: the kit
// Dialog lists every installed template by its package, each row its first heading and file, with a look at how the
// chosen one starts; Next… hands it on, and the name is asked as New note asks it (the kit's AskDialog, in App).
// Words: templateWords.ts.
import { ChoiceList, composing, Dialog, DialogList, DialogWork, Icon, Key, Panel } from "@paperboatlab/ui";
import { useState } from "react";
import { templateFoot, templateRows, type TemplateRow, type TemplateShelf } from "./templateWords.ts";

export function TemplatePicker({
  shelf,
  onNext,
  onClose,
}: {
  shelf: TemplateShelf[];
  onNext: (row: TemplateRow) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const rows = templateRows(shelf, filter);
  const on = rows.find((r) => r.key === chosen) ?? rows[0]; // the first, until one is chosen (or the filter hides it)
  const pick = (r: TemplateRow | undefined) => {
    if (r) {
      onClose();
      onNext(r);
    }
  };
  const next = () => pick(on);
  return (
    <Dialog
      type="finder"
      title="New note from a template"
      onClose={onClose}
      foot={templateFoot(shelf)}
      mainKey={
        <Key size="sm" kind="primary" disabled={!on} onClick={next}>
          Next…
        </Key>
      }
    >
      <DialogList
        name="Templates"
        showName={false}
        width={340}
        find={
          <label className="well ask">
            <Icon name="search" />
            <input
              autoFocus
              value={filter}
              placeholder="Find a template"
              aria-label="Find a template"
              onChange={(e) => setFilter(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !composing(e) && next()}
            />
          </label>
        }
      >
        <ChoiceList
          label="Templates"
          look="pick"
          groupIcon="package"
          chosen={on?.key ?? null}
          onChoose={setChosen}
          onPick={(k) => pick(rows.find((r) => r.key === k))}
          onEnter={(k) => pick(rows.find((r) => r.key === k))}
          rows={rows.map((r) => ({ key: r.key, head: r.title, sub: r.file, icon: "file", group: r.group }))}
        />
      </DialogList>
      <DialogWork>
        <Panel name={on?.file ?? "Preview"} fill>
          {on && (
            <pre className="template-look" aria-label={`How ${on.title} starts`}>
              {on.look}
            </pre>
          )}
        </Panel>
      </DialogWork>
    </Dialog>
  );
}
