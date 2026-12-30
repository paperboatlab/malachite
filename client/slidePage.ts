// The page a slide is laid out on (SLIDE, in shared/slides.ts): the margins round the grid, the gap between its cells,
// and what a number of its columns and rows come to.
import type { CSSProperties } from "react";
import { SLIDE } from "../shared/slides.ts";

/** The margins round the grid and the gap between its cells. */
const PAGE = { side: 80, top: 48, gap: 18 };
const COLUMN = (SLIDE.width - 2 * PAGE.side - (SLIDE.columns - 1) * PAGE.gap) / SLIDE.columns;
const ROW = (SLIDE.height - 2 * PAGE.top - (SLIDE.rows - 1) * PAGE.gap) / SLIDE.rows;
/** The px `columns` columns and `rows` rows take. */
export const pxWide = (columns: number) => columns * COLUMN + (columns - 1) * PAGE.gap;
export const pxTall = (rows: number) => rows * ROW + (rows - 1) * PAGE.gap;
/** The rows a block `height` px tall takes (a px of rounding is not a row more). */
export const rowsOf = (height: number) => Math.max(1, Math.ceil((height + PAGE.gap - 1) / (ROW + PAGE.gap)));
export const STYLE = {
  "--slide-width": `${SLIDE.width}px`,
  "--slide-ratio": `${SLIDE.width} / ${SLIDE.height}`,
  "--slide-side": `${PAGE.side}px`,
  "--slide-top": `${PAGE.top}px`,
  "--slide-gap": `${PAGE.gap}px`,
} as CSSProperties;
