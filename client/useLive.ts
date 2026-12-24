// One event stream for the shared hub. Keep a note's history across tab changes and keep sending
// what was typed in it even when the window has gone to another note.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Presence } from "../shared/types.ts";
import type { NoteData } from "./api.ts";
import { extOf } from "./files.tsx";
import { ask, listen, look, onBack, onWay, refusedAs, wayNow, windowId } from "./connection.ts";
import { goneBy, guest, sharedHub } from "./guest.ts";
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

export function useLive(o: {
  hub: string | null;
  note: NoteData | null;
  changed: (path: string, text: string) => void;
  saved: (path: string) => void;
  failed: (path: string, text: string, why: string, shown: boolean) => void;
  reload: (path: string) => void;
  /** The note isn't edited together any more: its text here, and the one the server had last. `tooLarge`: a change made
   *  it too large for that. */
  ended: (path: string, text: string, confirmed: string, tooLarge: boolean) => void;
  /** Words typed in the note are only in this version of it now. */
  lost: (path: string, version?: string) => void;
  /** The server says a note asked for as `from` is `to` now: the whole window follows (and calls `moved` here). */
  onMoved: (from: string, to: string) => void;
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

  const path = sharedHub && o.hub ? o.note?.path : undefined;
  const sealed = o.note?.sealed;
  const session = useMemo(() => {
    if (!path || !o.note) return;
    const known = sessions.get(path);
    if (known && !known.status().gone && !known.status().off && known.status().sealed === !!sealed) return known;
    const made: LiveSession = new LiveSession(
      {
        path,
        window: windowId,
        text: o.note.text,
        ask,
        connected,
        lost: (version?: string) => current.current.lost(made.path, version),
      },
      guest ? socket : undefined,
    );
    return made;
  }, [path, sealed, sessions, socket]);

  useEffect(() => {
    if (!sharedHub) return;
    const again = () => {
      for (const s of sessions.values()) s.again();
    };
    const away = () => {
      if (!connected()) {
        socket.close();
        for (const s of sessions.values()) s.away();
      }
    };
    const off = listen((e) => {
      if (e.type === "who") setPeople(e.people);
      else if (e.type === "alive") void request("here", { window: windowId }).catch(() => {});
      else if (e.type === "joined") again();
      else sessions.get(e.path)?.event(e);
    });
    const back = onBack(again),
      way = onWay(away);
    const offline = () => void look();
    const leave = (e: PageTransitionEvent) => {
      if (!e.persisted && connected()) void request("leave", { window: windowId, closing: true }, true).catch(() => {});
    };
    // as for a note edited alone, closing the page asks while words typed here haven't reached the server
    const unsent = (e: BeforeUnloadEvent) => {
      if ([...sessions.values()].some((s) => s.pending)) e.preventDefault();
    };
    addEventListener("offline", offline);
    addEventListener("pagehide", leave);
    addEventListener("beforeunload", unsent);
    return () => {
      removeEventListener("beforeunload", unsent);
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
            current.current.ended(p, session.text, session.confirmed, status.joined && session.tooLarge);
          } else if (current.current.note?.path === p) current.current.reload(p);
        } else if (status.head === "saved" && status.joined) current.current.saved(p);
        else if (status.joined && status.why)
          current.current.failed(p, session.text, status.why, current.current.note?.path === p);
        if (current.current.note?.path === p) redraw((n) => n + 1);
      });
    }
    session.show();
    return () => void session.part();
  }, [sessions, session]);
  const status = session?.status(),
    ended = !!status && (status.off || status.gone);
  return {
    session: ended ? undefined : session,
    /** The note's editor began with a session, and keeps what it has when that ends. */
    began: !!status && (!ended || status.joined),
    sessions,
    people,
    moved,
  };
}
