// A CSV as its table and its plot take it: in a note, in the file's own tab and in a page made without a browser, read
// by the kit's reader (RFC 4180). Pure, no DOM. Only for what is bundled: a module the server runs as it is can't take
// the kit's TypeScript.

import { csvFileRows, PbrError, readDouble } from "@paperboatlab/ui/pbr";

/** A CSV's header and first rows, and how many rows it has. A row shorter than the header has empty cells at its end.
 * A quote out of place is a `PbrError` that names its line. */
export function csvRows(text: string, max = 8): { head: string[]; rows: string[][]; count: number } {
  const all = Array.from(csvFileRows(text), (r) => r.cells);
  const head = all[0] ?? [];
  const rows = all.slice(1, max + 1).map((r) => (r.length < head.length ? head.map((_, i) => r[i] ?? "") : r));
  return { head, rows, count: Math.max(0, all.length - 1) };
}

/** A column as numbers, a cell with no value NaN; null when a cell holds anything but a number. */
function numbers(rows: readonly string[][], column: number): number[] | null {
  const out: number[] = [];
  for (const row of rows) {
    const cell = row[column] ?? "";
    const value = cell === "" ? Number.NaN : readDouble(cell);
    if (value === undefined) return null;
    out.push(value);
  }
  return out;
}

/** A CSV's numeric columns against its first, or null when it has none to plot or can't be read. Their names are as the
 * file writes them. A cell with no value, or a NaN or an infinity, is no point: the exported picture leaves a gap there,
 * the app's plot runs on to the next point. */
export function plotOf(text: string): { x: number[]; xlabel: string; series: { label: string; y: number[] }[] } | null {
  let table: string[][];
  try {
    table = Array.from(csvFileRows(text), (r) => r.cells);
  } catch (e) {
    if (e instanceof PbrError) return null;
    throw e;
  }
  const [head, ...rows] = table;
  if (rows.length < 2) return null;
  const x = numbers(rows, 0);
  if (!x?.every(Number.isFinite)) return null;
  const series = head.slice(1).flatMap((label, i) => {
    const y = numbers(rows, i + 1);
    return y?.some(Number.isFinite) ? [{ label, y }] : [];
  });
  return series.length ? { x, xlabel: head[0], series } : null;
}
