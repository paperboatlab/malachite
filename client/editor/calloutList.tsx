// The list of callout kinds at the caret, after `[!` at a line's start or Insert callout. It is the kit's Search, as the
// list of '[[' is: its field narrows by names and other names, Enter or a click takes one, Esc leaves what was typed.
import { Search } from "@paperboatlab/ui";
import type { EditorView } from "prosemirror-view";
import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { CALLOUT_KINDS, kindName } from "../../shared/reader/callouts.ts";
import { leaveTyped, takeKind } from "./rules.ts";

export function CalloutList({
  view,
  line,
  onClose,
}: {
  view: EditorView;
  /** Where it opens, as '[[' does: the caret's line. */
  line: { top: number; bottom: number; left: number; limit?: number };
  onClose: () => void;
}) {
  const typed = useRef(""), // what is in the field
    taken = useRef(false);
  const take = (kind: string) => {
    taken.current = true;
    takeKind(view, kind, typed.current);
    view.focus();
  };
  // `tip]` typed to its end is that callout, no row picked, as typed in the note; a word that is no kind is a note's
  // biome-ignore lint/correctness/useExhaustiveDependencies: the list is made anew each time it opens
  useLayoutEffect(() => {
    const input = ({ target }: Event) => {
      if (!(target instanceof HTMLInputElement) || !target.closest("[data-search]")) return;
      typed.current = target.value;
      const word = /^([\w-]+)\]$/.exec(target.value)?.[1];
      if (!word) return;
      flushSync(onClose);
      take(word);
    };
    window.addEventListener("input", input);
    return () => window.removeEventListener("input", input);
  }, []);
  return (
    <Search
      line={line}
      action="insert"
      placeholder="Type to filter kinds"
      items={CALLOUT_KINDS.map((k) => ({
        id: `callout-${k.kind}`,
        label: kindName(k.kind),
        alias: k.aliases,
        group: "Callouts",
        icon: k.icon,
        run: () => take(k.kind),
      }))}
      onClose={() => {
        onClose();
        // the list closes before it runs the row picked: a microtask comes after that run and before the next key
        queueMicrotask(() => {
          if (!taken.current) leaveTyped(view, typed.current);
          view.focus();
        });
      }}
    />
  );
}
