// A CSV is read as RFC 4180 says, for its table, its plot and the still picture of an exported page: a quoted heading
// with a comma in it, as Articula writes an element of a matrix, is one column.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import type { ReaderHub } from "../shared/reader/embeds.ts";

// the reading takes the kit's, TypeScript that node doesn't strip under node_modules: bundled
const out = path.join(import.meta.dirname, "../node_modules/.cache/csv-read-test.mjs");
await build({
  stdin: {
    contents: ["csv", "embeds", "plotSvg"].map((m) => `export * from "./shared/reader/${m}.ts";`).join(""),
    resolveDir: path.join(import.meta.dirname, ".."),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: out,
  loader: { ".css": "empty", ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
  logLevel: "silent",
});
const { csvRows, plotOf, csvPlotHtml, embedHtml } = (await import(
  pathToFileURL(out).href
)) as typeof import("../shared/reader/csv.ts") &
  typeof import("../shared/reader/embeds.ts") &
  typeof import("../shared/reader/plotSvg.ts");

const hubOf = (files: Record<string, string>): ReaderHub => ({
  resolve: () => null,
  file: (p) => (p in files ? { size: files[p].length, text: files[p] } : undefined),
});

test("a CSV's first rows and how many", () => {
  assert.deepEqual(csvRows('t,"a b"\r\n0,1\n1,2\n\n2,3\n', 2), {
    head: ["t", "a b"],
    rows: [
      ["0", "1"],
      ["1", "2"],
    ],
    count: 3,
  });
  assert.deepEqual(csvRows(""), { head: [], rows: [], count: 0 });
});

test("a file Articula writes: each heading is one column, and its values stand under its name", () => {
  // `articula simulate --csv` of a 2 by 2 matrix that turns a vector (`R = [cos(phi), -sin(phi); …]`, `x = R*{1, 0}`)
  const ARTICULA = fs.readFileSync(new URL("./data/articula-matrix.csv", import.meta.url), "utf8");
  const { head, rows, count } = csvRows(ARTICULA);
  assert.ok(ARTICULA.includes('"R[1,1]"'), "the headings with a comma are quoted");
  assert.equal(head.length, 9);
  for (const name of ["R[1,1]", "R[1,2]", "R[2,1]", "R[2,2]"]) assert.ok(head.includes(name), `${name} in ${head}`);
  assert.ok(rows.every((r) => r.length === head.length));
  const plot = plotOf(ARTICULA)!;
  assert.equal(plot.xlabel, "t (s)");
  assert.equal(plot.x.length, count);
  assert.deepEqual(
    plot.series.map((s) => s.label),
    head.slice(1),
  );
  const at = (name: string) => plot.series.find((s) => s.label.startsWith(name))!.y;
  for (const [i, phi] of at("phi").entries()) {
    assert.ok(Math.abs(at("R[1,1]")[i] - Math.cos(phi)) < 1e-4, `R[1,1] is cos(phi) at row ${i}`);
    assert.ok(Math.abs(at("R[2,1]")[i] - Math.sin(phi)) < 1e-4, `R[2,1] is sin(phi) at row ${i}`);
    assert.ok(Math.abs(at("x[2]")[i] - Math.sin(phi)) < 1e-4, `x[2] is sin(phi) at row ${i}`);
  }
});

test("a CSV's byte order mark, CRLF, doubled quotes, commas and line breaks in quotes, and empty lines at its end", () => {
  const text = '\ufeff"t (s)","a, b","say ""hi""","two\r\nlines"\r\n0,1,2,3\r\n1,4,5,6\r\n2,7,8,9\r\n\r\n';
  assert.deepEqual(csvRows(text), {
    head: ["t (s)", "a, b", 'say "hi"', "two\nlines"],
    rows: [
      ["0", "1", "2", "3"],
      ["1", "4", "5", "6"],
      ["2", "7", "8", "9"],
    ],
    count: 3,
  });
  assert.deepEqual(plotOf(text), {
    x: [0, 1, 2],
    xlabel: "t (s)",
    series: [
      { label: "a, b", y: [1, 4, 7] },
      { label: 'say "hi"', y: [2, 5, 8] },
      { label: "two\nlines", y: [3, 6, 9] },
    ],
  });
});

test("a cell with no value is no point, not zero; a column of words is no line; the picture still draws", () => {
  const text = "t,x,word,none\n0,1,a,\n1,,b,\n2,NaN,c,\n3,-Inf,d,\n4,5,e,\n";
  assert.deepEqual(plotOf(text), {
    x: [0, 1, 2, 3, 4],
    xlabel: "t",
    series: [{ label: "x", y: [1, Number.NaN, Number.NaN, -Infinity, 5] }],
  });
  const html = csvPlotHtml(text);
  assert.match(html, /<svg/);
  assert.doesNotMatch(html, /NaN|Infinity/);
});

test("a row shorter than the heading has empty cells at its end, in the plot and in the table", () => {
  const text = "t,a,b\n0,1,2\n1,3\n2\n3,4,5\n";
  assert.deepEqual(plotOf(text)!.series, [
    { label: "a", y: [1, 3, Number.NaN, 4] },
    { label: "b", y: [2, Number.NaN, Number.NaN, 5] },
  ]);
  assert.deepEqual(csvRows(text).rows.slice(1, 3), [
    ["1", "3", ""],
    ["2", "", ""],
  ]);
});

test("a quote out of place: no plot, and the card of an exported page says which line", () => {
  const text = 't,size\n0,6"\n1,8"\n';
  assert.equal(plotOf(text), null);
  assert.throws(() => csvRows(text), { name: "PbrError", message: "a quote inside an unquoted cell, line 2" });
  assert.match(
    embedHtml(hubOf({ "parts.csv": text }), "parts.csv", "", "", (md) => md),
    /Can't show <b>parts\.csv<\/b>: a quote inside an unquoted cell, line 2\./,
  );
});

test("an exported page names a quoted heading as written, over its plot and in its table", () => {
  const files = { "run.csv": 't,"R[1,1]","R[1,2]"\n0,1,0\n1,0,1\n2,-1,0\n', "rows.csv": 'name,"R[1,1]"\nada,1\n' };
  const plot = embedHtml(hubOf(files), "run.csv", "", "", (md) => md);
  assert.match(plot, /3 rows · 3 columns/);
  assert.match(plot, /R\[1,1\].*R\[1,2\]/s);
  assert.match(
    embedHtml(hubOf(files), "rows.csv", "", "", (md) => md),
    /<th>name<\/th><th>R\[1,1\]<\/th>/,
  );
});

test("an exported page holds a live plot's box by the lines the reader finds: one column with a comma is one line", () => {
  const hub: ReaderHub = { ...hubOf({ "run.csv": 't,"R[1,1]"\n0,1\n1,0\n2,-1\n' }), live: () => undefined };
  assert.match(
    embedHtml(hub, "run.csv", "", "", (md) => md),
    /class="plot-size fplot" hidden/,
  );
});
