// The examples: list, open, the package one needs (its dry run and install), and copying one out as a hub.
import path from "node:path";
import { paperboatVersion } from "../control.ts";
import { HubError, detach, exampleAbove } from "../hub.ts";
import { exampleId, examples, folderArg, packageName, paperboat } from "../paperboatCli.ts";
import { say } from "../../shared/messages.ts";
import { type Ctx, type Routes, Reply, refusal } from "./context.ts";

/** Whether `package install <name> --hub <hub>` installs for you and lists the package in the hub: Paperboat 0.19.1 and
 *  newer (before, --hub asked for one of the hub's own packages, and the install was refused). */
const listsInHubs = (version: string | null) => {
  const [major, minor, patch] = (version ?? "").split(/[.+-]/).map(Number);
  return major > 0 || minor > 19 || (minor === 19 && patch >= 1);
};

export const exampleRoutes: Routes<Ctx> = {
  // Ctrl+K's Open example: <name>: none without the CLI. It opens where it is (the
  // examples checkout or GitHub's cache) in a new window, whose banner offers to copy it to `to`: the page's
  // (an example's window passes its own on, null: none), else the open hub's parent folder, where the
  // user keeps hubs (into the hub itself would nest one hub in another)
  // The examples of packages you don't have come too (--index; a paperboat without it: the rest).
  // Opening one answers 409 with the install the CLI says; /plan says what that install would add (its dry run)
  // and /install installs it for you (as the Launcher would), then lists the examples again. One that needs a newer
  // Malachite, or Paperboat first, answers 409 with the CLI's `needs_app`.
  "GET /api/examples": async () => await examples(),
  "POST /api/examples/open": async ({ body, current }) => {
    const cur = current();
    const to = "to" in body ? body.to : cur && !cur.hub.example && path.dirname(cur.hub.root); // never into the examples' folder
    try {
      return await paperboat(["example", "open", exampleId(body.id), ...(to == null ? [] : ["--to", folderArg(to)])]);
    } catch (e) {
      const { install, needs_app } = (e as { extra?: { install?: unknown; needs_app?: unknown } }).extra ?? {};
      if (install && typeof install === "object")
        return new Reply(409, {
          ...refusal(say("malachite.msg.example-needs-package", { error: (e as Error).message })),
          install,
        });
      if (needs_app && typeof needs_app === "object") return new Reply(409, { error: (e as Error).message, needs_app });
      throw e;
    }
  },
  "POST /api/examples/plan": async ({ body }) =>
    await paperboat(["package", "install", packageName(body.package), "--dry-run"], undefined, 120_000),
  "POST /api/examples/install": async ({ body, current }) => {
    const name = packageName(body.package),
      version = String(body.version ?? "");
    if (version && !/^[0-9A-Za-z.+-]{1,64}$/.test(version))
      throw new HubError(say("malachite.msg.not-a-version", { version }), 400);
    const hub = current()?.hub; // your hub, open: the package is listed in it too (an example's is never written)
    const lists = hub && !hub.example && listsInHubs(await paperboatVersion());
    await paperboat(
      ["package", "install", version ? `${name}@${version}` : name, ...(lists ? ["--hub", hub.root] : [])],
      undefined,
      30 * 60_000,
    );
    return await examples();
  },
  // the banner's Copy: into <to>/<its folder>, made a hub of its own, then opened in a new window
  "POST /api/examples/copy": async ({ body }) => {
    const to = folderArg(body.to),
      within = exampleAbove(to);
    if (within) throw new HubError(say("malachite.msg.not-into-example", { example: within.id }));
    const copy = await paperboat(["example", "copy", exampleId(body.id), "--to", to]);
    detach(copy.path);
    return { ...copy, session: await paperboat(["app", "open", "malachite", copy.path]) };
  },
};
