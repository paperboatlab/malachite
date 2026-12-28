// Opening and closing tabs: a file opened in a tab or the preview tab, the preview kept, tabs closed with their neighbour shown.
import { afterClose, type EditorSettings, openTab } from "@paperboatlab/ui/editor";
import { type Dispatch, type RefObject, type SetStateAction, useCallback, useEffect, useRef } from "react";
import { api } from "./api.ts";
import type { Mode } from "./commands.ts";
import { useLayout, useTabs } from "./state/context.tsx";

export type TabActionsOf = {
  currentRef: RefObject<string | null>;
  editor: EditorSettings;
  loadRecent: () => Promise<void>;
  saveAll: (paths?: string[]) => Promise<boolean>;
  setMode: Dispatch<SetStateAction<Mode>>;
  strip: string[];
  unsavedFiles: () => string[];
  /** A tab that no other file takes: its file is gone, and the window holds what showed of it. */
  held: (path: string) => boolean;
  /** Asks what becomes of the words held for such a file, or of a drawing, then `then`. */
  ask: (path: string, then: () => void) => void;
  /** The drawings not yet saved (keptDrawings.ts): a tab holding one is marked, and asks before it goes. */
  drawings: {
    held: (path: string) => string[];
    lost: (closing: string[], strip: string[]) => string | undefined;
  };
};

export function useTabActions(o: TabActionsOf) {
  const { ask, currentRef, drawings, editor, held, loadRecent, saveAll, setMode, strip, unsavedFiles } = o;
  const { tabs, setTabs, current, setCurrent, preview, setPreview, pinned, setPinned } = useTabs();
  const { setPage } = useLayout();
  /** Opens a file in a tab (to the side: kept, beside the current one, not shown); a note opens in Blocks unless asked
   *  (its source). `glance`: in the preview tab (Settings › Editor › Preview tabs off: kept). At most 12 kept tabs. */
  const strip_ = useRef({ tabs, current, preview, pinned, previews: true });
  strip_.current = { tabs, current, preview, pinned, previews: editor.previewTabs };
  const open = useCallback(
    (p: string, side = false, view: Mode = "blocks", glance = false) => {
      setPage("notes");
      if (!side) {
        setMode(view);
        api.opened(p).then(loadRecent, () => {});
      } // Open recent's files
      const was = strip_.current;
      // a gone file's tab stays, and one with a drawing not saved: the window holds them
      const dirty = (p: string) => held(p) || drawings.held(p).length > 0;
      const how = { keep: side || !glance || !was.previews, pinned: was.pinned, dirty, limit: 12 };
      const next = openTab(was, p, how);
      strip_.current = { ...was, ...next, current: side ? was.current : p };
      setTabs(next.tabs);
      setPreview(next.preview);
      if (!side) setCurrent(p);
    },
    [loadRecent],
  );
  /** A look: the file in the preview tab. */
  const glance = useCallback((p: string) => open(p, false, "blocks", true), [open]);
  /** The preview becomes a normal tab, where it is. */
  const keep = useCallback((p: string | null) => {
    setPreview((v) => (p !== null && v === p ? null : v));
  }, []);
  // a drawing has no keystroke and waits for Save or Done: a press in it keeps the preview, so the next look never takes
  // it away
  useEffect(() => {
    const press = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.(".dg-file, .dg-surf")) keep(currentRef.current);
    };
    document.addEventListener("pointerdown", press, true);
    return () => document.removeEventListener("pointerdown", press, true);
  }, [keep]);
  /** Closes tabs (kit tabs.ts): what is typed in them is saved first, a tab whose text can't be saved stays, and a
   *  closed shown one's neighbour shows. */
  const shown = useRef({ strip, current });
  shown.current = { strip, current };
  const closeTabs = (paths: string[]) => {
    const drawn = drawings.lost(paths, shown.current.strip); // never written by itself: asked, one at a time
    if (drawn) return ask(drawn, () => closeTabs(paths));
    const close = (gone: string[]) => {
      const { strip, current } = shown.current;
      const next = afterClose(strip, current, gone);
      setTabs(next.tabs);
      setCurrent(next.current);
      setPinned((s) => new Set([...s].filter((t) => !gone.includes(t))));
    };
    const typed = unsavedFiles().filter((p) => paths.includes(p));
    if (!typed.length) return close(paths);
    const lost = typed.find(held); // a gone file's words can't be saved into it
    if (lost) return ask(lost, () => closeTabs(paths));
    void saveAll(typed).then(() => {
      const left = unsavedFiles();
      const gone = paths.filter((p) => !left.includes(p));
      if (gone.length) close(gone);
    });
  };
  return { closeTabs, glance, keep, open };
}
