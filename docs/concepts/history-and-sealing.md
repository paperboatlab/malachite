# History and sealing

## What it is

Malachite keeps versions of the hub's files as you work, so a note or the whole hub can go back. A sealed note is frozen for good.

## Why it works this way

Versions are made with Git, kept outside the hub so the folder stays plain. They travel as one file per computer, so two computers never write the same file. A seal stores a hash of the body, so a change made outside Malachite can be seen.

## What it means in practice

- A version is made when the files have been still for two minutes, when you switch notes or save, around a restore, and when Malachite closes the hub. Changes made while Malachite was closed become one version when it opens.
- Versions are all kept. The hub's **Keep versions** setting limits how long the trash keeps files.
- Left out: dot files (except the hub, reader, icon and view settings), `*.tmp` files and what `ignore` names, such as `out/`.
- A version made on another computer shows in the same list once its history file is in the hub. A Git repository inside the hub does not change how versions are recorded.
- With no Git on the computer there are no versions. An example keeps none.
- A sealed note can't be written, its cells and run cards can't run or be cleared, renamed links in it are not rewritten, and its properties don't change.

## See also

- [[guides/organise/restore-a-version|Restore a version]]
- [[guides/organise/seal-a-note|Seal a note]]
