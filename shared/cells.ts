// A note's cells, as the server and the page both find them: a fenced block in a runtime's language, known by the
// hash of its language and code. The server hashes with node:crypto, the page with the kit (client/cellHash.ts).
import { split } from "./frontmatter.ts";
import { LANGS, type Lang } from "./langs.ts";
import type { Cell, Run } from "./types.ts";

/** The MIME type of a figure an app draws itself (paperboat's docs/runtime.md, "Figures": JulixPlot's). */
export const FIGURE = "application/vnd.paperboat.figure+json";

/** The fenced block that opens at `lines[i]`, if one does: its info word (the language) and the line that closes it,
 *  `lines.length` when none does. CommonMark's rule: a fence of the same character closes, at least as long as the one
 *  that opened and with nothing after it. A line with a backtick after its backticks is inline code. One that opens
 *  indented isn't found: a caller that reads those gives the lines without their indent. */
export function fenceAt(lines: readonly string[], i: number): { info: string; close: number } | null {
  const open = /^(`{3,}(?!.*`)|~{3,})\s*([\w+-]*)/.exec(lines[i]);
  if (!open) return null;
  const end = new RegExp(`^ {0,3}${open[1][0]}{${open[1].length},}\\s*$`);
  let close = i + 1;
  while (close < lines.length && !end.test(lines[close])) close++;
  return { info: open[2], close };
}

/** Where in a note's whole text its cells open: the offset of each one's opening line. */
export function cellStarts(text: string): Set<number> {
  const front = text.length - split(text).body.length,
    lines = text.slice(front).split("\n"),
    found = new Set<number>();
  let at = front;
  const starts = lines.map((l) => (at += l.length + 1) - l.length - 1);
  for (let i = 0; i < lines.length; i++) {
    const fence = fenceAt(lines, i);
    if (!fence) continue;
    if (LANGS[fence.info.toLowerCase()]) found.add(starts[i]);
    i = fence.close;
  }
  return found;
}

/** What a cell's hash is taken over. A run card's has its file's path too: two files of the same text keep their
 *  own outputs. A cell in a note is the same one whatever the note's line endings: an editor counts each as "\n". */
export const cellHashInput = (lang: Lang, code: string, file?: string) =>
  file ? `${lang}\n${file}\n${code}` : `${lang}\n${code.replace(/\r(?=\n|$)/g, "")}`;

/** The cell around `pos` in a note's whole text: its language, code and line in the body, else null (outside any
 *  fenced block, or in one of no runtime's language). */
export function cellAt(text: string, pos: number): { lang: Lang; code: string; line: number } | null {
  const front = text.length - split(text).body.length,
    lines = text.slice(front).split("\n");
  let at = front;
  for (let i = 0; i < lines.length; i++) {
    const fence = fenceAt(lines, i);
    if (!fence) {
      at += lines[i].length + 1;
      continue;
    }
    const j = fence.close;
    let end = at;
    for (let k = i; k < j; k++) end += lines[k].length + 1;
    const lang = LANGS[fence.info.toLowerCase()];
    if (pos >= at && pos <= end + (lines[j]?.length ?? 0))
      return lang ? { lang, code: lines.slice(i + 1, j).join("\n"), line: i } : null;
    at = end + (j < lines.length ? lines[j].length + 1 : 0);
    i = j;
  }
  return null;
}

/** The results files a run card shows as plots, and those it only names: a plot each is a request each. */
export const runResults = (files: readonly string[] = []) => ({ drawn: files.slice(0, 4), named: files.slice(4) });

/** A run card's state: a run of its file as it is (fresh), of an older text of it (stale), none, or failed; `good`, under
 *  a failed or a running one, the last run that worked (the server keeps it). */
export function cardState(
  cell: Cell,
  runs: Record<string, Run>,
  saved: Record<string, Run>,
): { run?: Run; good?: Run; state: "fresh" | "stale" | "never" | "error" | "busy" } {
  const live = runs[cell.hash],
    run = (live?.state === "skipped" && saved[cell.hash]) || live || saved[cell.hash]; // a Run all that skipped it: what it had
  const mine = [...Object.values(runs), ...Object.values(saved)]
    .filter((r) => r !== run && r.file === cell.file)
    .sort((a, b) => (b.ran ?? "").localeCompare(a.ran ?? ""));
  const good = mine.find((r) => r.state === "done");
  if (run?.state === "running" || run?.state === "queued") return { run, good, state: "busy" };
  if (run && run.state !== "skipped")
    return run.state === "failed" ? { run, good, state: "error" } : { run, state: "fresh" };
  const old = mine.find((r) => r.state === "done" || r.state === "failed");
  return old ? { run: old, state: "stale" } : run ? { run, state: "never" } : { state: "never" };
}
