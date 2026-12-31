// `paperboat share` as Malachite meets it: node test/standShare.ts <hub> <guest>… runs a Malachite that shares the hub,
// an address for each guest, who is signed in there already, and the door for the windows of the user who shares. A
// process of its own, so that a test can stop it and kill it. It prints one line of JSON when all of it answers. On
// SIGUSR2 the user who shares joins the hub by their link: the door calls their windows by that person from then on.
import "./ownFolders.ts";
import http from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";
import { openDoor } from "@paperboatlab/collab/share";
import { Control, runtimeDir } from "../server/control.ts";
import { serve } from "../server/main.ts";

export type Shares = {
  /** Each guest's address of the hub. */
  guests: string[];
};
/** Printed for each `POST /auth/workspace`. */
export type Place = { place: Record<string, string> };

const [root, ...names] = process.argv.slice(2),
  key = "x".repeat(48);
process.env.PAPERBOAT_GATEWAY_TOKEN = key;
const app = serve(root, 0, new Control("/none.sock", false)),
  { id } = app.hub!,
  base = `/h/${id}/malachite`;
await new Promise((ok) => app.server.once("listening", ok));
const { port } = app.server.address() as AddressInfo;

/** `session`: the sign-in, when it isn't the person's own: the user who shares has one, whoever they are called. */
type Person = { id: string; name: string; color: number; session?: string };
/** To the shared Malachite, with who asks. */
const asked = (req: http.IncomingMessage, url: string, p: Person) =>
  http.request({
    host: "127.0.0.1",
    port,
    path: url,
    method: req.method,
    agent: false,
    headers: {
      ...req.headers,
      "x-paperboat-gateway": key,
      "x-paperboat-hub-id": id,
      "x-paperboat-base": base,
      "x-paperboat-person-id": p.id,
      "x-paperboat-person-name": p.name,
      "x-paperboat-person-color": String(p.color),
      "x-paperboat-session-id": p.session ?? `session-${p.id}`,
    },
  });
function forward(req: http.IncomingMessage, res: http.ServerResponse, url: string, p: Person) {
  const on = asked(req, url, p);
  on.on("response", (r) => {
    res.writeHead(r.statusCode!, r.headers);
    res.flushHeaders();
    r.on("error", () => res.destroy());
    r.pipe(res);
  });
  on.on("error", () => res.destroy());
  res.on("close", () => on.destroy());
  req.pipe(on);
}
function forwardSocket(req: http.IncomingMessage, socket: Duplex, head: Buffer, url: string, p: Person) {
  const on = asked(req, url, p);
  const end = () => socket.destroy();
  on.on("error", end).on("response", end);
  on.on("upgrade", (r, there, first) => {
    const lines = Object.entries(r.headers).map(([name, value]) => `${name}: ${value}\r\n`);
    socket.write(`HTTP/1.1 101 Switching Protocols\r\n${lines.join("")}\r\n`);
    socket.write(first);
    there.write(head);
    socket.on("close", () => there.destroy()).on("error", () => there.destroy());
    there.on("close", end).on("error", end);
    socket.pipe(there).pipe(socket);
  });
  on.end();
}

const guests = await Promise.all(
  names.map(async (name, i) => {
    const p = { id: `guest${i}`, name, color: i + 1 },
      own = http.createServer((req, res) => {
        // the hub's own list of people, which has nobody here
        if (!req.url!.startsWith(`${base}/`))
          return void res
            .writeHead(200, { "content-type": "application/json" })
            .end(JSON.stringify({ id, name: "lab", apps: [], scripts: [], people: [] }));
        forward(req, res, req.url!.slice(base.length), p);
      });
    own.on("upgrade", (req, socket, head) => forwardSocket(req, socket, head, req.url!.slice(base.length), p));
    await new Promise<void>((ok) => own.listen(0, "127.0.0.1", ok));
    return `http://127.0.0.1:${(own.address() as AddressInfo).port}${base}/`;
  }),
);

const host = { id: "host", name: "Mara Lind", color: 5, session: "session-author" },
  route = (url: string) => url.replace(/^\/malachite(?=\/)/, "");
process.on("SIGUSR2", () => Object.assign(host, { id: "mara", name: "Mara", color: 3 }));
const door = await openDoor({ runtimeDir: runtimeDir(), hub: id, root });
door.open({
  live: { malachite: ["md"] },
  async request(req, res) {
    if (req.url !== "/auth/workspace") return forward(req, res, route(req.url!), host);
    let body = "";
    for await (const some of req) body += some;
    const place = Object.fromEntries(new URLSearchParams(body));
    console.log(JSON.stringify({ place } satisfies Place));
    // `paperboat share` takes a window's name in this form only
    const status = /^[a-f0-9-]{36}$/.test(place.window ?? "") ? 200 : 400;
    res.writeHead(status, { "content-type": "application/json" }).end("{}");
  },
  upgrade: (req, socket, head) => forwardSocket(req, socket, head, route(req.url!), host),
});
process.on("exit", door.close);
process.on("SIGTERM", () => {
  door.end();
  app.server.close();
  process.exit(0);
});
console.log(JSON.stringify({ guests } satisfies Shares));
