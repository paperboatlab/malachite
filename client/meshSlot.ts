// The place of a 3D file in a page of text: in a note (EmbedCards.tsx), in the reader and in an exported site
// (reader/meshes.ts). What draws it is loaded, and the file read, once the place comes on the screen: a note is as fast
// to open with a mesh further down as without.
import type { drawMesh } from "./meshScript.tsx";

/** Where a file's bytes are, by its hub path: the mesh, or one it names beside itself. Null: not here. */
export type MeshUrl = (name: string) => string | null;

/** As high as the view that takes its place (the kit's MeshView), so nothing below it moves. */
const EMPTY = `<figure class="mesh-view"><div></div><figcaption>\u00a0</figcaption></figure>`;

/** Draws the 3D file `name` in `slot` when it comes on the screen. `script`: mesh.js's address. */
export function meshSlot(slot: HTMLElement, name: string, url: MeshUrl, script: string) {
  let drawn: ReturnType<typeof drawMesh> | undefined;
  let gone = false;
  if (!slot.firstChild) slot.innerHTML = EMPTY;
  const draw = async () => {
    try {
      const mesh = (await import(script)) as typeof import("./meshScript.tsx");
      if (!gone) drawn = mesh.drawMesh(slot, name, url);
    } catch {
      const box = slot.querySelector(".mesh-view > div");
      if (!gone && box)
        box.innerHTML = `<p class="empty-state" role="status">3D files can't be shown in this window.</p>`;
    }
  };
  const watch = new IntersectionObserver(
    (seen) => {
      if (!seen.at(-1)!.isIntersecting) return;
      watch.disconnect();
      void draw();
    },
    { rootMargin: "300px" },
  );
  watch.observe(slot);
  // the view has its own drag: left to the browser, a press gives the note around it the focus, and the note scrolls to
  // its caret, away from the mesh
  const press = (e: MouseEvent) => e.target instanceof HTMLCanvasElement && e.preventDefault();
  slot.addEventListener("mousedown", press);
  return {
    /** The file changed. */
    change(next: MeshUrl) {
      url = next;
      drawn?.show(url);
    },
    remove() {
      gone = true;
      watch.disconnect();
      slot.removeEventListener("mousedown", press);
      drawn?.remove();
    },
  };
}

/** The addresses a page's own HTML gives for a 3D file and those beside it (shared/reader/embeds.ts), which drawing
 *  takes out of it. */
export function meshLinks(slot: HTMLElement): MeshUrl {
  const at = new Map(
    [...slot.querySelectorAll<HTMLAnchorElement>("a[data-mesh-file]")].map((a) => [a.dataset.meshFile, a.href]),
  );
  return (name) => at.get(name) ?? null;
}
