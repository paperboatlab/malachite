// The open hub's needs (its NeedsNotice): the packages it asks for, each with its install, and the answer to a hub's question about them.
import type { useToasts } from "@paperboatlab/ui";
import { useNeeds } from "@paperboatlab/ui/packages";
import { useRef } from "react";
import { api, type HubPackages } from "./api.ts";
import { failed, news } from "./help.ts";
import { cliSaid, installedToast } from "./hubAsk.ts";
import type { HubNeedRow } from "./hubNotice.ts";
import { useDialogs } from "./state/context.tsx";

/** The NeedsNotice's one key: the open hub (its name the key's context). */
export const NEEDS = "hub";
/** One of the hub's packages that didn't install: the first line of what the CLI said, and Details for all of it. */
export const refusedToast = (hub: string, x: { name: string; version: string; why: string }) =>
  failed("malachite.msg.hub-package-failed", cliSaid(x.why), { name: x.name, version: x.version, hub });

export type HubNeedsOf = {
  fail: (e: unknown, title?: string) => number;
  show: ReturnType<typeof useToasts>["show"];
};

export function useHubNeeds(o: HubNeedsOf) {
  const { fail, show } = o;
  const { setHubAsk } = useDialogs();
  // its NeedsNotice: the hub's needs, each with its install; hidden until it opens again.
  // The kit's useNeeds holds them: one key, the open hub; each install's work on its row (installing,
  // done, refused in the kit's words, Details the whole), then the hub checked again
  const needs = useNeeds<HubNeedRow, string>({
    check: () => api.hubPackagesCheck().then((c) => c.notice),
    install: async (r, work) => {
      work.line("checking it fits…");
      const done = await api.hubPackagesInstall({
        package: r.install!.package,
        version: r.install!.version,
        ...((r.path ?? r.install!.path) ? { path: r.install!.path ?? r.path } : {}),
      });
      if (done?.ask) {
        // the hub's own in a hub you don't trust: its question again
        if (done.ask.ask.length) setHubAsk(done.ask);
        return false;
      }
    },
  });
  const hubNeeds = needs.entries.find((e) => e.key === NEEDS);
  const needsHub = useRef(""); // the open hub's name, as its notice says it
  const setRows = (rows: HubNeedRow[]) => {
    if (needs.has(NEEDS)) needs.put(NEEDS, needsHub.current, rows);
  };
  const answerHub = (o: HubPackages, install: string[], trust: boolean) => {
    setHubAsk(null);
    api
      .hubPackagesAnswer({ install, trust, asked: o.ask.map((a) => ({ name: a.name, version: a.version })) })
      .then((r) => {
        r.installed.forEach((x) => show(news(installedToast(o.hub, x))));
        r.failed.forEach((x) => show(refusedToast(o.hub, x)));
        setRows(r.notice);
      }, fail);
  };
  /** Installs, one after another, each its row's work; the hub checked again after one went in. */
  const installNeeds = (rows: HubNeedRow[]) => needs.install(NEEDS, rows);
  return { answerHub, hubNeeds, installNeeds, needs, needsHub };
}
