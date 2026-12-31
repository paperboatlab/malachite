// The open hub's needs (its NeedsNotice): the packages it asks for, each with its install, and the answer to a hub's question about them.
import type { useToasts } from "@paperboatlab/ui";
import { useNeeds } from "@paperboatlab/ui/packages";
import { useRef, useState } from "react";
import { api, type HubPackages } from "./api.ts";
import { guest } from "./guest.ts";
import { failed, news, toast } from "./help.ts";
import { installedToast } from "./hubAsk.ts";
import type { HubNeedRow } from "./hubNotice.ts";
import { useDialogs } from "./state/context.tsx";

/** The NeedsNotice's one key: the open hub (its name the key's context). */
export const NEEDS = "hub";
/** One of the hub's packages that didn't install: why, as the kit takes it from what the CLI said, and Details for all
 *  of it. */
export const refusedToast = (hub: string, x: { name: string; version: string; why: string }) =>
  failed("malachite.msg.hub-package-failed", x.why, { name: x.name, version: x.version, hub });

/** The hub's [packages] that `paperboat package check` can't read (a range it doesn't take): said, in its
 *  words, rather than nothing at all, since none of the hub's needs can be checked then. A CLI with no package
 *  command (older than hub packages) says "no command 'package'": that is the CLI's age, not the list (#386). */
export const unreadToast = (hub: string, e: unknown) => {
  const why = String((e as Error)?.message ?? e);
  const old = /no command '[^']*'/.exec(why);
  return old
    ? toast("malachite.msg.hub-packages-old-cli", { hub, error: old[0] })
    : failed("malachite.msg.hub-packages-unreadable", why, { hub });
};

export type HubNeedsOf = {
  fail: (e: unknown, title?: string) => number;
  show: ReturnType<typeof useToasts>["show"];
  /** Something is still running here (said before closing to update). */
  working?: () => boolean;
};

export function useHubNeeds(o: HubNeedsOf) {
  const { fail, show, working } = o;
  const { setHubAsk } = useDialogs();
  // its NeedsNotice: the hub's needs, each with its install; hidden until it opens again.
  // The kit's useNeeds holds them: one key, the open hub; each install's work on its row (installing,
  // done, refused in the kit's words, Details the whole), then the hub checked again
  // what an install is asked with: the version offered, and the hub's own folder where it is the hub's
  const asked = (r: HubNeedRow) => ({
    package: r.install!.package,
    version: r.install!.version,
    ...((r.path ?? r.install!.path) ? { path: r.install!.path ?? r.path } : {}),
  });
  const needs = useNeeds<HubNeedRow, string>({
    check: () => api.hubPackagesCheck().then((c) => c.notice),
    // one that wants a newer Malachite, or Paperboat first, is asked about before it; with --reopen, one key updates and reopens
    ...(guest
      ? {}
      : {
          plan: (r: HubNeedRow) => api.hubPackagesPlan(asked(r), { reopen: true }),
          app: {
            id: "malachite",
            label: "Malachite",
            open: () => void api.showApps().catch(fail),
            ...(working && { working }),
          },
          paperboat: { key: "Update Paperboat", run: () => void api.showUpdate().catch(fail) },
        }),
    install: async (r, work) => {
      work.line("checking it fits…");
      if (!guest && work.apps.includes("malachite")) {
        const done = await api.hubPackagesInstall(asked(r), { reopen: true });
        if (done?.ask?.ask.length) setHubAsk(done.ask);
        return false;
      }
      const done = await api.hubPackagesInstall(asked(r));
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
  // the question stays until its answer is there, its keys busy: Paperboat may refuse the trust, and then nothing
  // installs and the person answers again
  const [answering, setAnswering] = useState(false);
  const answerHub = (o: HubPackages, install: string[], trust: boolean) => {
    if (answering) return;
    setAnswering(true);
    api
      .hubPackagesAnswer({ install, trust, asked: o.ask.map((a) => ({ name: a.name, version: a.version })) })
      .then(
        (r) => {
          setHubAsk(null);
          r.installed.forEach((x) => show(news(installedToast(o.hub, x))));
          r.failed.forEach((x) => show(refusedToast(o.hub, x)));
          setRows(r.notice);
        },
        (e) => {
          // with nothing to trust or install there is nothing to answer again: Open without them always gets out
          if (!trust && !install.length) setHubAsk(null);
          fail(e);
        },
      )
      .finally(() => setAnswering(false));
  };
  /** Installs, one after another, each its row's work; the hub checked again after one went in. */
  const installNeeds = (rows: HubNeedRow[]) => needs.install(NEEDS, rows);
  return { answerHub, answering, hubNeeds, installNeeds, needs, needsHub };
}
