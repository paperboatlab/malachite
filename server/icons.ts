// The kit's icons for the server, which can't import the kit's TypeScript: dist/icons.json, as the build writes the
// kit's registry there (scripts/build.ts), a name to its view box, its shapes and whether it is drawn in lines.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

type Icons = Record<string, [box: string, body: string, line?: boolean]>;
const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist", "icons.json");
let icons: Icons | undefined;

/** The icons by name; none before the first build. */
export function kitIcons(): Icons {
  try {
    icons ??= JSON.parse(fs.readFileSync(FILE, "utf8")) as Icons;
  } catch {
    return {}; // looked for again the next time
  }
  return icons;
}

/** An icon as the kit's `Icon` draws it. */
export function iconSvg(name: string): string {
  const [box, body, line] = kitIcons()[name] ?? ["0 0 16 16", ""];
  return `<svg class="pb-icon${line ? " line" : ""}" viewBox="${box}" aria-hidden="true">${body}</svg>`;
}
