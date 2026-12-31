// mesh.js, the script that reads and draws a 3D file (`![[arm.stl]]`): the kit's view with three.js and a React of its
// own, in a file beside the page's script, so that a page with no 3D file in sight never loads it (meshSlot.ts does). Its
// reader, mesh-worker.js, stands beside it (scripts/build.ts).
import { checkMeshSize, MESH_LIMITS, meshFiles, MeshView } from "@paperboatlab/ui/stage";
import { createRoot } from "react-dom/client";
import type { MeshUrl } from "./meshSlot.ts";

/** Through a Blob, as a browser takes a worker only from the page's own address: an exported site may have its scripts
 *  on another one, and Malachite shows an export in an origin of its own. */
const beside = () => startWorker(`importScripts(${JSON.stringify(new URL("mesh-worker.js", import.meta.url).href)})`);
export const startWorker = (script: string) =>
  new Worker(URL.createObjectURL(new Blob([script], { type: "text/javascript" })));

async function bytes(name: string, url: string | null): Promise<Blob | null> {
  const r = url === null ? null : await fetch(url);
  if (!r || r.status === 404) return null;
  if (!r.ok) throw new Error(`it can't be read (${r.status})`);
  const size = Number(r.headers.get("content-length"));
  if (size > MESH_LIMITS.bytes) void r.body?.cancel(); // none of it is brought: the kit says why
  checkMeshSize(name, size);
  return r.blob();
}

/** Which of its axes points up. An STL and a PLY don't say; they come from CAD programs and 3D scanners, where z does. A
 *  glTF has y up by its standard, and Blender writes an OBJ so. */
const upOf = (name: string) => (/\.(stl|ply)$/i.test(name) ? "z" : "y");

/** Draws the 3D file `name` in `slot`, in place of what is there. */
export function drawMesh(slot: HTMLElement, name: string, url: MeshUrl, worker = beside) {
  const root = createRoot(slot);
  const show = (at: MeshUrl) => {
    const meshes = meshFiles({ bring: (n) => bytes(n, at(n)), worker });
    // on a slide the place keeps its size on paper, so the picture there takes its shape
    root.render(<MeshView src={name} up={upOf(name)} meshes={meshes} ownShape={!!slot.closest(".slide")} />);
  };
  show(url);
  return {
    /** The file changed: read again, the camera where the person left it. */
    show,
    remove: () => root.unmount(),
  };
}
