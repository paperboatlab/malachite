// A cell's runtime, and a fence's language as that runtime: its name, and the short names kept until the manifest
// has them (#119).
export type Lang = "julia" | "python";
export const LANGS: Record<string, Lang> = { julia: "julia", jl: "julia", python: "python", py: "python" };
/** Each runtime's name in words and its short one (`jl`, a cell file's extension), in the order they are offered. */
export const RUNTIMES: Record<Lang, { name: string; short: string }> = {
  julia: { name: "Julia", short: "jl" },
  python: { name: "Python", short: "py" },
};
/** Those of `names` (the runtimes a computer has) that run a note's cells, in that order. */
export const cellRuntimes = (names: readonly string[]) =>
  (Object.keys(RUNTIMES) as Lang[]).filter((lang) => names.includes(lang));
