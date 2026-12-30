// The place of a JulixPlot figure in a note: the run's picture of it and, once that comes on screen, the figure itself
// over it, to zoom and turn. figure.js, which draws it, is loaded then: a note is as fast to open with a figure further
// down as without. The picture stays under it: it keeps the height from the start, and it is what paper prints.

/** How many figures with a 3D axis stay drawn: each holds a WebGL context, and a page has only so many. */
const SOLID_MAX = 8;
const solids = new Set<{ seen: boolean; release: () => void }>();

/** Draws the figure file `figure` over `slot`'s picture; `script`: figure.js's address. Gives back what takes it out. */
export function figureSlot(slot: HTMLElement, figure: string, label: string, script: string) {
  let box: HTMLElement | null = null;
  let remove: (() => void) | undefined;
  const self = {
    seen: false,
    release() {
      remove?.();
      remove = undefined;
      box?.remove();
      box = null;
      slot.classList.remove("is-live");
      solids.delete(self);
    },
  };
  const draw = async () => {
    if (box) return;
    const at = document.createElement("div");
    at.className = "figure-live";
    box = at;
    try {
      const { drawFigure } = (await import(script)) as typeof import("./figureScript.tsx");
      if (box !== at) return; // taken out, or out of the page, meanwhile
      slot.append(at);
      slot.classList.add("is-live");
      remove = drawFigure(at, figure, label);
    } catch {
      if (box === at) self.release(); // the picture stands
      return;
    }
    if (!figure.includes('"axis3"')) return;
    solids.add(self);
    // past the limit, the oldest one out of sight goes back to its picture, and is drawn again when it is seen
    if (solids.size > SOLID_MAX) [...solids].find((s) => !s.seen)?.release();
  };
  const watch = new IntersectionObserver((entries) => {
    self.seen = entries.at(-1)!.isIntersecting;
    if (self.seen) void draw();
  });
  watch.observe(slot);
  // a press on the figure is the figure's: left to the browser, it gives the note around it the focus, and the note
  // scrolls to its caret; the figure's keys still need the focus
  const press = (e: MouseEvent) => {
    const at = e.target as Element;
    if (!box?.contains(at) || at.closest("button, input")) return;
    e.preventDefault();
    const keys = at.closest<HTMLElement>("[tabindex]");
    if (keys && box.contains(keys)) keys.focus({ preventScroll: true });
  };
  slot.addEventListener("mousedown", press);
  return () => {
    watch.disconnect();
    slot.removeEventListener("mousedown", press);
    self.release();
  };
}
