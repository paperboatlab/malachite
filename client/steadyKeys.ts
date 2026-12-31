// A key for each file's editor that stays with the file when it is renamed or moved (malachite#561): an editor keyed by
// it isn't drawn anew, so the caret, the focus and what an input method is composing stay while the name changes.
import { useState } from "react";

export type SteadyKeys = ReturnType<typeof useSteadyKeys>;

export function useSteadyKeys() {
  const [keys] = useState(() => {
    const of = new Map<string, number>();
    let last = 0;
    return {
      of(path: string) {
        let key = of.get(path);
        if (key === undefined) of.set(path, (key = ++last));
        return key;
      },
      /** The name the file with `key` has now; none once another file took it. */
      at(key: number) {
        for (const [p, k] of of) if (k === key) return p;
      },
      /** `from` (a file or a folder) is called `to` now. */
      moved(from: string, to: string) {
        for (const [p, key] of [...of]) {
          if (p !== from && !p.startsWith(`${from}/`)) continue;
          of.delete(p);
          of.set(to + p.slice(from.length), key);
        }
      },
    };
  });
  return keys;
}
