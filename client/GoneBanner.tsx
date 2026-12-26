// The kit's line above a file's text that is in the trash or deleted, with what can be done: Julix's and Articula's.
import { Banner, download, Key } from "@paperboatlab/ui";
import { baseName } from "@paperboatlab/ui/workspace";
import type { Trashed } from "./api.ts";
import type { Gone } from "./useGone.ts";

export function GoneBanner({
  path,
  gone,
  words,
  text,
  onRestore,
  onSaveAs,
}: {
  path: string;
  gone: Gone;
  words: string;
  /** What shows, with all that was typed in it. */
  text: () => string;
  onRestore: (entry: Trashed) => void;
  onSaveAs: () => void;
}) {
  const { trash, why } = gone;
  return (
    <Banner
      className="file-strip"
      keys={
        <>
          {trash && (
            <Key size="sm" onClick={() => onRestore(trash)}>
              Restore
            </Key>
          )}
          <Key size="sm" onClick={onSaveAs}>
            Save as…
          </Key>
          <Key size="sm" onClick={() => download(baseName(path), new Blob([text()]))}>
            Download copy
          </Key>
        </>
      }
    >
      {why ?? words}
    </Banner>
  );
}
