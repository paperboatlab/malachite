// A note's export written where the person's own Save asked: the page of Export note as HTML (routes/siteRoutes.ts), and
// what the page's window makes and sends as bytes: a PDF (client/notePdf.ts), the page of a note's slides.
import type http from "node:http";
import path from "node:path";
import { writeWhole } from "@paperboatlab/ui/write-server";
import { say } from "../shared/messages.ts";
import { HubError } from "./hub.ts";
import { tilde } from "./knownHubs.ts";

/** Writes `data` as `to`, whole and in the place of what has that name, a link too; a path in the hub stays in the hub. */
export function saveAt(root: string, to: string, data: string | Uint8Array) {
  const file = path.resolve(to),
    within = file.startsWith(root + path.sep) ? root : undefined;
  writeWhole(file, data, { within });
}

/** An export of more is no note's. */
const MAX = 512 << 20;

/** What a window sends to be written, by the file's ending: the type it is sent as, which no page elsewhere can send
 *  unasked, and how it begins. */
const MADE = [
  { ending: /\.pdf$/i, type: "application/pdf", begins: "%PDF-" },
  { ending: /\.html?$/i, type: "text/html", begins: "<!doctype html>" },
];

/** A note's PDF, or the page of its slides, written to `to`. The bytes are the request's body. */
export async function saveExport(req: http.IncomingMessage, root: string, to: string) {
  const parts: Buffer[] = [];
  let size = 0;
  // read to the end even when it is refused, so the refusal reaches the page
  for await (const part of req as AsyncIterable<Buffer>) if ((size += part.length) <= MAX) parts.push(part);
  const refuse = (why: string) => new HubError(say("malachite.msg.bad-request", { why }));
  const kind = MADE.find((k) => k.ending.test(to));
  if (!kind || !path.isAbsolute(to)) throw refuse("where to save it, a full path to a .pdf or .html file");
  if (req.headers["content-type"] !== kind.type) throw refuse(`not sent as ${kind.type}`);
  const made = Buffer.concat(parts);
  if (size > MAX || !made.subarray(0, kind.begins.length).equals(Buffer.from(kind.begins)))
    throw refuse("not an export of a note");
  saveAt(root, to, made);
  return { to, shown: tilde(to) };
}
