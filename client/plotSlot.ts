// A live plot's place in a page of text (an exported note or site): the still picture stands there until the place comes
// near the screen, so a page of many plots opens as fast as one of none.

/** What the page is scrolled in, where that is not the window itself (the reader's body): the run-up is measured from
 *  its edges, as an observer's margin reaches round nothing inside a scroller that is not its root. */
function scrollerOf(el: Element): Element | null {
  let found: Element | null = null;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement)
    if (/^(auto|scroll)$/.test(getComputedStyle(p).overflowY)) found = p;
  return found;
}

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
    { root: scrollerOf(slot), rootMargin: "300px" },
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
