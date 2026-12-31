// What the Export key of the Export the slides window does: the page the server makes of the slides as they are laid out
// here (server/slidesExport.ts), written into the hub, or where Save asks, or downloaded; for a PDF it is put on paper
// first (notePdf.ts).
import { download } from "@paperboatlab/ui";
import type { EditorPalette } from "@paperboatlab/ui/editor";
import type { shell } from "@paperboatlab/ui/workspace";
import { api } from "./api.ts";
import { paperPdf } from "./notePdf.ts";
import { inWindowColours } from "./slidesExportCode.ts";
import { laidSlides, type SlidesKind } from "./SlidesExport.tsx";

export async function exportSlides(o: {
  note: string;
  kind: SlidesKind;
  /** The file's name, with its ending. */
  name: string;
  /** Where in the hub it goes; absent, it goes where `sh` asks, else it is downloaded, or the browser prints. */
  path: string | undefined;
  /** The Paperboat window of an example, which takes no file: its Save asks where it goes, as Export note does. */
  sh: ReturnType<typeof shell>;
  /** The hub has a file there: it goes to the trash, and the new one takes its place. */
  replace: boolean;
  /** The note as typed, written. */
  flush: () => Promise<void>;
  /** The colours the slides' code has here. */
  palette: EditorPalette;
}): Promise<string | undefined> {
  // read at the press, before anything is waited for
  const laid = laidSlides();
  const page = async () => {
    await o.flush();
    return inWindowColours((await api.slidesExport(o.note, laid)).html, o.palette);
  };
  let to: string | null | undefined;
  const asked = async () => (to = await o.sh!.pickSave(o.name, [o.kind], `Export slides as ${o.kind.toUpperCase()}`));
  let made: Blob;
  if (o.kind === "html") {
    if (o.sh && !(await asked())) return;
    made = new Blob([await page()], { type: "text/html" });
  } else {
    // asked once the window has a PDF to make: where it only prints, the print window asks
    const pdf = await paperPdf(o.name.replace(/\.pdf$/i, ""), async (saves) =>
      saves && o.sh && !(await asked()) ? null : page(),
    );
    if (!pdf) return; // printed, or given up
    made = new Blob([pdf as BlobPart], { type: "application/pdf" });
  }
  if (to) return (await api.exportFile(to, made)).shown;
  if (o.path === undefined) return void download(o.name, made);
  return (await api.upload(o.path, made, o.replace)).path;
}
