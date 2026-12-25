// note-mesh.js, the script of a note exported as one HTML file that shows a 3D file (server/noteHtml.ts): mesh.js's
// drawing, the 3D files and the worker that reads them inside the page itself.
import { drawMesh, startWorker } from "./meshScript.tsx";
import { meshLinks } from "./meshSlot.ts";

const worker = document.getElementById("mesh-worker")!.textContent!;
for (const slot of document.querySelectorAll<HTMLElement>("[data-mesh]"))
  drawMesh(slot, slot.dataset.mesh!, meshLinks(slot), () => startWorker(worker));
