// Ctrl K's rows from Paperboat's list: the other apps and their examples, and what is not installed, with the window
// that installs it (the kit's usePaperboatRows).
import { usePaperboatRows as useRows, type useToasts } from "@paperboatlab/ui";
import type { SharedHub } from "@paperboatlab/ui/workspace";
import { api, listen } from "./api.ts";
import { guest, guestList } from "./guest.ts";
import { APP } from "./help.ts";

export const usePaperboatRows = (o: {
  searching: boolean;
  sharedView: SharedHub | undefined;
  openOther: (app: string) => void;
  openExample: (id: string) => void;
  offerExample: (e: { id: string; name: string; package: string }) => void;
  /** A package was installed: its examples are among the window's now. */
  installed: (examples: Awaited<ReturnType<typeof api.examples>>) => void;
  show: ReturnType<typeof useToasts>["show"];
  fail: (e: unknown) => void;
}) =>
  useRows({
    app: APP,
    read: guest ? guestList : api.list,
    listen,
    searching: o.searching,
    plan: api.examplePlan,
    install: async (pkg, version) => o.installed(await api.installExamplePackage(pkg, version || undefined)),
    show: o.show,
    guest: guest ? { apps: o.sharedView?.targets.map((t) => t.app) ?? [] } : undefined,
    openApp: o.openOther,
    showApps: () => void api.showApps().catch(o.fail),
    openExample: o.openExample,
    offerExample: o.offerExample,
  });
