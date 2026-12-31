// A file typed in here and changed elsewhere in the same lines (malachite#523): which lines stay. As Julix asks of a
// script changed on disk; nothing is written until it is answered. The same of a drawing drawn on (keptDrawings.ts).
import { baseName, ChangedOnDisk } from "@paperboatlab/ui/workspace";
import { HELP } from "./help.ts";
import type { Pick } from "./useDraft.ts";

/** What is said of a file that waits for this answer. */
export const clashTitle = (path: string) => `${baseName(path)} changed on disk`;

export function ClashDialog({
  path,
  refused,
  answer,
  later,
  drawing,
}: {
  path: string;
  /** A drawing: one of the two stays whole. */
  drawing?: boolean;
  /** Why Keep mine, pressed before, wrote nothing. */
  refused?: string;
  answer: (pick: Pick) => void;
  later: () => void;
}) {
  return (
    <ChangedOnDisk
      help={HELP["changed-on-disk"]}
      name={baseName(path)}
      refused={refused}
      drawn={drawing}
      onLoad={() => answer("theirs")}
      onKeep={() => answer("mine")}
      onNotNow={later}
    >
      {drawing
        ? "It was changed outside this window after you drew on it. Load from disk takes the drawing there; Keep mine saves yours over it, and the file as it is now stays in its versions. Not now saves neither: Malachite asks again when you save."
        : "It was changed outside this window, in lines you have typed in. Load from disk takes the other lines there; Keep mine saves yours over them, and the file as it is now stays in its versions. Changes in other lines are both kept. Not now saves neither: Malachite asks again when you save or type on."}
    </ChangedOnDisk>
  );
}
