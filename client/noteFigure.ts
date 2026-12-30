// note-figure.js, the script of a note exported as one HTML file with a JulixPlot figure (server/noteHtml.ts):
// figureScript.tsx's drawing, each figure's file inside the page.
import * as script from "./figureScript.tsx";
import { figureOf, figureSlot } from "./figureSlot.ts";

const files = new Map(
  [...document.querySelectorAll<HTMLElement>("script[data-figure-data]")].map((s) => [
    s.dataset.figureData,
    s.textContent,
  ]),
);
for (const slot of document.querySelectorAll<HTMLElement>("[data-figure]")) {
  const file = files.get(slot.dataset.figure)!;
  figureSlot(slot, async () => figureOf(script, file, slot.querySelector("img")!.alt));
}
