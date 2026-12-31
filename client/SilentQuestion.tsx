// "Save changes?" before the hub goes, when a window of it didn't answer (malachite#541): the question as the kit's
// Unsaved asks it, and that one didn't answer. With no file to name there is nothing to save, only whether to leave.
// Closing and switching both leave the hub, and are asked in the same words.
import { Dialog, Key } from "@paperboatlab/ui";

export function SilentQuestion({
  name,
  onSave,
  onDiscard,
  onClose,
}: {
  /** The files named, as Unsaved's `name`; none: no window that answered holds one. */
  name?: string;
  onSave: () => void;
  onDiscard: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      type="question"
      title={name ? `Save changes to ${name}?` : "Leave the hub?"}
      wait
      onClose={onClose}
      actions={
        <>
          <Key shortcut="Esc" onClick={onClose}>
            Cancel
          </Key>
          <Key kind={name ? undefined : "primary"} onClick={onDiscard}>
            {name ? "Don't save" : "Leave"}
          </Key>
          {name && (
            <Key kind="primary" onClick={onSave}>
              Save
            </Key>
          )}
        </>
      }
    >
      {name && <p>Leaving the hub closes {name}. Your changes are lost if you don't save them.</p>}
      <p>Another window of this hub didn't answer: what isn't saved there can't be saved from here.</p>
    </Dialog>
  );
}
