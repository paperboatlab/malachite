// The one file workflow (plans/2026-11-26_11-05_one_file_workflow.md): Malachite works in hubs only. Entering a hub
// or none, opening a path (a folder becomes a hub first), the unsaved note settled before the hub or file goes, Switch,
// Close, New hub, an example's copy and its package's offer, the recent list, Open, Save as.
import {
  type Example,
  exampleFromUrl,
  installOffer,
  type OfferedAddon,
  offeredAddons,
  type useToasts,
} from "@paperboatlab/ui";
import {
  baseName,
  type RecentEntry,
  recentFor,
  recentMenu,
  shell,
  tilde,
  type useOpening,
} from "@paperboatlab/ui/workspace";
import { type Dispatch, type RefObject, type SetStateAction, useEffect, useState } from "react";
import { type Found, holdsBack, type Left, type Said } from "../shared/otherWindows.ts";
import { api, type Entered, type KnownHub, type NoteData, type Workspace } from "./api.ts";
import { showsHub } from "./connection.ts";
import { createExampleOfferAdapter } from "./exampleOfferAdapter.ts";
import type { Mode } from "./commands.ts";
import { asCopy } from "./files.tsx";
import { failed, HELP, toast } from "./help.ts";
import { roundOf } from "./otherWindows.ts";
import { useDialogs } from "./state/context.tsx";
import type { Draft } from "./useDraft.ts";

/** A switch held back: a question to ask first, or a note that couldn't be saved. */
class HeldBack extends Error {
  found: Found;
  constructor(found: Found) {
    super("held back");
    this.found = found;
  }
}

/** The example this window opened (paperboat example open's ?example=…): read once, at load. */
export const opened = exampleFromUrl(location.search);

export type HubFlowOf = {
  closeTabs: (paths: string[]) => void;
  current: string | null;
  draft: RefObject<Draft | null>;
  /** The drawing open as `path`, as its surface holds it, saved or not. */
  drawn: (path: string) => string | undefined;
  dropDraft: (path: string) => void;
  saveAll: (paths?: string[]) => Promise<boolean>;
  savingOf: (path: string) => Promise<void> | undefined;
  unsavedFiles: () => string[];
  /** A file that isn't there any more: what is typed for it can't be saved into it. */
  held: (path: string) => boolean;
  /** Holds autosave back while a Don't save is on its way (useDraft.ts). */
  setAside: (is: boolean) => void;
  example: { id: string; name?: string } | undefined;
  examples: Example[];
  fail: (e: unknown, title?: string) => number;
  flush: RefObject<() => Promise<void>>;
  home: string | undefined;
  hubs: KnownHub[];
  loadRecent: () => Promise<void>;
  locked: string | undefined;
  note: NoteData | null;
  open: (p: string, side?: boolean, view?: Mode, glance?: boolean) => void;
  opener: ReturnType<typeof useOpening>;
  pending: RefObject<{ path: string; mode: Mode } | null>;
  plain: string | null;
  recent: RecentEntry[];
  reload: () => void;
  setExamples: Dispatch<SetStateAction<Example[]>>;
  setWs: Dispatch<SetStateAction<Workspace | null | undefined>>;
  show: ReturnType<typeof useToasts>["show"];
  ws: Workspace | null | undefined;
  wsRef: RefObject<string | null>;
  /** A switch this window asked for is on its way, and its answer says what opens (App.tsx). */
  switching: RefObject<boolean>;
  /** The page is loaded again, or waits, for the hub the server has now. */
  leave: (open?: string) => void;
};

export function useHubFlow(o: HubFlowOf) {
  const {
    closeTabs,
    current,
    draft,
    drawn,
    dropDraft,
    saveAll,
    savingOf,
    unsavedFiles,
    held,
    setAside,
    example,
    examples,
    fail,
    flush,
    home,
    hubs,
    loadRecent,
    locked,
    note,
    open,
    opener,
    pending,
    plain,
    recent,
    reload,
    setExamples,
    setWs,
    show,
    ws,
    wsRef,
    switching,
    leave,
  } = o;
  const { setDlg, setNotHub, setUnsaved, setAsk, offer, setOffer } = useDialogs();
  // ── the one file workflow (plans/2026-11-26_11-05_one_file_workflow.md): Malachite works in hubs only ──
  /** A hub opened (or none): its file, when one was asked for, opens in it. */
  const enter = (r: Entered) => {
    // another hub than this page's, or none: the page is loaded again, and the file asked for opens there
    if (!showsHub(r.workspace)) return leave(r.open);
    // the hub may be open here already (this hub, or the server's event came first): then the file opens now
    if (r.open) {
      if ((r.workspace?.hub ?? null) === wsRef.current) open(r.open);
      else pending.current = { path: r.open, mode: "blocks" };
    }
    setWs(r.workspace);
    setDlg("");
    loadRecent();
  };
  /** A switch asked for here. Nothing is typed into the hub that is left while it is on its way: its pages take no
   *  keys, the window's own still do. `drop`: the files Don't save was answered for, dropped once the hub goes. */
  const change = async (asked: Promise<Entered>, drop: string[] = []) => {
    const pages = document.querySelector<HTMLElement>("main.pages");
    switching.current = true;
    if (pages) pages.inert = true;
    try {
      const r = await asked;
      for (const p of drop) dropDraft(p);
      enter(r);
    } finally {
      switching.current = false;
      if (pages) pages.inert = false;
    }
  };
  // ── the hub goes for every window of it (malachite#541, shared/otherWindows.ts) ──
  /** `send`'s switch: the server holds it back while it asks the page's other windows, says what they hold on this
   *  window's event stream, and lets `send` through once all of it is answered for. `mine`: this window's files that
   *  are. */
  const through = async (send: (said: Said) => Promise<Entered>, said: Said, mine: string[]): Promise<Entered> => {
    for (;;)
      try {
        return await send(said);
      } catch (e) {
        const round = (e as { body?: { asked?: number } }).body?.asked;
        if (round === undefined) throw e;
        const found = await roundOf(round);
        // nothing left to ask (this window's own autosaved meanwhile, too): the switch goes on
        if (holdsBack(found, said.others) || unsavedFiles().some((p) => !mine.includes(p))) throw new HeldBack(found);
        said = { ...said, round };
      }
  };
  /** The toast of a note a window couldn't save when Save was answered. */
  const notSaved = ({ file, why, silent }: Left) => {
    const name = baseName(file);
    if (silent) return toast("malachite.msg.window-silent", { name });
    // the reason without the name it begins with: the title has it
    const reason = why?.startsWith(`${name} `) ? why.slice(name.length + 1).replace(/^couldn't be saved: /, "") : why;
    return toast("malachite.msg.window-unsaved", { name, why: reason ? `: ${reason}` : "" });
  };
  /** The save on its way of every one of `typed`, as a question asks about them: true once it has written them all. A
   *  question goes on by itself for that save alone (OpenDialogs.tsx). */
  const onItsWay = async (typed: string[]) => {
    const saves = typed.map(savingOf);
    if (!saves.length || !saves.every(Boolean)) return false;
    await Promise.all(saves);
    return !unsavedFiles().length;
  };
  /** A switch this window asks for: `send` its request, `run` what shows it on its way. Held back, it asks one question
   *  for this window's files and the others' at once, and goes again with the answer. */
  const leaving = (
    send: (said: Said) => Promise<Entered>,
    run: (going: () => Promise<void>) => Promise<unknown> = (going) => going(),
    failedToGo: (e: unknown) => void = fail,
  ) => {
    const go = (said: Said, mine: string[] = []) => {
      const drop = said.others?.answer === "drop";
      setAside(drop);
      void run(() => change(through(send, said, mine), drop ? mine : []))
        .catch((e) => {
          if (!(e instanceof HeldBack)) return failedToGo(e);
          const { found } = e,
            [left] = found.left;
          opener.clear();
          if (left) return void show(notSaved(left));
          setDlg("");
          const typed = unsavedFiles(),
            then = (answer: "save" | "drop") =>
              go({ others: { answer, named: found.held, silent: found.silent } }, typed);
          setUnsaved({
            closing: "the hub",
            others: found.held.length || found.silent.length ? found : undefined,
            saving: onItsWay(typed),
            then,
          });
        })
        .finally(() => setAside(false));
    };
    // with files of its own unsaved, the window hears of the others' first: one question, not one after the other
    return () => go(unsavedFiles().length ? { check: true } : {});
  };
  /** A folder or a file by its path: its hub opens; a plain folder asks to become one (NotAHub). Start, the
   *  well and Open a hub show it opening until it is open (a big hub indexes first), and a failure in place. */
  const openPath = (p: string, make = false) => {
    const go = leaving(
      (said) => api.enter({ path: p, make }, said),
      (going) => opener.open({ name: baseName(p), path: p }, going),
      (e) => {
        const nh = (e as { body?: { notHub?: { name: string; path: string } } }).body?.notHub;
        if (nh) {
          opener.clear();
          setDlg("");
          setNotHub(nh);
        } else fail(e);
      },
    );
    if (!unsavedFiles().length) return go();
    if (unsavedFiles().some(held)) {
      setDlg("");
      return go(); // asked, as before the hub closes
    }
    void saveAll().then((ok) => (ok ? go() : setDlg(""))); // a text that can't be saved keeps this hub open
  };
  /** What is typed and not yet saved asks first (Save, Don't save, Cancel), then `run`. `closing`: the Launcher takes
   *  the window, and Don't save drops what was asked about, and nothing else of the page's. */
  const guard = (closing: string | undefined, run: () => void) => {
    const typed = unsavedFiles();
    if (!(closing ? typed.length : current && typed.includes(current))) return run();
    const then = (answer: "save" | "drop") => {
      if (closing && answer === "drop") for (const p of typed) dropDraft(p);
      run();
    };
    setUnsaved({ closing, saving: onItsWay(typed), then });
  };
  const switchHub = (id: string) =>
    leaving(
      (said) => api.enter({ id }, said),
      (going) => opener.open({ name: hubs.find((h) => h.id === id)?.name ?? "the hub", hub: id }, going),
    )();
  const closeHub = () => leaving((said) => api.enter({}, said))();
  /** This window, and no other, is about to leave the hub (the Launcher takes it to another, or Open hub page): what is
   *  typed here is asked about. */
  const leaveHub = (go: () => void) => guard("the hub", () => setGoing({ go }));
  // once the page has drawn what was saved or dropped: `go` may leave it at once, and a page that still holds text asks
  // "Leave site?" of its own
  const [going, setGoing] = useState<{ go: () => void }>();
  useEffect(() => going?.go(), [going]);
  const closeFile = () =>
    current &&
    (drawn(current) !== undefined
      ? closeTabs([current]) // a drawing not saved: asked there, unless another tab holds it too
      : guard(undefined, () => {
          dropDraft(current);
          closeTabs([current]);
        }));
  const newHub = () =>
    setAsk({
      help: HELP["new-hub"],
      title: "New hub",
      label: "Name",
      ok: "Create",
      note: "It goes in ~/Documents/paperboat, and Malachite works in it.",
      run: (n) =>
        leaving(
          (said) => api.hubNew(n, said),
          (going) => opener.open({ name: n }, going),
        )(),
    });
  // the system's dialogs in a Paperboat window; in a browser, the path typed
  // the example banner's Copy: to the folder it was opened from, else one asked for as Open folder… asks
  const copyExample = (to: string) => {
    if (example)
      api
        .copyExample(example.id, to)
        .then((r) => show(toast("malachite.msg.example-copied", { path: tilde(r.path, home) })), fail);
  };
  /** A folder the shell picks, else one typed (a page in a plain browser); `at` is where to start. */
  const pickFolder = (title: string, at?: string) => {
    // a Launcher that doesn't take `at` yet starts where the system does
    const pick: ((title?: string, at?: string) => Promise<string | null>) | undefined = shell()?.pickFolder;
    return pick
      ? pick(title, at)
      : new Promise<string | null>((done) =>
          setAsk({
            help: HELP["choose-folder"],
            title,
            label: "Folder",
            placeholder: "/home/you/packages",
            value: at,
            ok: "Choose",
            run: (p) => done(p.trim() || null),
          }),
        );
  };
  // Open example: where it is, in a new window (paperboat example open). One of a package you don't have, from the
  // indexes or a link, is offered first (the kit's ExampleOffer: what the package adds, from its
  // install's dry run); Install and open installs it for you, then opens it.
  type Offer = NonNullable<typeof offer>;
  const offerExample = (o: Offer) => {
    setOffer(o);
    const said = (adds: OfferedAddon[]) => setOffer((x) => (x && x.id === o.id ? { ...x, adds } : x));
    api.examplePlan(o.pkg).then(
      (plan) => said(offeredAddons(plan)),
      () => said([]),
    );
  };
  const openExample = (id: string) =>
    api.openExample(id, opened ? (opened.to ?? null) : undefined).then(
      () => {},
      (e) => {
        const i = installOffer(e);
        if (!i) return fail(e);
        offerExample({
          id,
          name: examples.find((x) => x.id === id)?.name ?? id.split("/").pop()!,
          pkg: i.package,
          version: i.version || undefined,
        });
      },
    );
  const exampleOfferAdapter = (o: Offer) =>
    createExampleOfferAdapter(o, {
      install: (offer) => api.installExamplePackage(offer.pkg, offer.version),
      open: (offer) => api.openExample(offer.id, opened ? (opened.to ?? null) : undefined),
      installing: (offer) =>
        show({
          ...toast("malachite.msg.example-installing", { package: offer.pkg, example: offer.name }),
          state: "working",
        }),
      installed: (offer, toastId, list) => {
        setExamples(list);
        show({
          id: toastId,
          ...toast("malachite.msg.example-installed", {
            package: `${offer.pkg}${offer.version ? ` ${offer.version}` : ""}`,
            example: offer.name,
          }),
        });
      },
      failed: (offer, toastId, cause) =>
        show({
          id: toastId,
          ...failed("malachite.msg.example-not-installed", cause instanceof Error ? cause.message : cause, {
            package: offer.pkg,
          }),
        }),
      openFailed: (cause) => void fail(cause),
    });
  const copyTo = () => {
    if (opened?.to) return copyExample(opened.to);
    const sh = shell();
    if (sh) sh.pickFolder("Copy the example to a folder").then((p) => p && copyExample(p), fail);
    else setDlg("copy");
  };
  const openFolder = () => {
    const sh = shell();
    if (sh) sh.pickFolder("Open a hub or a folder").then((p) => p && openPath(p), fail);
    else setDlg("folder");
  };
  const openFile = () => {
    if (ws) return setDlg("open"); // in a hub: our picker over it
    const sh = shell();
    if (sh) sh.pickFile(["md"], "Open a note").then((p) => p && openPath(p), fail);
    else setDlg("file");
  };
  const onRecent = (e: RecentEntry) =>
    e.kind === "hub" && e.hub && hubs.some((h) => h.id === e.hub && !h.missing) ? switchHub(e.hub) : openPath(e.path);
  const recentItems = recentMenu(recentFor({ version: 1, recent }, "malachite", { folders: false }), onRecent, () => {
    api.clearRecent().then(loadRecent, fail);
  });
  /** Save as…: the text into another file in the hub (a note without the old one's id and seal: it is another
   *  note), then that file shows. Onto itself it is Save. */
  const saveAs = (to: string) => {
    if (!current) return;
    if (locked) {
      setDlg("");
      show(toast("malachite.msg.not-saved", { why: locked }));
      return;
    }
    if (to === current) {
      setDlg("");
      flush.current();
      return;
    }
    const text = asCopy(current, drawn(current) ?? draft.current?.text ?? note?.text ?? plain ?? "");
    setDlg("");
    api.save(to, text).then(() => {
      dropDraft(current); // saved as another file: a question about this one's text goes with it
      reload();
      open(to);
    }, fail);
  };
  return {
    closeFile,
    closeHub,
    copyExample,
    copyTo,
    exampleOfferAdapter,
    leaveHub,
    newHub,
    offerExample,
    onRecent,
    openExample,
    openFile,
    openFolder,
    openPath,
    pickFolder,
    recentItems,
    saveAs,
  };
}
