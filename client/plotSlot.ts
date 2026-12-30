// A live plot's place in a page of text (an exported note or site): the still picture stands there until the place comes
// near the screen, so a page of many plots opens as fast as one of none.

/** Has `draw` draw the plot of `slot` then; it gives back what takes the plot out again. A plot that can't be drawn
 *  stays the still picture. */
export function plotSlot(slot: HTMLElement, draw: () => Promise<() => void>) {
  let away: (() => void) | undefined;
  let gone = false;
  const watch = new IntersectionObserver(
    (seen) => {
      if (!seen.at(-1)!.isIntersecting) return;
      watch.disconnect();
      draw().then(
        (remove) => {
          if (gone) remove();
          else away = remove;
        },
        () => {},
      );
    },
    { rootMargin: "300px" },
  );
  watch.observe(slot);
  return {
    remove() {
      gone = true;
      watch.disconnect();
      away?.();
    },
  };
}
