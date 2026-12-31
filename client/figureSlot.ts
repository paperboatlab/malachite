// The place of a JulixPlot figure in a note, in the app and in a page that is none (an exported note or site): the run's
// picture of it and, once that comes on screen, the figure itself over it, to zoom and turn. What draws it is loaded
// then: a note is as fast to open with a figure further down as without. The picture stays under it: it keeps the height
// from the start, and it is what paper prints.

/** How many figures with a 3D axis stay drawn: each holds a WebGL context, and a page has only so many. */
const SOLID_MAX = 8;
const solids = new Set<{ seen: boolean; release: () => void }>();

/** A figure to draw: whether it has a 3D axis, and what draws it in `box` and gives back what takes it out again. */
export type Figure = { solid: boolean; draw: (box: HTMLElement) => () => void };

/** The figure of `file`, as `script` (figureScript.tsx) draws it. */
export const figureOf = (script: typeof import("./figureScript.tsx"), file: string, label: string): Figure => ({
  solid: file.includes('"axis3"'),
  draw: (box) => script.drawFigure(box, file, label),
});

/** Draws what `load` gives over `slot`'s picture. Gives back what takes it out. */
export function figureSlot(slot: HTMLElement, load: () => Promise<Figure>) {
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
    let solid: boolean;
    try {
      const figure = await load();
      if (box !== at) return; // taken out, or out of the page, meanwhile
      slot.append(at);
      slot.classList.add("is-live");
      remove = figure.draw(at);
      solid = figure.solid;
    } catch {
      if (box === at) self.release(); // the picture stands
      return;
    }
    if (!solid) return;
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
