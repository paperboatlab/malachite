// The window's dialogs: Switch app (Alt A), Ctrl K's search, the offer of an example's package, and Settings.
import {
  type Command,
  type Example,
  exampleFooter,
  firstSteps,
  HelpScope,
  Search,
  type SearchItem,
} from "@paperboatlab/ui";
import type { EditorSettings } from "@paperboatlab/ui/editor";
import { AppSwitcher, type SharedSettings, type SwitchItem, type useSettings } from "@paperboatlab/ui/workspace";
import type { ReactNode } from "react";
import type { HubConf, Workspace } from "./api.ts";
import type { Mode } from "./commands.ts";
import type { RegistryApp } from "./files.tsx";
import { GUIDE_ITEMS, HELP } from "./help.ts";
import { usePaperboatRows } from "./paperboatRows.ts";
import { FIRST, hubSteps } from "./searchItems.ts";
import { type HubPageActs, SettingsDialog, settingRows } from "./SettingsDialog.tsx";
import { useDialogs } from "./state/context.tsx";

export type WindowDialogsProps = {
  appFor: (p: string) => RegistryApp | undefined;
  apps: RegistryApp[];
  commands: Command[];
  editor: EditorSettings;
  example: { id: string; name?: string } | undefined;
  examples: Example[];
  hub: HubConf | null;
  hubPageActs: HubPageActs;
  /** The offer to install an example's package (the kit's useExampleOffer). */
  offer: ReactNode;
  /** The dialog about what installing a hub's need would update (useHubNeeds). */
  needsOffer: ReactNode;
  locked: string | undefined;
  /** What Ctrl K's rows from Paperboat's list do here (paperboatRows.ts). */
  fromPaperboat: Omit<Parameters<typeof usePaperboatRows>[0], "searching" | "sharedView">;
  open: (p: string, side?: boolean, view?: Mode, glance?: boolean) => void;
  openApp: (app: string, p: string, copy: boolean) => Promise<number | void>;
  searchItems: () => SearchItem[];
  set: ReturnType<typeof useSettings>[1];
  setEditor: (next: EditorSettings) => void;
  shared: SharedSettings;
  sharedView?: import("@paperboatlab/ui/workspace").SharedHub;
  switchTo: (it: Extract<SwitchItem, { kind: "app" }>) => Promise<number | void>;
  ws: Workspace | null | undefined;
};

export function WindowDialogs(o: WindowDialogsProps) {
  const {
    appFor,
    apps,
    commands,
    editor,
    example,
    examples,
    hub,
    hubPageActs,
    offer,
    needsOffer,
    locked,
    open,
    openApp,
    searchItems,
    set,
    setEditor,
    shared,
    switchTo,
    ws,
  } = o;
  const { settings, search, switcher, setSettings, setSearch, setSwitcher } = useDialogs();
  const fromPaperboat = usePaperboatRows({ ...o.fromPaperboat, searching: search, sharedView: o.sharedView });
  const found = search
    ? [...searchItems(), ...fromPaperboat.items, ...settingRows((page) => setSettings(page)), ...GUIDE_ITEMS]
    : [];
  return (
    <>
      {switcher && (
        <HelpScope id={HELP["app-switcher"]}>
          <AppSwitcher
            items={switcher}
            example={!!example}
            labels={o.sharedView?.labels ?? Object.fromEntries(apps.map((a) => [a.name, a.label]))}
            onClose={() => setSwitcher(null)}
            onApp={(it) => {
              setSwitcher(null);
              void switchTo(it);
            }}
            onFile={(p) => {
              setSwitcher(null);
              const app = appFor(p);
              if (app) void openApp(app.name, p, false);
              else open(p);
            }}
          />
        </HelpScope>
      )}
      {search && (
        <HelpScope id={HELP.search}>
          <Search
            items={found}
            app="malachite"
            footer={(sel) => exampleFooter(examples, sel)}
            start={firstSteps(ws ? hubSteps(found) : FIRST.none, found)}
            onClose={() => setSearch(false)}
          />
        </HelpScope>
      )}
      {fromPaperboat.offer && <HelpScope id={HELP["example-offer"]}>{fromPaperboat.offer}</HelpScope>}
      {offer && <HelpScope id={HELP["example-offer"]}>{offer}</HelpScope>}
      {needsOffer}
      {settings && (
        <HelpScope id={HELP.settings}>
          <SettingsDialog
            key={settings}
            page={settings}
            onClose={() => setSettings(null)}
            shared={shared}
            set={set}
            editor={editor}
            setEditor={setEditor}
            commands={commands}
            hub={hub}
            locked={locked}
            on={hubPageActs}
          />
        </HelpScope>
      )}
    </>
  );
}
