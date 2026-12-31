// Export note as PDF… (Ctrl K): what goes on paper is the page Export note as HTML makes (server/noteHtml.ts), so the
// two say the same. It stands in the window beside the app, out of sight, with everything in it drawn, and on paper it
// is all there is (app.css, `.note-pdf`). A Paperboat window makes the PDF of its page; a browser, and a Launcher older
// than that, print it, and the person saves it as a PDF there.
import { loadMath } from "@paperboatlab/ui";
import { MESH_JS } from "./EmbedCards.tsx";
import { meshLinks } from "./meshSlot.ts";

/** A Paperboat window that makes a PDF of its page (paperboat apps/launcher/electron/bridge.ts): asked at the press,
 *  made once `ready` has drawn the page; null without a press, or when `ready` gives false. */
type Printer = { printPdf?(ready: () => Promise<boolean>): Promise<Uint8Array | null> };
const windowPrinter = () => (window as { paperboatWindow?: Printer }).paperboatWindow;
/** Whether this window hands a PDF back; where it can't, its print window makes one. */
export const makesPdf = () => !!windowPrinter()?.printPdf;

/** How long a picture or a 3D part is waited for: one that doesn't come by then is printed as it stands. */
const WAIT = 30_000;

/** The margins of the sheet: for this print only, so Ctrl P keeps the browser's own. And white: a window's own ground
 *  shows in the margins of its PDF otherwise (app.css paints the area inside them). */
const SHEET = "@page { margin: 16mm 14mm; background: #fff }";

/** Takes away what onPaper drew. */
let away: (() => void) | undefined;

/** The note's page (`html`, as exported) drawn beside the app, ready for the paper. `title`: the PDF's, and the file
 *  name a browser's print offers. */
async function onPaper(html: string, title: string): Promise<() => void> {
  away?.(); // one whose print never told its end
  // read where nothing runs or loads; the page's own note is taken into this one
  const made = new DOMParser().parseFromString(html, "text/html"),
    note = made.querySelector("article.reader-doc, main.slides-out")!;
  const paper = document.createElement("div");
  paper.className = "note-pdf"; // not inert, nor hidden from readers: the PDF would have no links and no reading order
  const sheet = document.createElement("style");
  sheet.textContent = made.querySelector("style[data-sheet]")?.textContent ?? SHEET; // slides say their own sheet
  paper.append(sheet, document.adoptNode(note));
  const was = document.title,
    meshes: { remove(): void }[] = [];
  const remove = () => {
    away = undefined;
    for (const m of meshes) m.remove();
    paper.remove();
    document.title = was;
  };
  away = remove;
  document.title = title;
  document.body.append(paper);
  try {
    if (paper.querySelector(".katex")) await loadMath(); // the formulas' styles and fonts
    const slots = [...paper.querySelectorAll<HTMLElement>("[data-mesh]")];
    if (slots.length) {
      const mesh = (await import(MESH_JS)) as typeof import("./meshScript.tsx");
      for (const slot of slots) meshes.push(mesh.drawMesh(slot, slot.dataset.mesh!, meshLinks(slot)));
    }
    const pictures = [...paper.querySelectorAll("img")].map((i) => {
      i.loading = "eager"; // out of sight, a lazy one would never come
      return i.decode().catch(() => {});
    });
    const draws = slots.length > 0 && draws3d();
    await Promise.race([
      Promise.all([...pictures, ...slots.map((slot) => still(slot, draws))]),
      new Promise((done) => setTimeout(done, WAIT)),
    ]);
    paper.getBoundingClientRect(); // laid out: the fonts it needs are asked for
    await document.fonts.ready;
  } catch (e) {
    remove();
    throw e;
  }
  return remove;
}

/** Whether this window can draw 3D at all; the context asked for to find out is given back at once. */
function draws3d(): boolean {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}

/** Until the 3D part in `slot` has its still picture for paper (the kit's MeshView), or says why it has none. A window
 *  that draws no 3D (no WebGL) gets no picture and is told nothing: there the part is waited for until it is read. */
function still(slot: HTMLElement, draws: boolean): Promise<void> {
  return new Promise((done) => {
    const look = async () => {
      const picture = slot.querySelector<HTMLImageElement>(".mesh-view-paper");
      const read = !draws && slot.querySelector("figcaption")?.textContent?.trim();
      if (!picture && !read && !slot.querySelector(".mesh-view .failed")) return;
      watch.disconnect();
      await picture?.decode().catch(() => {});
      done();
    };
    const watch = new MutationObserver(look);
    watch.observe(slot, { subtree: true, childList: true, attributes: true, characterData: true });
    void look();
  });
}

/**
 * The note on paper. `page` brings its HTML, once, or null when the person gave up; `pdf`: a PDF comes back to be saved,
 * so where is to be asked. The answer is that PDF, of a Paperboat window; null when there is nothing to save: the note
 * was printed, or the export given up.
 */
export async function paperPdf(
  title: string,
  page: (pdf: boolean) => Promise<string | null>,
): Promise<Uint8Array | null> {
  let remove: (() => void) | undefined,
    failed: { why: unknown } | undefined,
    asked = false;
  const draw = async (pdf: boolean) => {
    asked = true;
    try {
      const html = await page(pdf);
      if (html !== null) remove = await onPaper(html, title);
    } catch (e) {
      failed = { why: e }; // thrown on below, as it was: through the window's call it would lose what it is
    }
    return remove !== undefined;
  };
  const printer = windowPrinter();
  let made: Uint8Array | null = null;
  try {
    made = (await printer?.printPdf?.(() => draw(true))) ?? null;
  } finally {
    remove?.();
  }
  // no PDF from this window: the browser's own print, of the same page
  if (!asked && (await draw(false))) {
    window.addEventListener("afterprint", remove!, { once: true });
    window.print();
  }
  if (failed) throw failed.why;
  return made;
}
