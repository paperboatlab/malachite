// The open hub's settings and packages: hub.toml, the packages it needs, trust, and adding or taking off one.
import { isTrustedHub } from "@paperboatlab/ui/app-server";
import { type Hub, HubError, type HubKey } from "../hub.ts";
import { answer, askAgain, needsOf, openHub, ownFolder } from "../hubPackages.ts";
import { conflictsIn, placeOf, tilde } from "../knownHubs.ts";
import { setTrusted } from "../trust.ts";
import { paperboat, unknownReopenFlag } from "../paperboatCli.ts";
import { readerConf, setReader } from "../readerConf.ts";
import { say } from "../../shared/messages.ts";
import { type HubCtx, list, type Routes, routesFor } from "./context.ts";

/** The open hub's settings as the page shows them, with where it is. */
const hubInfo = (hub: Hub) => ({
  ...hub.conf,
  root: hub.root,
  shown: tilde(hub.root),
  place: placeOf(hub.root),
  conflicts: conflictsIn(hub.root),
  ...(hub.example ? { example: hub.example } : {}),
});

/** `change` can bring the hub another `ignore`: the tree and the index then go by it (the page loads them again).
 *  Whether it did: the history's list goes by it too. */
function newIgnore({ hub, index, emit }: HubCtx, change: () => void): boolean {
  const was = hub.conf.ignore;
  change();
  if (hub.conf.ignore === was) return false;
  index.build();
  emit({ type: "files", changed: [] });
  return true;
}

export const hubRoutes: Routes<HubCtx> = {
  "GET /api/hub": async (c) => {
    if (newIgnore(c, () => c.hub.refresh()))
      try {
        c.history.excludes();
      } catch {
        // a full disk: the list is written when the hub opens again
      }
    return hubInfo(c.hub);
  },
  "POST /api/hub/config": async (c) => {
    if (newIgnore(c, () => c.hub.set(String(c.body.key) as HubKey, String(c.body.value ?? "")))) c.history.excludes();
    c.saveSoon();
    return hubInfo(c.hub);
  },
  // Settings › Hub › Reader: one key of .paperboat/reader.toml; the reader's settings as they now read
  "POST /api/hub/reader": async ({ body, hub, index, saveSoon }) => {
    setReader(hub, String(body.key ?? ""), String(body.value ?? ""));
    saveSoon(); // a version of it: the file belongs to the hub
    return readerConf(
      hub,
      index.list().map((i) => i.path),
    );
  },
  // the hub's packages as it opens (hubPackages.ts); an example installs nothing
  "POST /api/hub/packages/open": async ({ hub }) => {
    if (hub.example)
      return {
        hub: hub.conf.name,
        author: hub.conf.author,
        trusted: false,
        installed: [],
        failed: [],
        ask: [],
        clash: [],
        notice: [],
      };
    return await openHub(hub.root, (a) => paperboat(a, undefined, 30 * 60_000));
  },
  "POST /api/hub/packages/check": async ({ hub }) => {
    // the NeedsNotice's rows again, after its installs; Settings › Hub › Packages
    if (hub.example) return { notice: [], trusted: false };
    return {
      notice: await needsOf(hub.root, (a) => paperboat(a, undefined, 60_000)),
      trusted: isTrustedHub(hub.id, hub.root),
    };
  },
  "POST /api/hub/trust": async ({ body, hub }) => {
    // Trust this hub (Settings › Hub › Packages): kept in your settings, never in the hub
    hub.writable();
    const id = hub.conf.id;
    if (!id) throw new HubError(say("malachite.msg.hub-no-id", { hub: hub.name }), 409);
    await setTrusted(hub.root, body.trusted === true, (a) => paperboat(a, undefined, 60_000));
    return { trusted: isTrustedHub(id, hub.root) };
  },
  "POST /api/hub/packages/answer": async ({ body, hub }) => {
    hub.writable();
    return await answer(hub.root, (a) => paperboat(a, undefined, 30 * 60_000), {
      install: list(body.install).map(String),
      trust: body.trust === true,
      asked: list(body.asked).map((x: any) => ({ name: String(x?.name), version: String(x?.version) })),
    });
  },
  "POST /api/hub/packages/ask": async ({ body, hub }) => {
    // Install all's hub packages in a hub you don't trust: the question again
    hub.writable();
    const names = Array.isArray(body.packages) ? body.packages.map(String) : [];
    return await askAgain(hub.root, (a) => paperboat(a, undefined, 60_000), names);
  },
  "POST /api/hub/packages/install": async ({ body, hub }) => {
    // the NeedsNotice's Install: the hub's own from its folder, else from an index
    hub.writable();
    const name = String(body.package ?? ""),
      version = String(body.version ?? ""),
      from = typeof body.path === "string" ? body.path : "";
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(name) || (!from && !/^[0-9A-Za-z.+-]{1,64}$/.test(version)))
      throw new HubError(say("malachite.msg.not-a-package", { spec: `${name}@${version}` }), 400);
    // the row's path as the CLI says it (absolute), or one relative to the hub: inside the hub with links followed
    const folder = from ? ownFolder(hub.root, from) : null;
    if (from && !folder) throw new HubError(say("malachite.msg.package-not-in-folder", { path: from }), 400);
    const args = folder
      ? ["package", "install", "--from", folder, "--hub", hub.root]
      : ["package", "install", `${name}@${version}`];
    const reopen = body.reopen === true;
    // what it would update first, for the page to ask about: a dry run changes nothing. With `reopen`, an older
    // Paperboat that doesn't know `--reopen` is asked again without it (so the answer has no `ends`, and the page
    // opens the Launcher instead).
    if (body.dry) {
      if (!reopen) return await paperboat([...args, "--dry-run"], undefined, 120_000);
      try {
        return await paperboat([...args, "--reopen", "--dry-run"], undefined, 120_000);
      } catch (e) {
        if (!unknownReopenFlag(e)) throw e;
        return await paperboat([...args, "--dry-run"], undefined, 120_000);
      }
    }
    // the hub's own in a hub you don't trust: the question again (a toolkit unticked), never a straight install
    if (folder) {
      const again = await askAgain(hub.root, (a) => paperboat(a, undefined, 60_000), [name]);
      if (!again.trusted) return { ask: again };
    }
    return await paperboat(reopen ? [...args, "--reopen"] : args, undefined, 30 * 60_000);
  },
  // Settings › Hub › Packages, Add to this hub… and ×: the packages you have; one added goes in
  // hub.toml [packages] at ^ the version you have; × takes an entry off, never uninstalling (the Launcher's Packages page)
  "GET /api/packages/installed": async () => {
    const all: { name?: unknown; version?: unknown }[] = await paperboat(["package", "list"], undefined, 60_000);
    return (Array.isArray(all) ? all : [])
      .map((p) => ({ name: String(p.name ?? ""), version: String(p.version ?? "") }))
      .filter((p) => p.name);
  },
  ...routesFor(["POST /api/hub/packages/add", "POST /api/hub/packages/takeoff"], async ({ body, route, hub }) => {
    const name = String(body.package ?? "");
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(name)) throw new HubError(say("malachite.msg.package-name", { name }), 400);
    if (route.endsWith("/add")) {
      const all: { name?: unknown; version?: unknown }[] = await paperboat(["package", "list"], undefined, 60_000);
      const have = (Array.isArray(all) ? all : []).find((p) => p.name === name);
      if (!have) throw new HubError(say("malachite.msg.package-not-yours", { name }), 404);
      if (name in hub.packages()) throw new HubError(say("malachite.msg.package-in-hub", { name, hub: hub.name }), 409);
      hub.setPackage(name, JSON.stringify(`^${String(have.version)}`));
    } else if (!hub.setPackage(name, null))
      throw new HubError(say("malachite.msg.package-not-in-hub", { name, hub: hub.name }), 404);
    return { notice: await needsOf(hub.root, (a) => paperboat(a, undefined, 60_000)) };
  }),
};
