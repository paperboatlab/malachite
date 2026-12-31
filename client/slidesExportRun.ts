// What the Export key of the Export the slides window does: the page the server makes of the slides as they are laid out
// here (server/slidesExport.ts), written into the hub or downloaded; for a PDF it is put on paper first (notePdf.ts).
import { download } from "@paperboatlab/ui";
import { api } from "./api.ts";
import { paperPdf } from "./notePdf.ts";
import { laidSlides, type SlidesKind } from "./SlidesExport.tsx";

export async function exportSlides(o: {
  note: string;
  kind: SlidesKind;
  /** The file's name, with its ending. */
  name: string;
  /** Where in the hub it goes; absent, it is downloaded, or the browser prints. */
  path: string | undefined;
  /** The hub has a file there: it goes to the trash, and the new one takes its place. */
  replace: boolean;
  /** The note as typed, written. */
  flush: () => Promise<void>;
}): Promise<string | undefined> {
  // read at the press, before anything is waited for
  const laid = laidSlides();
  const page = async () => {
    await o.flush();
    return (await api.slidesExport(o.note, laid)).html;
  };
  let made: Blob;
  if (o.kind === "html") made = new Blob([await page()], { type: "text/html" });
  else {
    const pdf = await paperPdf(o.name.replace(/\.pdf$/i, ""), page);
    if (!pdf) return; // printed, or given up
    made = new Blob([pdf as BlobPart], { type: "application/pdf" });
  }
  if (o.path === undefined) return void download(o.name, made);
  return (await api.upload(o.path, made, o.replace)).path;
}
