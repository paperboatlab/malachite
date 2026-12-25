// A note's quick diagram: boxes, decisions and labels joined by arrows, kept beside the note as
// `diagrams/<note>-<n>.diagram.svg`. The file is the picture (any viewer draws it, and its own <style> follows the
// reader's light or dark), and its <metadata id="malachite-diagram"> holds what Malachite edits, as JSON with one
// line per shape and per arrow, so a diff reads. Pure functions: written the same every time (byte-stable).

export type Kind = "box" | "dec" | "label";
export type Shape = { id: string; kind: Kind; x: number; y: number; w: number; h: number; text: string };
export type Arrow = { from: string; to: string; text: string };
/** `over`: the file had more than MAX_SHAPES shapes (or 4× as many arrows); only the first are read, and it opens
 *  view-only, so a save never drops the rest. */
export type Diagram = { shapes: Shape[]; arrows: Arrow[]; over?: number };
/** The most shapes a diagram is read with: a quick diagram is far smaller; a file with more is someone else's. */
export const MAX_SHAPES = 5000;

/** The box around the shapes: a loop, as a spread of a long list into Math.min overflows the stack. */
function bounds(shapes: readonly Shape[]) {
  let L = Infinity,
    T = Infinity,
    R = -Infinity,
    B = -Infinity;
  for (const n of shapes) {
    L = Math.min(L, n.x);
    T = Math.min(T, n.y);
    R = Math.max(R, n.x + n.w);
    B = Math.max(B, n.y + n.h);
  }
  return shapes.length ? { L, T, R, B } : { L: 0, T: 0, R: 0, B: 0 };
}

export const SIZE: Record<Kind, [number, number]> = { box: [120, 44], dec: [128, 72], label: [110, 28] };
export const GRID = 8;
/** A line of text, as the picture and the canvas draw it (the picture's <tspan> dy, the canvas's line-height). */
const LINE = 15;
/** A decision's text may use this share of its width: a diamond narrows towards its top and bottom, so its text
 *  has to stay in the middle band to fit inside it. */
const DEC_TEXT = 0.62;
/** The room above and below a shape's text. */
const TEXT_PAD: Record<Kind, number> = { box: 12, dec: 0, label: 4 };
/** How far a shape may be from the origin, and how long a side; beyond that a file's numbers are clamped. */
const MAX = 100_000,
  LONG = 4_000;
const PAD = 16;

/** Control characters XML doesn't allow (a label pasted from elsewhere): dropped, so the file stays a picture. */
const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const esc = (s: string) =>
  s.replace(CTRL, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** JSON inside XML: no <, > or & to escape, so the metadata is JSON as written. */
const json = (v: unknown) =>
  JSON.stringify(v).replace(/[<>&]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
const r = Math.round;

/** A shape's four ports: top, right, bottom, left. */
export const ports = (n: Shape): [number, number][] => [
  [n.x + n.w / 2, n.y],
  [n.x + n.w, n.y + n.h / 2],
  [n.x + n.w / 2, n.y + n.h],
  [n.x, n.y + n.h / 2],
];
/** About a character of an arrow's words, in px at their 12 px. */
const WORD = 6;
/** An arrow's path: `mid` is where its label goes, `end` the port it arrives at (0 top, 1 right, 2 bottom, 3 left). */
export type Route = { d: string; mid: [number, number]; across: boolean; end: number };
/** The way from a to b where nothing is in it: out of the sides that face each other, with one or two right-angle
 *  bends. Its label goes at `mid`, centred over it when `across`, else to its right: by a bent arrow's middle leg, which
 *  an arrow to another shape from the same port doesn't share. Words with no room between the two shapes go where
 *  neither is over them. */
function route(a: Shape, b: Shape, text = ""): Route {
  const gx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)),
    gy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h)),
    pa = ports(a),
    pb = ports(b);
  if (gx >= gy) {
    const [p, q, end] = b.x > a.x ? [pa[1], pb[3], 3] : [pa[3], pb[1], 1],
      mx = r((p[0] + q[0]) / 2),
      dy = Math.abs(p[1] - q[1]),
      // words wider than the gap would end under a shape: over both shapes then
      wide = text.length * WORD > Math.abs(q[0] - p[0]),
      over = Math.min(a.y, b.y);
    if (dy < 1) return { d: `M${p[0]} ${p[1]}H${q[0]}`, mid: [mx, wide ? over : p[1]], across: true, end };
    // beside the upright middle leg; over the higher end when the two are too close for a line of words between them,
    // or when the words would reach the next shape
    const high = dy < 20 || 6 + text.length * WORD > Math.abs(q[0] - mx);
    return {
      d: `M${p[0]} ${p[1]}H${mx}V${q[1]}H${q[0]}`,
      mid: [mx, wide ? over : high ? Math.min(p[1], q[1]) : r((p[1] + q[1]) / 2)],
      across: wide || high,
      end,
    };
  }
  const [p, q, end] = b.y > a.y ? [pa[2], pb[0], 0] : [pa[0], pb[2], 2],
    my = r((p[1] + q[1]) / 2),
    dx = Math.abs(p[0] - q[0]);
  if (dx < 1) return { d: `M${p[0]} ${p[1]}V${q[1]}`, mid: [p[0], my], across: false, end };
  // over the level middle leg where the words fit between the upright ones (about 7 px a character), else beside both
  const fits = dx >= text.length * 7 + 8;
  return {
    d: `M${p[0]} ${p[1]}V${my}H${q[0]}V${q[1]}`,
    mid: [fits ? r((p[0] + q[0]) / 2) : Math.max(p[0], q[0]), my],
    across: fits,
    end,
  };
}

type Point = [number, number];
type Leg = [Point, Point];
/** A path's straight parts, read from the M, H and V it is written with. */
const legs = (d: string): Leg[] => {
  const at: Point[] = [];
  for (const [, c, a, b] of d.matchAll(/([MHV])(-?[\d.]+)(?: (-?[\d.]+))?/g)) {
    const [x, y] = at[at.length - 1] ?? [0, 0];
    at.push(c === "M" ? [+a, +b] : c === "H" ? [+a, y] : [x, +a]);
  }
  return at.slice(1).map((q, i) => [at[i], q]);
};
const through = ([p, q]: Leg, n: Shape) =>
  Math.max(p[0], q[0]) > n.x + 1 &&
  Math.min(p[0], q[0]) < n.x + n.w - 1 &&
  Math.max(p[1], q[1]) > n.y + 1 &&
  Math.min(p[1], q[1]) < n.y + n.h - 1;
/** Two parts on one line, or so near that they read as one (`k`: the axis they run along). */
const along = ([p, q]: Leg, [s, t]: Leg) =>
  [0, 1].some((k) => {
    const o = 1 - k;
    return (
      p[o] === q[o] &&
      s[o] === t[o] &&
      Math.abs(p[o] - s[o]) < 6 &&
      Math.min(Math.max(p[k], q[k]), Math.max(s[k], t[k])) - Math.max(Math.min(p[k], q[k]), Math.min(s[k], t[k])) > 6
    );
  });
/** Other ways from a to b, for an arrow whose first one is in the way: with one bend, then round both shapes. */
function detours(a: Shape, b: Shape): Route[] {
  const [at, ar, ab, al] = ports(a),
    [bt, br, bb, bl] = ports(b),
    [ax, ay] = [a.x + a.w / 2, a.y + a.h / 2],
    [bx, by] = [b.x + b.w / 2, b.y + b.h / 2];
  const via = (end: number, ...at: Point[]): Route => {
    const [, p, q] = at, // its words: by the second leg, as a bent arrow's are by its middle one
      across = p[1] === q[1];
    const d = at.map(([x, y], i) => (!i ? `M${x} ${y}` : x === at[i - 1][0] ? `V${y}` : `H${x}`)).join("");
    return { d, mid: [r((p[0] + q[0]) / 2), r((p[1] + q[1]) / 2)], across, end };
  };
  const found: Route[] = [];
  // down or up, then into the side that faces a
  const out = by > a.y + a.h ? ab : by < a.y ? at : null,
    into = ax < b.x ? 3 : ax > b.x + b.w ? 1 : null;
  if (out && into !== null) {
    const q = into === 3 ? bl : br;
    found.push(via(into, out, [out[0], q[1]], q));
  }
  // out of a side, then into the top or the bottom
  const side = bx > a.x + a.w ? ar : bx < a.x ? al : null,
    onto = ay < b.y ? 0 : ay > b.y + b.h ? 2 : null;
  if (side && onto !== null) {
    const q = onto === 0 ? bt : bb;
    found.push(via(onto, side, [q[0], side[1]], q));
  }
  const gap = 2 * GRID,
    below = Math.max(a.y + a.h, b.y + b.h) + gap,
    above = Math.min(a.y, b.y) - gap,
    right = Math.max(a.x + a.w, b.x + b.w) + gap,
    left = Math.min(a.x, b.x) - gap;
  found.push(
    via(2, ab, [ab[0], below], [bb[0], below], bb),
    via(0, at, [at[0], above], [bt[0], above], bt),
    via(1, ar, [right, ar[1]], [right, br[1]], br),
    via(3, al, [left, al[1]], [left, bl[1]], bl),
  );
  return found;
}

/** A drawing with more shapes or arrows than this keeps every arrow's first way: looking for others would be slow. */
const ROUTED = 200;
/** Every arrow's path, in the arrows' order; null for one whose shapes are not there. An arrow goes the plain way
 *  (`route`) unless that runs through a shape, or lies on the line of an earlier arrow that shares neither its start nor
 *  its end (which would give one line two heads); then it takes the first other way that does neither, if there is
 *  one. */
export function routes(shapes: readonly Shape[], arrows: readonly Arrow[]): (Route | null)[] {
  const by = new Map(shapes.map((n) => [n.id, n]));
  const look = shapes.length <= ROUTED && arrows.length <= ROUTED;
  const drawn: { from: string; to: string; legs: Leg[] }[] = [];
  return arrows.map(({ from, to, text }) => {
    const a = by.get(from),
      b = by.get(to);
    if (!a || !b) return null;
    const clear = (way: Route) => {
      const mine = legs(way.d);
      return (
        !mine.some((leg) => shapes.some((n) => through(leg, n))) &&
        !drawn.some((o) => o.from !== from && o.to !== to && o.legs.some((l) => mine.some((m) => along(l, m))))
      );
    };
    const plain = route(a, b, text),
      way = !look || clear(plain) ? plain : (detours(a, b).find(clear) ?? plain);
    if (look) drawn.push({ from, to, legs: legs(way.d) });
    return way;
  });
}

/** A shape's text in lines that fit its width (about 7 px a character at 13 px): a newline in the text is a line of
 *  its own (an empty one stays empty), and each line wraps to the width. */
export function wrap(s: string, w: number): string[] {
  const max = Math.max(4, Math.floor((w - 14) / 7)),
    out: string[] = [];
  for (const part of s.split("\n")) {
    let line = "";
    for (const word of part.split(/\s+/).filter(Boolean)) {
      if (line && `${line} ${word}`.length > max) {
        out.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
  }
  return out;
}

/** The width a shape's text may use: a decision's is narrower, so that its text stays inside the diamond. */
export function textWidth(kind: Kind, w: number): number {
  return kind === "dec" ? Math.round(w * DEC_TEXT) : w;
}

/** The height a shape needs for its text: its lines with room around them, on the grid, and never less than the
 *  kind's own height. A decision's text sits in a diamond, which narrows towards its top and bottom: the text has
 *  to fit in the diamond's middle band, so a decision grows faster than a box. */
export function heightFor(kind: Kind, text: string, w: number): number {
  const block = wrap(text, textWidth(kind, w)).length * LINE;
  const need =
    kind === "dec"
      ? block / (1 - DEC_TEXT) + GRID // the text's band in the diamond, with a grid's room to spare
      : block + 2 * TEXT_PAD[kind];
  return Math.max(SIZE[kind][1], Math.ceil(need / GRID) * GRID);
}

const STYLE = `<style>
.s{fill:#ffffff;stroke:#45524d;stroke-width:1.5}
.label .s{fill:none;stroke:none}
.w{fill:none;stroke:#5f6d68;stroke-width:1.5}
.ah{fill:#5f6d68}
text{fill:#1c2321;font:13px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-anchor:middle}
.wl{font-size:12px;fill:#4d5a55}
@media (prefers-color-scheme: dark){.s{fill:#1e2422;stroke:#a3b1ac}.w{stroke:#8e9c97}.ah{fill:#8e9c97}text{fill:#e4ebe8}.wl{fill:#a3b1ac}}
</style>`;

/** The diagram as its file: the picture and its metadata. A shape's height follows its text, so a shape with more
 *  lines is drawn taller (and its file says so). */
export function toSvg(d: Diagram): string {
  const shapes = d.shapes.map((n) => ({ ...n, h: heightFor(n.kind, n.text, n.w) }));
  const ways = routes(shapes, d.arrows);
  // an arrow that goes round a shape may pass outside them all
  const corners = ways.flatMap((w) => (w ? legs(w.d).flat() : [])).map(([x, y]) => ({ x, y, w: 0, h: 0 }));
  const bx = bounds(shapes.length ? [...shapes, ...(corners as Shape[])] : shapes),
    x0 = bx.L - PAD,
    y0 = bx.T - PAD,
    w = bx.R + PAD - x0,
    h = bx.B + PAD - y0;
  const meta = [
    `{"malachite-diagram":1,"shapes":[`,
    shapes.map((n) => json({ id: n.id, kind: n.kind, x: n.x, y: n.y, w: n.w, h: n.h, text: n.text })).join(",\n"),
    `],"arrows":[`,
    d.arrows.map((a) => json({ from: a.from, to: a.to, text: a.text })).join(",\n"),
    `]}`,
  ]
    .filter((l) => l !== "")
    .join("\n");
  const arrows = d.arrows
    .map((a, i) => {
      const rt = ways[i];
      if (!rt) return "";
      const label = a.text
        ? rt.across
          ? `<text class="wl" x="${rt.mid[0]}" y="${rt.mid[1] - 6}">${esc(a.text)}</text>`
          : `<text class="wl" x="${rt.mid[0] + 6}" y="${rt.mid[1] + 4}" style="text-anchor:start">${esc(a.text)}</text>`
        : "";
      return `<g><path class="w" d="${rt.d}" marker-end="url(#ah)"/>${label}</g>\n`;
    })
    .join("");
  const drawn = shapes
    .map((n) => {
      const cx = n.x + n.w / 2,
        cy = n.y + n.h / 2,
        lines = wrap(n.text, textWidth(n.kind, n.w));
      const sh =
        n.kind === "dec"
          ? `<path class="s" d="M${cx} ${n.y}L${n.x + n.w} ${cy}L${cx} ${n.y + n.h}L${n.x} ${cy}Z"/>`
          : `<rect class="s" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${n.kind === "label" ? 3 : 6}"/>`;
      const text = n.text
        ? `<text y="${cy - (lines.length - 1) * 7.5 + 4.5}">${lines.map((l, k) => `<tspan x="${cx}"${k ? ' dy="15"' : ""}>${esc(l)}</tspan>`).join("")}</text>`
        : "";
      return `<g class="${n.kind}">${sh}${text}</g>\n`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="${w}" height="${h}">
${STYLE}
<metadata id="malachite-diagram">
${meta}
</metadata>
<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ah" d="M0 1 9 5 0 9z"/></marker></defs>
${arrows}${drawn}</svg>
`;
}

/** The diagram a file holds, or null when it has no Malachite metadata (a plain picture). */
export function fromSvg(svg: string): Diagram | null {
  const m = /<metadata id="malachite-diagram">([\s\S]*?)<\/metadata>/.exec(svg);
  if (!m) return null;
  try {
    const j = JSON.parse(m[1]) as { shapes?: Partial<Shape>[]; arrows?: Partial<Arrow>[] };
    const kinds = Object.keys(SIZE) as Kind[];
    // a hub can come from someone else: what the file says is kept in bounds, so a save writes a valid picture
    const list = <T>(v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is Partial<T> => !!x && typeof x === "object") : [];
    const num = (v: unknown, or: number, lo: number, hi: number) =>
      typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;
    const text = (v: unknown) => String(v ?? "").replace(CTRL, "");
    const ids = new Set<string>(),
      all = list<Shape>(j.shapes),
      lines = list<Arrow>(j.arrows);
    const over = all.length > MAX_SHAPES || lines.length > 4 * MAX_SHAPES ? all.length : undefined;
    const shapes = all
      .slice(0, MAX_SHAPES)
      .filter((n) => typeof n.id === "string" && !ids.has(n.id) && ids.add(n.id))
      .map((n): Shape => {
        const kind = kinds.includes(n.kind as Kind) ? (n.kind as Kind) : "box";
        const w = num(n.w, SIZE[kind][0], 8, LONG),
          t = text(n.text);
        return {
          id: n.id!,
          kind,
          x: num(n.x, 0, -MAX, MAX),
          y: num(n.y, 0, -MAX, MAX),
          w,
          h: heightFor(kind, t, w), // the height follows the text, as it is written
          text: t,
        };
      });
    const seen = new Set<string>();
    const arrows = lines
      .slice(0, 4 * MAX_SHAPES)
      .filter(
        (a) =>
          ids.has(a.from!) &&
          ids.has(a.to!) &&
          a.from !== a.to &&
          !seen.has(`${a.from}>${a.to}`) &&
          seen.add(`${a.from}>${a.to}`),
      )
      .map((a) => ({ from: a.from!, to: a.to!, text: text(a.text) }));
    return over === undefined ? { shapes, arrows } : { shapes, arrows, over };
  } catch {
    return null;
  }
}

/** The shapes `ids` lined up on the side or centre of the group they make. */
export function align(
  d: Diagram,
  ids: readonly string[],
  k: "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom",
): Diagram {
  const S = d.shapes.filter((n) => ids.includes(n.id));
  if (S.length < 2) return d;
  const { L, R, T, B } = bounds(S);
  return {
    ...d,
    shapes: d.shapes.map((n) =>
      !ids.includes(n.id)
        ? n
        : {
            ...n,
            x: k === "left" ? L : k === "right" ? R - n.w : k === "hcenter" ? r((L + R) / 2 - n.w / 2) : n.x,
            y: k === "top" ? T : k === "bottom" ? B - n.h : k === "vcenter" ? r((T + B) / 2 - n.h / 2) : n.y,
          },
    ),
  };
}
/** The shapes `ids` spread evenly across (x) or down (y), the first and last staying where they are. */
export function distribute(d: Diagram, ids: readonly string[], ax: "x" | "y"): Diagram {
  const S = d.shapes.filter((n) => ids.includes(n.id)).sort((a, b) => a[ax] - b[ax]),
    s = ax === "x" ? "w" : "h";
  if (S.length < 3) return d;
  const span = S.at(-1)![ax] + S.at(-1)![s] - S[0][ax],
    gap = (span - S.reduce((t, n) => t + n[s], 0)) / (S.length - 1);
  const at = new Map<string, number>();
  let p = S[0][ax];
  for (const n of S) {
    at.set(n.id, r(p));
    p += n[s] + gap;
  }
  return { ...d, shapes: d.shapes.map((n) => (at.has(n.id) ? { ...n, [ax]: at.get(n.id)! } : n)) };
}

/** A Mermaid flowchart (`flowchart LR`, `graph TD`: nodes `A[text]`, `B{text}`, `C(text)`, arrows `-->`,
 *  `-- text -->`, `-->|text|`) as a diagram, laid out in columns (LR) or rows (TD); null for any other Mermaid. */
export function fromMermaid(src: string): Diagram | null {
  const lines = src
    .split("\n")
    .map((l) => l.replace(/%%.*$/, "").trim())
    .filter(Boolean);
  const head = /^(?:flowchart|graph)\s*(LR|RL|TD|TB|BT)?\s*;?$/.exec(lines[0] ?? "");
  if (!head) return null;
  const down = !head[1] || /^(TD|TB|BT)$/.test(head[1]);
  const shapes = new Map<string, Shape>(),
    arrows: Arrow[] = [];
  const NODE = /^([\w-]+)\s*(?:\[\(?"?([^\]"]*)"?\)?\]|\{"?([^}"]*)"?\}|\(\(?"?([^)"]*)"?\)?\))?/;
  const node = (s: string): string | null => {
    const m = NODE.exec(s.trim());
    if (!m) return null;
    const id = m[1],
      text = m[2] ?? m[3] ?? m[4];
    const old = shapes.get(id);
    if (!old || text !== undefined) {
      const kind: Kind = m[3] !== undefined ? "dec" : "box";
      const t = (text ?? old?.text ?? id).trim();
      shapes.set(id, {
        id,
        kind,
        x: 0,
        y: 0,
        w: SIZE[kind][0],
        h: heightFor(kind, t, SIZE[kind][0]),
        text: t,
      });
    }
    return id;
  };
  for (const l of lines.slice(1)) {
    if (/^(subgraph|end|classDef|class|style|linkStyle|click)\b/.test(l)) continue;
    const parts = l.split(/\s*(--\s*[^->|]+?\s*-->|-->\|[^|]*\||-->|---|==>|-\.->)\s*/);
    let prev = node(parts[0]);
    for (let i = 1; i + 1 < parts.length; i += 2) {
      const next = node(parts[i + 1]);
      const t = /^--\s*(.+?)\s*-->$/.exec(parts[i])?.[1] ?? /^-->\|(.*)\|$/.exec(parts[i])?.[1] ?? "";
      if (prev && next) arrows.push({ from: prev, to: next, text: t.trim() });
      prev = next;
    }
  }
  if (!shapes.size) return null;
  // layers: the longest path from a start, back arrows (a loop) left out
  const out = new Map<string, string[]>(),
    order = [...shapes.keys()],
    layer = new Map<string, number>(),
    on = new Set<string>();
  for (const a of arrows) out.set(a.from, [...(out.get(a.from) ?? []), a.to]);
  const visit = (id: string, depth: number) => {
    if (on.has(id) || (layer.get(id) ?? -1) >= depth) return;
    layer.set(id, depth);
    on.add(id);
    for (const t of out.get(id) ?? []) visit(t, depth + 1);
    on.delete(id);
  };
  const into = new Set(arrows.map((a) => a.to));
  for (const id of order) if (!into.has(id)) visit(id, 0);
  for (const id of order) if (!layer.has(id)) visit(id, 0);
  const rows = new Map<number, number>();
  for (const id of order) {
    const n = shapes.get(id)!,
      l = layer.get(id)!,
      k = rows.get(l) ?? 0;
    rows.set(l, k + 1);
    const [main, cross] = down ? [l * 112, k * 176] : [l * 176, k * 112];
    n.x = (down ? cross : main) + (down ? (128 - n.w) / 2 : 0);
    n.y = (down ? main : cross) + (down ? 0 : (72 - n.h) / 2);
  }
  return { shapes: order.map((id) => shapes.get(id)!), arrows };
}

/** The next free name for a note's diagram: `diagrams/<note>-<n>.diagram.svg` beside it (hub-relative). */
export function diagramPath(note: string, taken: (p: string) => boolean): string {
  const dir = note.includes("/") ? note.slice(0, note.lastIndexOf("/") + 1) : "",
    stem = note.slice(dir.length).replace(/\.md$/, "");
  for (let n = 1; ; n++) {
    const p = `${dir}diagrams/${stem}-${n}.diagram.svg`;
    if (!taken(p)) return p;
  }
}
export const isDiagram = (p: string) => p.toLowerCase().endsWith(".diagram.svg");
/** A path as an image line's destination: a space, a parenthesis, `<`, `>`, `#`, `?` or `%` percent-encoded, so CommonMark, GitHub
 *  and Blocks all read `![…](diagrams/Tank run (v2)-1.diagram.svg)` as a picture; other letters (é, 水) stay as they are. */
export const linkPath = (p: string) =>
  p.replace(/[%\s()<>#?]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);
/** Where Start over keeps a diagram it can't read: beside it, `<name>.backup-YYYYMMDD-HHMMSS.svg` (a plain picture). */
export const backupPath = (p: string, at = new Date()) =>
  `${p.replace(/(\.diagram)?\.svg$/i, "")}.backup-${at.toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-")}.svg`;
