// A shared hub's page (guest.ts) that can't go on as it is: the sign-in ended (its time, or a new developer code), or
// the hub was closed on its computer. What is typed stays, and is saved before the page loads again.
import { Dialog, Key } from "@paperboatlab/ui";
import { useEffect, useState } from "react";
import { listen } from "./api.ts";
import { guest } from "./guest.ts";
import { HELP } from "./help.ts";

type Gone = "signed-out" | "hub-closed";

/** `save`: what is typed here, written; false when some wasn't. */
export function GuestGone({ save }: { save: () => Promise<boolean> }) {
  const [gone, setGone] = useState<Gone | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(
    () =>
      guest
        ? listen((e) => {
            if (e.type === "signed-out" || e.type === "hub-closed") setGone(e.type);
          })
        : undefined,
    [],
  );
  if (!gone) return null;
  const again = async () => {
    const ok = await save().catch(() => false);
    setFailed(!ok);
    if (ok) location.reload();
  };
  return (
    <Dialog
      help={HELP["server-gone"]} // a developer option has no page of its own
      title={gone === "signed-out" ? "Sign in again" : "The hub is closed"}
      wait
      onClose={() => setGone(null)}
      actions={
        <>
          {gone === "signed-out" && <Key onClick={() => window.open("/", "_blank")}>Sign in, in a new tab</Key>}
          <Key kind="primary" onClick={() => void again()}>
            Save and reload
          </Key>
        </>
      }
    >
      <p>
        {gone === "signed-out"
          ? "Your sign-in here ended. Sign in in a new tab, then come back to this one: what you typed is still here, and is saved then."
          : "The computer that shares this hub closed it, or opened another. Once it is open there again, what you typed here can be saved."}
      </p>
      {failed && (
        <p role="alert">
          Not saved yet: {gone === "signed-out" ? "sign in in the new tab first" : "the hub isn't open there"}.
        </p>
      )}
    </Dialog>
  );
}
