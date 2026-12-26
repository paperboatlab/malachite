// One event stream for the shared hub. Keep a note's history across tab changes and keep sending
// what was typed in it even when the window has gone to another note.
//
// On the computer that shares the hub it may begin and end to be shared while the window is open (hostShare.ts in the
// server). Then what is typed is saved in the files first, and an open note goes on as a live one in the same editor.
// When it ends, what the share hadn't written yet is saved in the file by this window.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Presence } from "../shared/types.ts";
import type { NoteData } from "./api.ts";
import { extOf } from "./files.tsx";
import { ask, ledNow, listen, look, onBack, onWay, refusedAs, wayNow, windowId } from "./connection.ts";
import { goneBy, guest, setSharedHub, sharedHub } from "./guest.ts";
import { liveSocket } from "./liveSocket.ts";
import { LiveSession, type Ask } from "./liveSession.ts";

const request: Ask = async (route, body, keepalive) => {
  const r = await ask("/api/live/" + route, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    keepalive,
  });
  const result = await r.json();
  refusedAs(goneBy(result.id));
  return { status: r.status, body: result };
};
const connected = () => wayNow() === "here";

/** How often this window says which file it shows, and its name there: `windowId` in the form of a UUID. */
const PLACE_MS = 5000;
const PLACE_ID = windowId.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
const atFile = (path: string, leaves = false) => {
  if (!connected()) return;
  const body = new URLSearchParams({ app: "malachite", window: PLACE_ID, path, ...(leaves && { leave: "1" }) });
  void ask("/api/live/workspace", { method: "POST", body, keepalive: true }).catch(() => {});
};

export type Had = { text: string; file: string; sent: string[] };

export function useLive(o: {
  hub: string | null;
  note: NoteData | null;
  /** The file that shows, a note or not. */
  file: string | null;
  changed: (path: string, text: string) => void;
  saved: (path: string) => void;
  failed: (path: string, text: string, why: string, shown: boolean) => void;
  /** `had`, of a note whose file is gone (or sealed): what this window had of it, what the file had, and what it may
   *  have by now. */
  reload: (path: string, had?: Had) => void;
  /** What is typed in a file and not saved yet, and the text of the file it is typed on. */
  typed: (path: string) => { text: string | undefined; on: string | undefined };
  /** Others are on the hub from now on: what is typed is saved in the files before this window joins them. */
  settle: () => Promise<void>;
  /** The note isn't edited together any more: its text here, the one its file had last, and those it may have by now,
   *  the newest first. `tooLarge`: a change made it too large for that. */
  ended: (path: string, text: string, file: string, sent: string[], tooLarge: boolean) => void;
  /** Words typed in the note are only in this version of it now. */
  lost: (path: string, version?: string) => void;
  /** The server says a note asked for as `from` is `to` now: the whole window follows (and calls `moved` here). */
  onMoved: (from: string, to: string) => void;
  /** A file that isn't there (useGone.ts): another may have its name, which is not the note on screen. */
  gone: (path: string) => boolean;
}) {
  const current = useRef(o);
  current.current = o;
  const [people, setPeople] = useState<Presence[]>([]);
  const [, redraw] = useState(0);
  const sessions = useMemo(() => new Map<string, LiveSession>(), [o.hub]);
  const socket = useMemo(
    () =>
      liveSocket(request, () => {
        for (const session of sessions.values()) session.again();
      }),
    [sessions],
  );
  // Asked by a name the note no longer has: the window follows, and the same is asked by the new one.
  const ask = useMemo<Ask>(
    () => async (route, body, keepalive) => {
      const r = await socket.ask(route, body, keepalive),
        from = (body as { path?: unknown }).path,
        to = r.body?.moved;
      if (r.status !== 409 || typeof from !== "string" || typeof to !== "string") return r;
      current.current.onMoved(from, to);
      return socket.ask(route, { ...body, path: to }, keepalive);
    },
    [socket],
  );

  /** A file or a folder is called `to` now: the notes open here go on under it, with what was typed in them. */
  const moved = useCallback(
    (from: string, to: string) => {
      for (const [p, s] of [...sessions]) {
        if (p !== from && !p.startsWith(`${from}/`)) continue;
        const name = to + p.slice(from.length);
        // one that is no note any more keeps the old name, which the server ends. What is typed from here on is saved as
        // in any file; what the server has is in it already
        if (extOf(name) !== "md") {
          if (!s.pending) current.current.saved(name);
          continue;
        }
        sessions.delete(p);
        sessions.set(name, s);
        s.moved(name);
      }
    },
    [sessions],
  );

  const [shared, setShared] = useState(sharedHub);
  const [rejoined, setRejoined] = useState(0); // a file that was gone is back: its note is joined again
  // a file others don't see is this window's alone
  const path = o.hub && !o.note?.path.split("/").some((part) => part.startsWith(".")) ? o.note?.path : undefined;
  const sealed = o.note?.sealed;
  // the share of another server on this computer leads the notes
  const [led, setLed] = useState(false);
  const last = useRef<LiveSession>(undefined);
  const session = useMemo(() => {
    if (!path || !o.note || o.gone(path)) return;
    const known = sessions.get(path);
    if (known && !known.status().gone && !known.status().off && known.status().sealed === !!sealed) return known;
    if (!shared) return last.current?.path === path ? last.current : undefined;
    const typed = current.current.typed(path);
    const made: LiveSession = new LiveSession(
      {
        path,
        window: windowId,
        text: typed.on ?? o.note.text,
        ask,
        connected,
        lost: (version?: string) => current.current.lost(made.path, version),
      },
      socket,
    );
    if (typed.text !== undefined) made.source(typed.text);
    return made;
  }, [path, sealed, sessions, socket, shared, rejoined]);
  last.current = session;

  useEffect(() => {
    const again = () => {
      for (const s of sessions.values()) s.again();
    };
    let on = sharedHub(); // what the server said last
    const share = async (now: boolean) => {
      on = now;
      if (on && !sharedHub()) await current.current.settle();
      if (on !== now) return;
      setSharedHub(on);
      setShared(on);
      setLed(on);
      if (!on) {
        setPeople([]);
        socket.close();
      }
      again(); // with nobody to share with, each note hears so, and goes on alone
    };
    const away = () => {
      if (!connected()) {
        socket.close();
        for (const s of sessions.values()) s.away();
      }
    };
    const off = listen((e) => {
      if (e.type === "shared") void share(!!e.on);
      else if (e.type === "who") setPeople(e.people);
      else if (e.type === "alive") void request("here", { window: windowId }).catch(() => {});
      else if (e.type === "joined") again();
      else sessions.get(e.path)?.event(e);
    });
    const said = ledNow();
    if (said !== undefined) void share(said);
    const back = onBack(again),
      way = onWay(away);
    const offline = () => sharedHub() && void look();
    const leave = (e: PageTransitionEvent) => {
      if (!e.persisted && sharedHub() && connected())
        void request("leave", { window: windowId, closing: true }, true).catch(() => {});
    };
    addEventListener("offline", offline);
    addEventListener("pagehide", leave);
    return () => {
      removeEventListener("offline", offline);
      removeEventListener("pagehide", leave);
      socket.close();
      off();
      back();
      way();
      for (const s of sessions.values()) void s.close();
      sessions.clear();
    };
  }, [sessions, socket]);

  // the others see on the hub's own list, in every app, which file shows here (as the kit's useSharedHub for theirs)
  useEffect(() => {
    if (!led) return;
    const say = () => atFile(o.file ?? ""),
      leave = () => atFile(o.file ?? "", true);
    say();
    const again = setInterval(say, PLACE_MS);
    addEventListener("pagehide", leave);
    return () => {
      clearInterval(again);
      removeEventListener("pagehide", leave);
    };
  }, [led, o.file]);

  useEffect(() => {
    if (!session) return;
    if (sessions.get(session.path) !== session) {
      sessions.set(session.path, session);
      session.watch((text) => {
        const p = session.path; // as it is called now (`moved`)
        if (sessions.get(p) === session) current.current.changed(p, text);
      });
      session.subscribe((status) => {
        const p = session.path;
        if (sessions.get(p) !== session) return;
        if (status.gone || status.off) {
          sessions.delete(p);
          if (status.off) {
            // the others see its caret no more
            if (status.joined) void request("leave", { window: windowId, path: p }).catch(() => {});
            // what is too large to be edited together is in the file as the server had it last
            const large = status.joined && session.tooLarge;
            const file = guest || large ? session.confirmed : session.file;
            current.current.ended(p, session.text, file, session.sent(), large);
          } else if (current.current.note?.path === p)
            current.current.reload(p, {
              text: session.text,
              file: session.file,
              sent: [session.confirmed, ...session.sent()],
            });
        } else if (status.head === "saved" && status.joined) current.current.saved(p);
        else if (status.joined && status.why)
          current.current.failed(p, session.text, status.why, current.current.note?.path === p);
        if (current.current.note?.path === p) redraw((n) => n + 1);
      });
    }
    session.show();
    return () => void session.part();
  }, [sessions, session]);
  const rejoin = useCallback(() => setRejoined((n) => n + 1), []);
  const status = session?.status();
  return {
    session: status?.off || status?.gone ? undefined : session,
    sessions,
    people,
    moved,
    rejoin,
  };
}
