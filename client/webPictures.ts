// The pictures of a page once they are there. One from the web in a page the reader drew (shared/reader/embeds.ts
// webPicture: `img[data-web]`, in a link to its address): loaded, it stands alone as a hub picture does (the lightbox
// takes it); one that can't load (offline, not there, the page's content policy) gives way to a card with its address.
// The editor draws its own (Media.tsx). And in any of them, a drawing with no size of its own is marked (`measure`).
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

/** A picture alone in its figure that says no size (a drawing with a viewBox alone): in a box of no width it is drawn at
 *  none, where one with a size keeps it. Its img says `data-unsized` then, as the renderer writes it for a drawing of
 *  the hub. */
function measure(img: EventTarget | null) {
  if (!(img instanceof HTMLImageElement)) return;
  const figure = img.closest<HTMLElement>("figure.media.img");
  // one not drawn now (the other of a light and dark pair) measures nothing
  if (!figure || !img.getClientRects().length) return;
  figure.style.width = "0";
  img.style.maxWidth = "none";
  img.toggleAttribute("data-unsized", !img.offsetWidth);
  figure.style.width = img.style.maxWidth = "";
}

/** Watches the pictures of `root` (a picture's load and error don't bubble: they are caught on the way down), the web
 *  ones that settled before this included. */
export function watchPictures(root: Document | ShadowRoot) {
  const loaded = (img: EventTarget | null) => {
    settle(img, true);
    measure(img);
  };
  root.addEventListener("load", (e) => loaded(e.target), true);
  root.addEventListener("error", (e) => settle(e.target, false), true);
  for (const img of root.querySelectorAll<HTMLImageElement>("img[data-web]"))
    if (img.complete)
      void img.decode().then(
        () => loaded(img),
        () => settle(img, false),
      );
}
