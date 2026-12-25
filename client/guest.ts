// The page opened from another computer, on a hub shared with `malachite --share` (server/share.ts): the server says so
// on <html>. What others can't do there isn't shown, or says why; the server refuses it all the same. In Malachite's own
// window `guest` is null.
import type { Command } from "@paperboatlab/ui";
import type { HubData } from "@paperboatlab/ui/hub";
import type { SettingsIO } from "@paperboatlab/ui/workspace";

export const appBase = typeof document === "undefined" ? "" : (document.documentElement.dataset.base ?? "");
const said = typeof document === "undefined" ? undefined : document.documentElement.dataset.guest;
/** What the server says of running cells from here: with the page, then first on each event stream, since a share's
 *  host gives and takes the right while the page is open. "julia": Julia's; "cells": all; "no-cells": none. */
let cells = said;
const toldCells = new Set<() => void>();
export const onCells = (f: () => void) => {
  toldCells.add(f);
  return () => void toldCells.delete(f);
};
export const cellsSaid = () => cells;
export function sayCells(now: string) {
  if (!said || now === cells) return;
  cells = now;
  for (const f of toldCells) f();
}
/** Others' page, and whether cells run from it now; null: Malachite's own window. */
export const guest: { readonly cells: boolean } | null = said
  ? {
      get cells() {
        return cells === "cells" || cells === "julia";
      },
    }
  : null;

let shared = !!guest || (typeof document !== "undefined" && "shared" in document.documentElement.dataset);
/** Others are on this hub too, here or in the window of the computer that shares it: a change that comes in is
 *  someone's typing, and not this window's to undo. In the sharing computer's own window it begins and ends with
 *  `paperboat share`, while the window is open (useLive.ts). */
export const sharedHub = () => shared;
export const setSharedHub = (on: boolean) => void (shared = on);

/** Why others' page can't go on as it is (Disconnected.tsx). */
export type Gone = "signed-out" | "hub-closed";
export const GONE: Record<Gone, "malachite.msg.share-sign-in" | "malachite.msg.share-hub-closed"> = {
  "signed-out": "malachite.msg.share-sign-in",
  "hub-closed": "malachite.msg.share-hub-closed",
};
/** What a refusal with this message says of it. */
export const goneBy = (id: string | undefined): Gone | undefined =>
  guest && id ? (Object.keys(GONE) as Gone[]).find((g) => GONE[g] === id) : undefined;

/** Why a cell doesn't run from here, or undefined: it does. */
export const noCells = () =>
  guest && !guest.cells
    ? "Cells run only on the computer that shares this hub, unless Malachite is started there with --share-cells"
    : undefined;

/** Why the whole hub isn't restored from here, or undefined: it is. */
export const NO_WHOLE_HUB = guest ? "The whole hub is restored only on the computer that shares it" : undefined;

/** What the page asks for by itself and others don't get: what it goes on with instead, as if there were none. */
const NONE: Record<string, unknown> = {
  "GET /api/recent": { version: 1, recent: [] },
  "POST /api/recent": {},
  "GET /api/hubs": [],
  "GET /api/apps": [],
  "GET /api/examples": [],
  "GET /api/templates": [],
  "GET /api/sessions": [],
  "POST /api/hub/packages/open": {
    hub: "",
    author: "",
    trusted: false,
    installed: [],
    failed: [],
    ask: [],
    clash: [],
    notice: [],
  },
};
/** The answer to a request others don't send, or undefined: send it. */
export const unasked = (method: string, url: string): unknown => {
  if (!guest) return undefined;
  const request = `${method} ${url.split("?")[0]}`;
  // a cell can still be written
  if (request === "GET /api/runtimes" && !guest.cells)
    return { sessions: [], runtimes: ["julia", "python"].map((name) => ({ name, version: "" })) };
  return structuredClone(NONE[request]);
};

/** The commands others haven't: other hubs and folders, and the computer's apps, packages and runtimes. */
const OFF =
  /^(file\.(open|openFolder|recent|saveAs|closeWorkspace)|note\.(fromTemplate|makePackage|runtimes)|reader\.export|hub\.switch|example:.*)$/;
const CELL_COMMANDS = /^note\.(runall|restart\..*)$/;

/** Signs out of a hub shared by Paperboat, which holds the sign-in for every app; undefined where there is no sign-out:
 *  Malachite's own window and a `--share` page. */
export const signOut = appBase
  ? () => {
      const form = document.createElement("form");
      form.method = "post";
      form.action = appBase.slice(0, -"malachite".length) + "auth/sign-out";
      document.body.append(form);
      form.submit();
    }
  : undefined;

const fromHub = async (what: string) => {
  const r = await fetch(`${appBase.slice(0, -"malachite".length)}api/launcher/${what}`);
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
  return r.json();
};
/** What a shared hub holds, for the page's own hub window: the route of the Paperboat that shares it. */
export const hubData = appBase ? (): Promise<HubData> => fromHub("overview") : undefined;
/** Paperboat's list as others get it; none on a `--share` page. */
export const guestList = async (): Promise<unknown> => (appBase ? (await fromHub("list")).rows : []);

/** The window's commands as others have them. */
export const guestCommands = (commands: Command[]): Command[] => {
  if (!guest) return commands;
  const why = noCells();
  return [
    ...commands,
    ...(signOut
      ? [{ id: "file.signOut", label: "Sign out of shared hub", menu: "file", group: "session", run: signOut }]
      : []),
  ]
    .filter((c) => (appBase && c.id === "hub.switch") || !OFF.test(c.id))
    .map((c) => (why && CELL_COMMANDS.test(c.id) ? { ...c, enabled: false, why } : c));
};

export const cellRestriction = (lang: string) =>
  cells === "julia" && lang !== "julia" ? "Only Julia is enabled in this hub." : noCells();

const KEY = "malachite.guest.settings";
const kept = (): Record<string, unknown> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
};
/** Others' settings (the theme, the sizes, the editor): in their own browser, never the computer's settings.json. */
export const guestSettings: SettingsIO = {
  get: async () => kept(),
  put: async (patch) => {
    const was = kept(),
      { $fill: fill, ...set } = patch as Record<string, unknown>;
    const now = { ...was, ...set, ...(fill ? was : {}), rev: (Number(was.rev) || 0) + 1 };
    localStorage.setItem(KEY, JSON.stringify(now));
    return now;
  },
};
