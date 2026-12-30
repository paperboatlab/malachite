// The window while its Malachite doesn't answer (connection.ts, malachite#558), and others' page whose sign-in ended,
// whose hub was closed, or who was taken out of it. It goes on by itself once its own hub answers, so there is nothing
// to choose: the dialog says what it waits for and whether something typed isn't saved, and gives that to read and to
// copy. A window that another hub took the server from has a dialog of its own (OtherPlace.tsx).
import { copyText, Dialog, Key, NoConnection, windowControls } from "@paperboatlab/ui";
import { HubGone } from "@paperboatlab/ui/hub";
import { useEffect, useState, useSyncExternalStore } from "react";
import { look, lostSince, onWay, takenOutBy, type Way, wayNow } from "./connection.ts";
import { appBase, guest } from "./guest.ts";
import { HELP } from "./help.ts";

/** A start again takes a moment: a loss is said once it lasts this long, and as Malachite stopped after a minute. */
const SAY_MS = 700,
  STOPPED_MS = 60_000;

/** The hub's own address, which asks who comes in: above the app's, where Paperboat shares it (`/h/<id>/`). */
const SIGN_IN = `${appBase}/../`;

type Said = Exclude<Way, "here" | "switched">;
const TITLE: Record<Said, string> = {
  lost: "Malachite isn't answering",
  other: "Malachite stopped",
  "signed-out": "Sign in again",
  "hub-closed": "The hub is closed",
  "taken-out": "Taken out of this hub",
};
/** A removed guest reads the kit's words (HubGone). */
const WORDS: Record<Exclude<Said, "taken-out">, string> = {
  lost: "This window keeps trying, and goes on by itself once Malachite answers.",
  other:
    "Another hub, or another app, answers at this window's address now. The window can't go on with it: copy what you need, then reload.",
  "signed-out":
    "Your sign-in here ended. Sign in in a new tab, and this one goes on by itself: what you typed is still here, and is saved then.",
  "hub-closed":
    "The computer that shares this hub closed it, or opened another. Once it is open there again, this window goes on by itself.",
};

/** `unsaved`: what is typed and not yet in its file, the shown one's first. */
export function Disconnected({ unsaved, live }: { live?: boolean; unsaved: () => { path: string; text: string }[] }) {
  const way = useSyncExternalStore(onWay, wayNow);
  const [closed, setClosed] = useState<Way | null>(null); // by who reads it: it isn't opened again for each save
  const [, redraw] = useState(0);
  const [tried, setTried] = useState(false);
  const [copied, setCopied] = useState("");
  useEffect(() => {
    setTried(false);
    setCopied("");
    if (way === "here") return setClosed(null);
    const at = [SAY_MS, STOPPED_MS].map((ms) =>
      setTimeout(() => redraw((n) => n + 1), Math.max(0, lostSince() + ms - Date.now()) + 1),
    );
    return () => at.forEach(clearTimeout);
  }, [way]);
  const lasted = Date.now() - lostSince();
  // a live page goes on taking what is typed: it only says so. The kit's line waits its own moment, so it stands here
  // while the server answers too
  if (live && (way === "here" || way === "lost")) return <NoConnection up={way === "here"} onTry={() => void look()} />;
  if (way === "here" || way === "switched" || way === closed || (way === "lost" && lasted < SAY_MS)) return null;
  const out = way === "taken-out",
    ended = way === "signed-out" || way === "hub-closed" || out,
    stopped = way === "lost" && lasted >= STOPPED_MS,
    texts = unsaved(),
    win = windowControls();
  const copy = (path: string, text: string) => copyText(text).then((copied) => setCopied(copied ? path : ""));
  // with typed texts to read and copy it is a sheet, whose keys stand in its title bar and whose × closes it. Else
  // there is only the news and its keys: a question
  const sheet = texts.length > 0;
  const again =
    way === "other" ? (
      <Key kind="primary" onClick={() => location.reload()}>
        Reload
      </Key>
    ) : (
      <Key kind="primary" onClick={() => void look().then(() => setTried(true))}>
        Try now
      </Key>
    );
  const others = [
    way === "signed-out" && (
      <Key key="sign-in" kind={sheet ? "quiet" : undefined} onClick={() => window.open(SIGN_IN, "_blank")}>
        Sign in, in a new tab
      </Key>
    ),
    win && !guest && (
      <Key key="close" kind={sheet ? "quiet" : undefined} onClick={() => win.close()}>
        Close window
      </Key>
    ),
  ];
  return (
    <Dialog
      type={sheet ? "sheet" : "question"}
      help={HELP["server-gone"]}
      title={stopped ? TITLE.other : TITLE[way]}
      wait={!out}
      onClose={() => ended && setClosed(way)}
      mainKey={sheet && !out ? again : undefined}
      quietKey={sheet && !out ? others : undefined}
      actions={
        sheet ? undefined : out ? (
          <Key kind="primary" onClick={() => setClosed(way)}>
            Close
          </Key>
        ) : (
          <>
            {others}
            {again}
          </>
        )
      }
    >
      {way === "taken-out" ? (
        <HubGone by={takenOutBy()} />
      ) : (
        <p>
          {stopped && "Nothing has answered at this window's address for a minute. "}
          {WORDS[way]}
          {way === "lost" && guest && " The computer that shares this hub may be off, or this one off its network."}
        </p>
      )}
      {tried && way !== "other" && (
        <p role="alert">
          {way === "signed-out"
            ? "Not signed in yet: sign in in the new tab first."
            : way === "hub-closed"
              ? "The hub isn't open there yet."
              : "Still no answer."}
        </p>
      )}
      {texts.length ? (
        <>
          <p>
            <b>Not saved yet</b>
            {way === "other" || out ? ":" : ", and saved as soon as the window goes on:"}
          </p>
          {texts.map(({ path, text }) => (
            <div key={path} className="unsaved-text">
              <div>
                <span>{path}</span>
                <Key onClick={() => void copy(path, text)}>{copied === path ? "Copied" : "Copy"}</Key>
              </div>
              <textarea readOnly aria-label={`What you typed in ${path}`} value={text} />
            </div>
          ))}
        </>
      ) : (
        <p>Everything you typed is saved.</p>
      )}
    </Dialog>
  );
}
