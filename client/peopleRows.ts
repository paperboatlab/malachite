import type { PeopleMenuRow } from "@paperboatlab/ui";
import type { Presence } from "../shared/types.ts";

/** The characters of the People menu's second column, in its mono face, as wide as app.css lets it be. */
const PLACE = 52;

/** `path` in at most `room` characters, cut in its middle: the file's name, at its end, is what tells one from another. */
function cutPath(path: string, room: number): string {
  if (path.length <= room) return path;
  const end = Math.min(path.length - path.lastIndexOf("/"), room - 2); // "/name", or as much of its end as fits
  return `${path.slice(0, room - 1 - end)}…${path.slice(-end)}`;
}

export function peopleRows(people: Presence[]): PeopleMenuRow[] {
  const others = people.map((person) => person.name);
  return people.map(({ actor, name, color, state, note, since }, index) => {
    const personId = actor === undefined ? JSON.stringify(["name", name]) : JSON.stringify(["actor", actor]);
    const where = note ?? "In the hub";
    const gone =
      state === "lost"
        ? "Disconnected" +
          (since ? " since " + new Date(since).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "") +
          " · "
        : "";
    const place = gone + cutPath(where, PLACE - gone.length);
    return {
      key: JSON.stringify([personId, note ?? null, state, since ?? null, index]),
      personId,
      disc: { id: personId, name, color, state, others, label: name + " · " + gone + where },
      place,
      path: note,
    };
  });
}
