// The page a slide is laid out on (SLIDE, in shared/slides.ts): the margins round the grid, the gap between its cells,
// and what a number of its columns and rows come to. Its width is its shape's (SLIDE_WIDTHS).
import type { CSSProperties } from "react";
import { type Background, SLIDE, TEXT_SIZES, type TextSize, textPx } from "./slides.ts";

/** A slide has a theme of its own, its background's, whatever the window's: paper and mint are light ones. */
export const themeOf = (background: Background) => (background === "dark" ? "dark" : "light");
/** The margins round the grid and the gap between its cells. */
const PAGE = { side: 80, top: 48, gap: 18 };
const ROW = (SLIDE.height - 2 * PAGE.top - (SLIDE.rows - 1) * PAGE.gap) / SLIDE.rows;
/** The px `columns` columns take on a page `width` px wide, and `rows` rows on any. */
export const pxWide = (columns: number, width: number) => {
  const column = (width - 2 * PAGE.side - (SLIDE.columns - 1) * PAGE.gap) / SLIDE.columns;
  return columns * column + (columns - 1) * PAGE.gap;
};
export const pxTall = (rows: number) => rows * ROW + (rows - 1) * PAGE.gap;
/** The rows a block `height` px tall takes (a px of rounding is not a row more). */
export const rowsOf = (height: number) => Math.max(1, Math.ceil((height + PAGE.gap - 1) / (ROW + PAGE.gap)));
/** What the styles of a page `width` px wide with body text of this size are told (app.css). */
export const pageStyle = (width: number, text: TextSize) =>
  ({
    // the body text against the large size, which is a note's twice and a half
    "--slide-text": textPx(text) / TEXT_SIZES.large,
    "--slide-width": `${width}px`,
    "--slide-px": width,
    "--slide-ratio": `${width} / ${SLIDE.height}`,
    "--slide-side": `${PAGE.side}px`,
    "--slide-top": `${PAGE.top}px`,
    "--slide-gap": `${PAGE.gap}px`,
  }) as CSSProperties;
