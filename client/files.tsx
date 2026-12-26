// What the page knows about file types: the app that owns them, and which ones show as text (their icon is the kit's
// FileIcon, which are media its mediaOf).
import { extOf, MESH_EXTS } from "@paperboatlab/ui/files";
import { asAnother } from "../shared/frontmatter.ts";
import { ownerOf as kitOwnerOf, type AppEntry } from "@paperboatlab/ui/workspace";

/** The registry's apps and the types each opens (apps.toml `opens`, from /api/apps), for "Open in" and embeds: set
 *  by the page when they come; none known till then. */
export type RegistryApp = AppEntry & { installed: boolean };
let registry: readonly RegistryApp[] = [];
export const knowApps = (apps: readonly RegistryApp[]) => {
  registry = apps;
};
/** The other app that opens a file (its manifest says), installed or not. */
export const ownerOf = (p: string) => kitOwnerOf(p, registry, "malachite");
/** Pictures the image editor writes back in their own type (an SVG or a GIF isn't edited: it would flatten). */
export const EDITABLE: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};
export const TEXT = new Set([
  "md",
  "txt",
  "toml",
  "json",
  "jsonl",
  "csv",
  "tsv",
  "jl",
  "py",
  "mo",
  "yaml",
  "yml",
  "log",
  "html", // a web page: its source, with the offer of the browser above it (the kit's WebPageBar)
  "htm",
]);
/** A path's type and whether it is media: the kit's, from the same lists as its icons. */
export { extOf, mediaOf } from "@paperboatlab/ui/files";
/** Whether a path is a 3D file (STL, OBJ, PLY, GLB, glTF). */
/** The text of the file at `path` as another file takes it: a note without the old one's id and seal. */
export const asCopy = (path: string, text: string) => (extOf(path) === "md" ? asAnother(text) : text);
export const isMesh = (p: string) => MESH_EXTS.has(extOf(p));
