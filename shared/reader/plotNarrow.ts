// A plot is drawn twice: wide for a page's column and for paper, and again for a card as narrow as a phone's, where the
// wide one scaled down would have text of 4 px. app.css shows the one or the other by the card's width; the other is not
// shown at all, so it is neither read aloud, found nor copied. The narrow one is drawn `NARROW` wide, keeps its 10 px
// text and is thinned for that width. A plot's names are the page's text, once for both, in as many rows as they need
// (a results file's title too): the drawings have none. Pure, no DOM.

export const NARROW = 360;
/** How large a results file's wide drawing is made. */
export const WIDE = { width: 720, height: 338 };
/** How high its narrow one is with up to three axes. */
const HIGH = 278;

export const twice = (wide: string, narrow: string) =>
  `<div class="rd-wide">${wide}</div><div class="rd-narrow">${narrow}</div>`;

/** A plot's names over or under it, as the page's text (`.rd-plot-legend`); `label` already escaped, `attrs` more of
 *  the swatch's line. */
export const namesHtml = (lines: readonly { colour: string; label: string; attrs?: string }[]) =>
  `<div class="rd-plot-legend">${lines
    .map(
      (l) =>
        `<span><svg width="14" height="2" aria-hidden="true"><path d="M0 1h14" stroke="${l.colour}" stroke-width="2"${l.attrs ?? ""}/></svg>${l.label}</span>`,
    )
    .join("")}</div>`;

type Point = readonly [number, number];

/** No more than four of a line's points to each column of the drawing, a unit wide: the first, the lowest, the highest
 *  and the last, in their order. */
function thinned(points: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 0, j = 0; i < points.length; i = j) {
    let low = i,
      high = i;
    for (j = i + 1; j < points.length && Math.floor(points[j][0]) === Math.floor(points[i][0]); j++) {
      if (points[j][1] < points[low][1]) low = j;
      if (points[j][1] > points[high][1]) high = j;
    }
    for (const k of new Set([i, Math.min(low, high), Math.max(low, high), j - 1])) out.push(points[k]);
  }
  return out;
}

/** A plot's line (its path's `d`, of M, L, H and V) thinned for the drawing it is in; stairs stay stairs. */
export function thinPath(d: string): string {
  const pieces: Point[][] = [];
  let x = 0,
    y = 0;
  for (const [, command, args] of d.matchAll(/([MLHV])([^MLHV]*)/g)) {
    const a = args.trim().split(" ").map(Number);
    if (command === "H") x = a[0];
    else if (command === "V") y = a[0];
    else [x, y] = a;
    if (command === "M" || !pieces.length) pieces.push([]);
    pieces[pieces.length - 1].push([x, y]);
  }
  return pieces
    .map((p) =>
      thinned(p)
        .map(([px, py], i) => `${i ? "L" : "M"}${px} ${py}`)
        .join(""),
    )
    .join("");
}

/** How the narrow drawing of a results file with `axes` of them is made: side by side as the view has them, and from
 *  four on a lane for each, since four side by side leave the plot no width. */
export function narrowSize(axes: number): { width: number; height: number; layout?: "lanes" } {
  return axes > 3 ? { width: NARROW, height: 44 + axes * 150, layout: "lanes" } : { width: NARROW, height: HIGH };
}
