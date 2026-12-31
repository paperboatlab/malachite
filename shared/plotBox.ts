// The box a plot stands in, in the app and in an exported page. An exported page whose plots come to life holds the
// same box, empty, under each still picture (client/exported.css), so the place has the live plot's height from the start.

/** A CSV's plot of `lines` columns: more than one has their keys over it, and stands higher. */
export const csvBox = (lines: number) => (lines > 1 ? "fplot headed" : "fplot");

/** A results file's plot: the kit's box. */
export const RESULTS_BOX = "pb-results-figure";
