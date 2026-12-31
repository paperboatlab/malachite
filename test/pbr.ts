// Results files (`.pbr`) for the tests: a small one written by the kit, and Paperboat's pbr service, which reads them for a
// note's plot (Paperboat's docs/pbr/api.md). A stand-in answers the routes a plot asks, from the kit's own reader, as no
// paperboatd runs in a test; PB_PBR=<a paperboat-pbr> has the real service answer instead.
import "./ownFolders.ts";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { build } from "esbuild";

// the kit's reader and writer are TypeScript, which Node doesn't read from node_modules
const bundled = await build({
  stdin: { contents: 'export * from "@paperboatlab/ui/pbr/node";', resolveDir: path.join(import.meta.dirname, "..") },
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const kit: typeof import("@paperboatlab/ui/pbr/node") = await import(
  `data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].contents).toString("base64")}`
);
const { memoryStore, PbrError, readResults, ResultsWriter, writeFrame } = kit;
type Results = Awaited<ReturnType<typeof readResults>>;

export const sha256 = (b: string | Uint8Array) => `sha256:${createHash("sha256").update(b).digest("hex")}`;

/** A run of 201 steps on two signals, `motor.w` (rad/s) and `ctrl.u` (V), with the views "Speed" and "Command".
 *  `source`: the flow it was made of, with its text; `status`; `edited`: a data edit's mark, as the service leaves one;
 *  `undone`: and the mark that undid it; `signals`: others in their place, all in one view "All"; `steps`: how long;
 *  `extras`: with a copy of its source, a parameter, a line of its log and an event. */
export async function resultsFile(
  o: {
    source?: { path: string; text: string };
    status?: string;
    guaranteed?: boolean;
    edited?: string;
    undone?: boolean;
    app?: string;
    signals?: { id: string; name: string; unit: string }[];
    steps?: number;
    title?: string;
    extras?: boolean;
  } = {},
): Promise<Buffer> {
  const signals = o.signals ?? [
    { id: "motor.w", name: "Motor speed", unit: "rad/s" },
    { id: "ctrl.u", name: "Command", unit: "V" },
  ];
  const w = new ResultsWriter({
    store: memoryStore(),
    manifest: {
      created: new Date("2026-12-09T14:42:09Z"),
      title: o.title ?? "Motor step",
      origin: { app: o.app ?? "simplicial", app_version: "0.17.0" },
      ...(o.source && {
        source: [
          { path: o.source.path, role: "flow", sha256: sha256(o.source.text), bytes: Buffer.byteLength(o.source.text) },
        ],
      }),
      ...(o.edited && {
        edit: [
          {
            at: new Date("2026-12-10T08:00:00Z"),
            by: "ada@bench",
            via: "paperboatd 0.17.0",
            app: "julix",
            what: "data",
            summary: o.edited,
          },
          ...(o.undone
            ? [
                {
                  at: new Date("2026-12-10T08:01:00Z"),
                  by: "ada@bench",
                  via: "paperboatd 0.17.0",
                  app: "julix",
                  what: "undo",
                  summary: `Undid: ${o.edited}`,
                  undoes: 1n,
                },
              ]
            : []),
        ],
      }),
      results: {
        ...(o.guaranteed && { guaranteed: true }),
        run: {
          status: o.status ?? "finished",
          started: new Date("2026-12-09T14:42:07Z"),
          finished: new Date("2026-12-09T14:42:09Z"),
        },
        table: [{ id: "main", kind: "variable" }],
        signal: signals.map((s) => ({ ...s, table: "main" })),
        view: o.signals
          ? [{ name: "All", mode: "time", signals: signals.map((s) => s.id) }]
          : [
              { name: "Speed", mode: "time", signals: ["motor.w"] },
              { name: "Command", mode: "time", signals: ["ctrl.u"] },
            ],
      },
    },
  });
  if (o.extras) {
    if (o.source) await w.source(o.source.path, o.source.text);
    await w.parameter({ kind: "parameter", name: "gain", value: 4.5, type: "f64" });
    await w.log({ wall: new Date("2026-12-09T14:42:08Z"), level: "info", source: "rig", text: "a line of the log" });
    await w.event({ t: 1, kind: "note", name: "step down" });
  }
  const main = await w.table("main", ["t", ...signals.map((s) => s.id)]);
  for (let k = 0; k <= (o.steps ?? 200); k++)
    await main.row([
      k / 100,
      ...signals.map((s, i) =>
        s.id === "motor.w"
          ? 100 * (1 - Math.exp(-k / 30))
          : s.id === "ctrl.u"
            ? k < 100
              ? 12
              : 7
            : Math.sin(k / 20 + i) * (i + 1),
      ),
    ]);
  const written = await w.finish();
  return Buffer.from(await new Response(written.zip()).arrayBuffer());
}

const plain = (v: unknown) =>
  JSON.stringify(v, (_, x) =>
    typeof x === "bigint" ? Number(x) : typeof x === "number" && !Number.isFinite(x) ? String(x) : x,
  );

/** What one file is, by the routes a plot asks. */
async function answer(dir: string, route: string, q: URLSearchParams): Promise<[number, string, unknown]> {
  const no = (status: number, code: string, message: string): [number, string, unknown] => [
    status,
    "application/json",
    { error: { code, message } },
  ];
  if (route === "hello") return [200, "application/json", { protocol: "paperboat-pbr/0", features: ["export"] }];
  const p = q.get("path") ?? "";
  if (!p || p.split("/").some((s) => !s || s.startsWith("."))) return no(400, "path", `${p}: a hidden name`);
  const at = path.join(dir, p);
  if (!fs.existsSync(at)) return no(404, "missing", `no file ${p}`);
  const r: Results = await readResults(new Blob([fs.readFileSync(at)]));
  const manifest = r.manifest as Record<string, any>;
  if (route === "manifest") return [200, "application/json", manifest];
  if (route === "state") {
    const s = manifest.source?.[0],
      file = s && path.join(dir, s.path);
    const stale = !s
      ? "none"
      : !fs.existsSync(file)
        ? "missing"
        : sha256(fs.readFileSync(file)) === s.sha256
          ? "current"
          : "stale";
    const edited = !!manifest.edit?.some((m: { what: string }) => m.what === "data");
    const source = s ? { path: s.path, role: s.role } : null;
    return [200, "application/json", { state: "complete", stale, source, edited, newer: { fields: 0 } }];
  }
  if (route === "edits")
    return [
      200,
      "application/json",
      {
        edits: (manifest.edit ?? []).map((m: object, i: number) => ({
          ...m,
          n: i + 1,
          in_force: true,
          undoable: false,
        })),
      },
    ];
  if (route === "results/records") return no(404, "missing", "no such part");
  const tables = await Promise.all(r.tables.map(async (t) => [t, await r.readTable(t.id)] as const));
  if (route === "results/signals")
    return [
      200,
      "application/json",
      {
        tables: tables.map(([t, c]) => {
          const times = c.t.values as Float64Array;
          return { id: t.id, kind: t.kind, unit: t.unit, rows: times.length, first: times[0], last: times.at(-1) };
        }),
        signals: [],
      },
    ];
  if (route === "results/rows") {
    const [, c] = tables.find(([t]) => t.id === q.get("table"))!;
    // split at its commas, then each id percent-decoded, as the service does (api.md 1.3): an element's id holds one
    const columns = q.get("columns")!.split(",").map(decodeURIComponent);
    return [200, "application/vnd.paperboat.columns", writeFrame(columns.map((id) => ({ id, ...c[id] }) as never))];
  }
  return no(404, "missing", `no route ${route}`);
}

/** The service on `socket`: the stand-in, or PB_PBR's. `asked`: what the stand-in was asked, `GET state runs/x.pbr`. */
export async function pbrService(socket: string): Promise<{ asked: string[]; close: () => Promise<void> }> {
  const asked: string[] = [];
  if (process.env.PB_PBR) {
    const child = spawn(process.env.PB_PBR, ["--socket", socket], { stdio: "inherit" });
    for (let i = 0; i < 100 && !fs.existsSync(socket); i++) await new Promise((r) => setTimeout(r, 50));
    return {
      asked,
      close: () =>
        new Promise((done) => {
          child.once("exit", () => done());
          child.kill();
        }),
    };
  }
  const roots = new Map<string, string>();
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url!, "http://x"),
      route = url.pathname.replace("/pbr/0/", "");
    const send = (status: number, type: string, body: unknown) => {
      res.writeHead(status, { "content-type": type, etag: '"tag"' });
      res.end(body instanceof Uint8Array ? body : plain(body));
    };
    if (route.startsWith("roots")) {
      let body = "";
      for await (const d of req) body += d;
      if (req.method === "GET") return send(200, "application/json", { roots: [...roots].map(([root]) => ({ root })) });
      if (req.method === "DELETE") return send(200, "application/json", { gone: roots.delete(route.slice(6)) });
      const { dir, write } = JSON.parse(body),
        root = `r${roots.size + 1}`;
      asked.push(`root ${write ? "write" : "read"}`);
      roots.set(root, dir);
      return send(200, "application/json", { root });
    }
    asked.push(`${req.method} ${route} ${url.searchParams.get("path") ?? ""}`.trim());
    const dir = roots.get(url.searchParams.get("root") ?? "");
    if (!dir || req.method !== "GET")
      return send(403, "application/json", { error: { code: "refused", message: "only reading" } });
    if (route === "events") {
      res.writeHead(200, { "content-type": "text/event-stream" });
      return void res.write(": watching\n\n"); // open until the page leaves
    }
    try {
      send(...(await answer(dir, route, url.searchParams)));
    } catch (e) {
      // as the service words it: the code in the message (`not-container: x.pbr: not a zip: …`)
      const message =
        e instanceof PbrError ? `${e.reason}: ${url.searchParams.get("path")}: ${e.message}` : (e as Error).message;
      send(422, "application/json", { error: { code: "invalid", message } });
    }
  });
  await new Promise<void>((r) => server.listen(socket, r));
  return {
    asked,
    close: () =>
      new Promise((done) => {
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
}
