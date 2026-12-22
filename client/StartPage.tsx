// The Start page, while no hub is open: the kit's Start, with the recent hubs, Open and New hub.
import { hubsWindow } from "@paperboatlab/ui";
import { type RecentEntry, Start } from "@paperboatlab/ui/workspace";
import type { Workspace } from "./api.ts";
import { HELP } from "./help.ts";

import type { useOpening } from "@paperboatlab/ui/workspace";
export type StartPageProps = {
  home: string | undefined;
  newHub: () => void;
  onRecent: (e: RecentEntry) => void;
  openFile: () => void;
  openFolder: () => void;
  opener: ReturnType<typeof useOpening>;
  recent: RecentEntry[];
  ws: Workspace | null | undefined;
};

export function StartPage(o: StartPageProps) {
  const { home, newHub, onRecent, openFile, openFolder, opener, recent, ws } = o;
  // the Hubs window, where a Launcher can draw it: a Start page is on no folder
  const connect = hubsWindow();
  return (
    <main className="pages">
      <div className="bay">
        <section className="panel start" aria-label="Start" data-help={HELP.start}>
          {ws === null && (
            <Start
              app="Malachite"
              noun="note"
              nouns="notes"
              hubs
              hubOnly
              recent={recent}
              home={home}
              opening={opener.opening}
              onOpenFolder={openFolder}
              onOpenFile={openFile}
              onNew={connect ?? openFolder}
              onConnect={connect}
              onNewHub={newHub}
              onRecent={onRecent}
            />
          )}
        </section>
      </div>
    </main>
  );
}
