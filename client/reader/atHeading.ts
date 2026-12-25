// A page opened at a #heading (by its address, a help page or a link): jumped to, and kept there while its pictures
// are still coming, as each one that comes above it pushes it down.

/** What a reader does to go somewhere themselves (a press on a scrollbar is a `pointerdown` too). */
const THEIRS = ["wheel", "touchstart", "pointerdown", "keydown"];

/** Jumps to the heading `id` of the page drawn in `doc`, a frame on, and keeps it in its place until the reader
 *  scrolls, presses a key or clicks, or the page's pictures and videos have all come. Returns what ends it (the page
 *  is left). Who calls it does so only once the page is drawn. */
export function atHeading(doc: { current: HTMLElement | null }, id: string): () => void {
  const end = new AbortController();
  let grows: ResizeObserver | undefined;
  const stop = () => {
    end.abort();
    grows?.disconnect();
  };
  const frame = requestAnimationFrame(() => {
    const page = doc.current;
    if (!page) return;
    const put = () => page.querySelector(`#${CSS.escape(id)}`)?.scrollIntoView({ block: "start" });
    const coming = () =>
      [...page.querySelectorAll("img")].some((i) => !i.complete) ||
      [...page.querySelectorAll("video")].some((v) => !v.readyState && !v.error);
    put();
    if (!coming()) return;
    const came = () => {
      put();
      if (!coming()) stop();
    };
    // none of these rises to the page from its picture: heard on the way down
    for (const type of ["load", "error", "loadedmetadata"])
      page.addEventListener(type, came, { capture: true, signal: end.signal });
    for (const type of THEIRS) addEventListener(type, stop, { capture: true, passive: true, signal: end.signal });
    // and as it grows, before a picture is all there
    grows = new ResizeObserver(put);
    grows.observe(page);
  });
  return () => {
    cancelAnimationFrame(frame);
    stop();
  };
}
