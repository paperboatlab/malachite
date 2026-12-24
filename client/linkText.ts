// A link to a file of the hub, as the embed picker writes it: [[its name]], or its path where another file has that name.
import type { Item } from "./api.ts";

export function linkText(items: Item[], path: string): string {
  const bare = (p: string) => p.replace(/\.md$/i, ""),
    name = (p: string) => bare(p.slice(p.lastIndexOf("/") + 1)),
    same = items.some((x) => x.path !== path && name(x.path).toLowerCase() === name(path).toLowerCase());
  return `[[${same ? bare(path) : name(path)}]]`;
}
