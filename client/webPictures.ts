// A picture from the web in a page the reader drew (shared/reader/embeds.ts webPicture: `img[data-web]`, in a link to
// its address). Loaded, it stands alone as a hub picture does (the lightbox takes it); one that can't load (offline,
// not there, the page's content policy) gives way to a card with its address. The editor draws its own (Media.tsx).
import { NOT_LOADED } from "../shared/reader/embeds.ts";

function settle(img: EventTarget | null, loaded: boolean) {
  if (!(img instanceof HTMLImageElement) || !img.dataset.web) return;
  const link = img.closest("a.web-embed");
  if (loaded) return link?.replaceWith(img);
  const address = img.getAttribute("src")!,
    card = document.createElement("span");
  card.className = "embed-card web-failed";
  const add = (tag: string, words: string) => {
    const el = card.appendChild(document.createElement(tag));
    el.textContent = words;
    return el;
  };
  if (img.dataset.label) add("b", img.dataset.label);
  // inside a link (a badge), the address is words: a link holds no other
  const a = add(img.closest("a:not(.web-embed)") ? "span" : "a", address);
  if (a instanceof HTMLAnchorElement) Object.assign(a, { href: address, target: "_blank", rel: "noreferrer" });
  add("small", NOT_LOADED);
  (link ?? img).replaceWith(card);
}

/** Watches the web pictures of `root` (a picture's load and error don't bubble: they are caught on the way down), those
 *  that settled before this included. */
export function watchWebPictures(root: Document | ShadowRoot) {
  root.addEventListener("load", (e) => settle(e.target, true), true);
  root.addEventListener("error", (e) => settle(e.target, false), true);
  for (const img of root.querySelectorAll<HTMLImageElement>("img[data-web]"))
    if (img.complete)
      void img.decode().then(
        () => settle(img, true),
        () => settle(img, false),
      );
}
