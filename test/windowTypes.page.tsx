// The page windowTypes.test.ts drives: every window of Malachite's own (the kit tests its own), each with more in it than fits
// in a low window. One window a load, named after the #; its server is stood in for by `fetch`.
import "@paperboatlab/ui/tokens.css";
import "@paperboatlab/ui/ui.css";
import "../client/app.css";
import { applyScale } from "@paperboatlab/ui";
import { type ReactNode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { AddToHub } from "../client/AddToHub.tsx";
import { look } from "../client/connection.ts";
import { Disconnected } from "../client/Disconnected.tsx";
import { HubQuestion } from "../client/HubQuestion.tsx";
import { usePictureEditor } from "../client/Media.tsx";
import { RemoveHub } from "../client/RemoveHub.tsx";
import { RestoreDialog } from "../client/Side.tsx";
import { SilentQuestion } from "../client/SilentQuestion.tsx";
import { TemplatePicker } from "../client/TemplatePicker.tsx";

const nothing = () => {};
const done = async () => {};
const many = <T,>(n: number, of: (i: number) => T) => Array.from({ length: n }, (_, i) => of(i));
const SENTENCE = "The arm swings up by energy shaping and is caught by the linear controller near the top.";

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
const note = (from: number) => many(60, (i) => `${i < from ? SENTENCE : `${i}: ${SENTENCE}`}\n`).join("");
/** What the server says to each window; `lost` throws, as a network gone does, and `other` is another app's page. */
const answer = (name: string) => async (input: RequestInfo | URL) => {
  const url = String(input);
  if (url.includes("/api/packages/installed"))
    return json(many(30, (i) => ({ name: `control-toolbox-${i}`, version: "0.3.1" })));
  if (url.includes("/api/version-diff"))
    return json({
      id: "v1",
      path: "notes/swing-up.md",
      before: note(20),
      after: note(40),
      files: many(30, (i) => ({
        path: `notes/experiments/swing-up-run-${i}.md`,
        status: "modified",
        added: 12,
        removed: 3,
      })),
    });
  if (name === "stopped") return new Response("<html></html>", { status: 404 });
  throw new TypeError("no network");
};

/** A picture for the editor: larger than any window. */
function png() {
  const c = document.createElement("canvas");
  c.width = 1600;
  c.height = 1200;
  const g = c.getContext("2d")!;
  g.fillStyle = "#7a8";
  g.fillRect(0, 0, 1600, 1200);
  return c.toDataURL();
}

function Picture() {
  const editor = usePictureEditor({
    keys: { of: () => 0, at: () => undefined, moved: nothing },
    saved: nothing,
    unsaved: nothing,
  });
  useEffect(() => editor.edit("media/rig.png", png()), []);
  return editor.dialog;
}

function Lost({ unsaved }: { unsaved: number }) {
  useEffect(() => void look(), []);
  return <Disconnected unsaved={() => many(unsaved, (i) => ({ path: `notes/run-${i}.md`, text: note(0) }))} />;
}

const restore = (
  <RestoreDialog
    version={{ id: "v1", time: "2026-12-29T14:05:00Z", author: "Ana", what: "12 files changed" }}
    path=""
    onClose={nothing}
    onRestored={nothing}
    saveFirst={async () => true}
    fail={() => 0}
  />
);

const WINDOWS: Record<string, () => ReactNode> = {
  addToHub: () => <AddToHub hub="Furuta Lab" inHub={[]} onAdd={done} onClose={nothing} onFail={nothing} />,
  hubQuestion: () => (
    <HubQuestion
      hub="Furuta Lab"
      author="Ana"
      ask={many(12, (i) => ({
        name: `furuta-blocks-${i}`,
        version: "1.0.0",
        update: false,
        adds: "4 blocks, 2 templates",
        native: i === 0,
        ticked: i > 0,
      }))}
      onAnswer={nothing}
    />
  ),
  removeHub: () => (
    <RemoveHub
      hub="Furuta Lab"
      brought={{
        remove: many(12, (i) => ({ name: `furuta-blocks-${i}`, version: "1.0.0" })),
        stays: [{ name: "control", why: "another hub asks for it" }],
      }}
      onRemove={nothing}
      onClose={nothing}
    />
  ),
  restore: () => restore,
  leave: () => <SilentQuestion name="swing-up.md" onSave={nothing} onDiscard={nothing} onClose={nothing} />,
  stopped: () => <Lost unsaved={0} />,
  stoppedUnsaved: () => <Lost unsaved={3} />,
  templates: () => (
    <TemplatePicker
      shelf={many(3, (p) => ({
        name: `lab-${p}`,
        package: `lab-notes-${p}`,
        version: "1.2.0",
        hub: null,
        notes: many(8, (i) => ({
          file: `templates/experiment-${p}-${i}.md`,
          title: `Experiment log ${p}.${i}`,
          look: many(40, (l) => `${l}. ${SENTENCE}`).join("\n"),
        })),
      }))}
      onNext={nothing}
      onClose={nothing}
    />
  ),
  picture: () => <Picture />,
};

const name = location.hash.slice(1);
window.fetch = answer(name);
Object.assign(window, { windows: Object.keys(WINDOWS), applyScale });
createRoot(document.getElementById("root")!).render(<>{WINDOWS[name]?.()}</>);
