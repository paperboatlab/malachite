// A plot is drawn twice: wide for a page's column and for paper, and again for a card as narrow as a phone's, where the
// wide one scaled down would have text of 4 px. app.css shows the one or the other by the card's width; the other is not
// shown at all, so it is neither read aloud, found nor copied. The narrow one is drawn `NARROW` wide, keeps its 10 px
// text, is thinned for that width, and has its names as the page's text, in as many rows as they need. Pure, no DOM.

export const NARROW = 360;
/** How high the kit draws the narrow one of a results file with one or two axes. */
const HIGH = 300;
/** The kit's room for its row of names under a drawing (its `LEGEND_H`), given back when they are taken out. */
const NAMES_H = 22;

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

/** The kit's row of names under a drawing, each a swatch and its words: it runs off a narrow picture. */
const KIT_NAME =
  /<line [^>]*? stroke="([^"]*)" stroke-width="2"( stroke-dasharray="[^"]*")?\/>\n<text [^>]*>([^<]*)<\/text>\n/g;

/** How the kit is asked for the narrow drawing of a results file whose wide one is `wide`: its axes side by side as the
 *  view has them, and from four on a lane for each, since four side by side leave the plot no width. */
export function narrowSize(wide: string): { width: number; height: number; layout?: "lanes" } {
  const axes = wide.split('transform="rotate(-90 ').length - 1;
  return axes > 3 ? { width: NARROW, height: 66 + axes * 150, layout: "lanes" } : { width: NARROW, height: HIGH };
}

/** The kit's drawing made for `narrowSize`, as it stands on a narrow card: its names under it as the page's text, its
 *  lines thinned. */
export function narrowStill(svg: string, { width, height }: { width: number; height: number }): string {
  const names = [...svg.matchAll(KIT_NAME)].map(([, colour, attrs, label]) => ({ colour, attrs, label }));
  const drawing = svg
    .replace(KIT_NAME, "")
    .replace(
      `height="${height}" viewBox="0 0 ${width} ${height}"`,
      `height="${height - (names.length ? NAMES_H : 0)}" viewBox="0 0 ${width} ${height - (names.length ? NAMES_H : 0)}"`,
    )
    .replace(/<path d="([^"]*)"/g, (_, d: string) => `<path d="${thinPath(d)}"`);
  return drawing + (names.length ? namesHtml(names) : "");
}
