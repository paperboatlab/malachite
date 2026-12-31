// The code on exported slides in the colours the window gives it: its editor theme, light or dark as the slides are,
// by the language's grammar (editor/highlight.ts), in place of the reader's own few colours. The window writes them
// into the page the server made, as the theme is this window's own setting.
import { type EditorPalette, highlightRanges, highlightStyleOf } from "@paperboatlab/ui/editor";
import { languageOf } from "./editor/highlight.ts";

/** `html`, a page of slides, with its code coloured as `palette` colours it, and the colours' styles in its head. */
export function inWindowColours(html: string, palette: EditorPalette): string {
  const page = new DOMParser().parseFromString(html, "text/html");
  const blocks = page.querySelectorAll('.slide pre code[class^="language-"]');
  if (!blocks.length) return html;
  for (const code of blocks) {
    const text = code.textContent!,
      language = languageOf(code.className.slice("language-".length));
    code.textContent = "";
    let at = 0;
    for (const t of language ? highlightRanges(text, language, palette) : []) {
      const span = page.createElement("span");
      span.className = t.cls;
      span.textContent = text.slice(t.from, t.to);
      code.append(text.slice(at, t.from), span);
      at = t.to;
    }
    code.append(text.slice(at));
  }
  const style = page.createElement("style");
  style.textContent = highlightStyleOf(palette).module?.getRules() ?? "";
  page.head.append(style);
  return `<!doctype html>\n${page.documentElement.outerHTML}\n`;
}
