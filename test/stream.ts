// An event stream as a test reads it: over the socket it runs on, handed back as a fetch would answer, so a test parses
// the text the server writes. A refused socket's status is its close code; one refused before it opened has none (0).
import "./ownFolders.ts";
import type { Page } from "playwright-core";

const open = new Set<WebSocket>();

export async function openStream(url: string, init: { headers?: Record<string, string>; signal?: AbortSignal } = {}) {
  // as a page does, it says where it comes from
  const headers = { origin: new URL(url).origin, ...init.headers };
  // Node's WebSocket takes headers, which a page's doesn't
  const socket = new WebSocket(url.replace(/^http/, "ws"), { headers } as unknown as string[]);
  open.add(socket);
  const bytes = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array<ArrayBuffer>>;
  let ended = false;
  const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start: (c) => {
      controller = c;
    },
    cancel: () => {
      ended = true;
      socket.close();
    },
  });
  init.signal?.addEventListener("abort", () => socket.close(), { once: true });
  const status = await new Promise<number>((answered) => {
    socket.onmessage = (e) => {
      answered(200);
      if (!ended) controller.enqueue(bytes.encode(String(e.data)));
    };
    socket.onclose = (e) => {
      open.delete(socket);
      answered(e.code >= 4000 ? e.code - 4000 : 0);
      if (!ended) controller.close();
      ended = true;
    };
  });
  return { status, body };
}

/** For a page whose requests a test sends on itself, to `to` and with `headers`: its event streams go the same way, as
 *  a route carries no socket. */
export const carryStreams = (page: Page, to: (url: string) => string, headers: Record<string, string>) =>
  page.routeWebSocket(/\/events(\?|$)/, async (ws) => {
    const { status, body } = await openStream(to(ws.url().replace(/^ws/, "http")), { headers });
    if (status !== 200) return void ws.close({ code: 4000 + status });
    const text = new TextDecoder();
    for await (const some of body) ws.send(text.decode(some, { stream: true }));
    void ws.close();
  });

/** Closes every stream a test left open: a server doesn't count them among the connections it closes. */
export const endStreams = () => {
  for (const socket of open) socket.close();
};
