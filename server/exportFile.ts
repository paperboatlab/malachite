// A note's export written where the person's own Save asked: the page of Export note as HTML (routes/siteRoutes.ts), and
// the PDF of Export note as PDF…, whose bytes the page's window makes (client/notePdf.ts).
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

/** A PDF of more is no note's. */
const PDF_MAX = 512 << 20;

/** A note's PDF written to `to`. The bytes are the request's body, sent as application/pdf, which no page elsewhere can
 *  send unasked. */
export async function savePdf(req: http.IncomingMessage, root: string, to: string) {
  const parts: Buffer[] = [];
  let size = 0;
  // read to the end even when it is refused, so the refusal reaches the page
  for await (const part of req as AsyncIterable<Buffer>) if ((size += part.length) <= PDF_MAX) parts.push(part);
  const refuse = (why: string) => new HubError(say("malachite.msg.bad-request", { why }));
  if (req.headers["content-type"] !== "application/pdf") throw refuse("not sent as application/pdf");
  if (!path.isAbsolute(to) || !/\.pdf$/i.test(to)) throw refuse("where to save the PDF, a full path to a .pdf file");
  const pdf = Buffer.concat(parts);
  if (size > PDF_MAX || !pdf.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw refuse("not a PDF of a note");
  saveAt(root, to, pdf);
  return { to, shown: tilde(to) };
}
