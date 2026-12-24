// A menu at the pointer (a right-click): the kit's, which keeps it inside the window.
import { ActionMenu, type ActionPoint, type MenuEntry } from "@paperboatlab/ui";
import { useState } from "react";

export function PointerMenu({
  at,
  label,
  entries,
  onClose,
}: {
  at: ActionPoint;
  label: string;
  entries: MenuEntry[];
  onClose: () => void;
}) {
  // what had the focus gets it back, unless the entry that ran put it elsewhere (a new cell)
  const [had] = useState(() => document.activeElement);
  const close = () => {
    onClose();
    if (had instanceof HTMLElement && document.activeElement?.closest(".menu")) had.focus({ preventScroll: true });
  };
  return <ActionMenu open point={at} entries={entries} aria-label={label} onClose={close} />;
}
