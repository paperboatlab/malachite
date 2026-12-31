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
/** Whether the window reads `p` as text; any other file it only shows. */
export const readAsText = (p: string) => extOf(p) === "md" || extOf(p) === "svg" || TEXT.has(extOf(p));
/** A path's type and whether it is media: the kit's, from the same lists as its icons. */
export { extOf, mediaOf } from "@paperboatlab/ui/files";
/** Whether a path is a 3D file (STL, OBJ, PLY, GLB, glTF). */
/** The text of the file at `path` as another file takes it: a note without the old one's id and seal. */
export const asCopy = (path: string, text: string) => (extOf(path) === "md" ? asAnother(text) : text);
/** `asCopy` of a file's bytes: what it doesn't take out stays byte for byte, in a note that isn't UTF-8 too. */
export async function copyOf(path: string, file: Blob): Promise<Blob> {
  if (extOf(path) !== "md") return file;
  const bytes = new Uint8Array(await file.arrayBuffer()),
    bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  // a character for each byte, and back (TextDecoder's "latin1" is windows-1252, which isn't that)
  let text = "";
  for (let i = bom; i < bytes.length; i++) text += String.fromCharCode(bytes[i]);
  const other = asAnother(text);
  if (other === text) return file;
  return new Blob([bytes.slice(0, bom), Uint8Array.from(other, (c) => c.charCodeAt(0))]);
}
export const isMesh = (p: string) => MESH_EXTS.has(extOf(p));
