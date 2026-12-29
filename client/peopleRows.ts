// The People menu's rows: the kit's, with a path cut in its middle so that the file's name, at its end, shows.
import { peopleRows as rows, type PeopleMenuRow } from "@paperboatlab/ui";
import type { Presence } from "../shared/types.ts";

/** The characters of the People menu's second column, in its mono face, as wide as app.css lets it be. */
const PLACE = 52;

/** `place` in at most PLACE characters, cut in its middle: the file's name, at its end, is what tells one from another. */
function cut(place: string): string {
  if (place.length <= PLACE) return place;
  const end = Math.min(place.length - place.lastIndexOf("/"), PLACE - 2); // "/name", or as much of its end as fits
  return `${place.slice(0, PLACE - 1 - end)}…${place.slice(-end)}`;
}

export const peopleRows = (people: Presence[]): PeopleMenuRow[] =>
  rows(people.map((p) => ({ ...p, path: p.note }))).map((row) => ({ ...row, place: cut(row.place) }));
