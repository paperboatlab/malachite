// The window while another hub than its own is open and something here isn't saved (connection.ts "switched"): it keeps
// that and sends it nowhere. Its own opened again, from here or from any window, and it goes on and saves; or the changes
// are let go and it loads for what is open. The dialog is the kit's; what is open and what isn't saved is read here.
import { OtherPlace as OtherPlaceDialog } from "@paperboatlab/ui/workspace";
import { useEffect, useState, useSyncExternalStore } from "react";
import { api, type Workspace } from "./api.ts";
import { onWay, wayNow } from "./connection.ts";
import { HELP } from "./help.ts";

type Props = {
  /** The hub the window is on. */
  own: Workspace;
  /** The files with typing not yet in them, the shown one's first. */
  unsaved: () => { path: string; text: string }[];
  /** Its own opened again, the other hub's windows asked first (hubFlow.ts). */
  onBack: (root: string) => Promise<unknown>;
  /** The changes let go, and the window loaded for what is open. */
  onDiscard: () => void;
};

/** `asking`: the question about the other hub's windows shows, and this one steps aside for it. */
export function OtherPlace({ asking, ...props }: Props & { asking: boolean }) {
  const way = useSyncExternalStore(onWay, wayNow);
  return way === "switched" && !asking ? <Waiting {...props} /> : null;
}

function Waiting({ own, unsaved, onBack, onDiscard }: Props) {
  // what is open: asked, and asked again as well as heard, since an event can be missed. Undefined: not answered yet
  const [there, setThere] = useState<Workspace | null>();
  useEffect(() => {
    const ask = () =>
      void api.openNow().then(
        (v) => setThere(v.workspace),
        () => setThere((was) => was ?? null),
      );
    ask();
    const t = setInterval(ask, 2000);
    return () => clearInterval(t);
  }, []);
  if (there === undefined) return null;
  const texts = unsaved();
  return (
    <OtherPlaceDialog
      app="Malachite"
      own={own}
      open={there}
      files={texts.map((t) => t.path)}
      help={HELP["server-gone"]}
      onBack={() => onBack(own.root)}
      onDiscard={onDiscard}
      text={() => {
        if (!texts.length) return null;
        return texts.length > 1 ? texts.map((t) => `${t.path}\n${t.text}`).join("\n\n") : texts[0].text;
      }}
    />
  );
}
