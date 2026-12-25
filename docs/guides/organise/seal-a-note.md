# Seal a note

Seal a note when its text must stay as it is: a finished measurement, a calibration, a report you signed off. Malachite then takes no more changes to it, and stores a fingerprint of the text with the date and your name.

## Seal it

1. Open the note and read it once more. What you typed last is sealed too.
2. Press **Seal…** at the right of the note's path.
3. Press **Seal**.

![A note whose head says sealed, with the status sealed and the time of the seal among its properties.](../../shots/malachite-seal-a-note-sealed-light.webp)

*A sealed note says so in its head, and shows when it was sealed.*

The note now says *sealed* where it said *saved*, its **status** is *sealed*, and the time stands among its properties. In the file they are four lines:

```yaml
status: sealed
sealed: "2026-12-23T21:53:49Z"
sealed_by: Mei
hash: "sha256:9ae010003aba0a1f46a36462c6b5c4a539abc9e269b22da20446e5138d956ad3"
```

The [[guides/see-results/explore-links#see-what-happened|log]] of the hub records the seal as well.

## What a seal stops

In Malachite you can still read a sealed note, copy from it and link to it. You can't type in it, change its properties, run its cells, or [[guides/organise/restore-a-version|restore]] an older version of it. The results stay as they were. The file can be renamed and moved, because its name isn't part of the text.

A link in a sealed note stays as it was written. When you rename the note it points to, a message says so: *1 link left in 1 sealed note*.

To correct something, write a new note and link the sealed one, for example with the line `Replaces [[pump-check]]: the gains were for the old sensor.`

## What a seal doesn't stop

A seal protects a note from changes by accident. It is no lock against somebody who wants to change it, because another program can still write the file. Malachite then says so below the head of the note:

> *This note changed after it was sealed. See what changed in Versions.*

To bring the sealed text back:

1. Press **Versions** in that line. The versions show at the side. The change is the newest of them, two minutes after it was made at the latest.
2. Press **Restore** on the version that was sealed. A dialog shows what is different, and says *This is the text that was sealed.*
3. Press **Restore this version**.

With any other version the button is grey, because a sealed note takes back only its own text. From Paperboat 0.17.0 on, `paperboat hub restore` in a terminal keeps to this too. An older Paperboat brings back whichever version you name, and with one from before the seal the note is open again.

## Check the text yourself

Malachite compares the text with the fingerprint. That is the SHA-256 sum of everything below the properties, so you can do the same without Malachite. In a terminal, in the folder of the note:

```sh
sed '1,/^---$/d' pump-check.md | sha256sum
```

```text
9ae010003aba0a1f46a36462c6b5c4a539abc9e269b22da20446e5138d956ad3  -
```

The two are the same, so nobody has touched the text. On a Mac, write `shasum -a 256` for `sha256sum`.

The fingerprint says nothing about the properties, which aren't part of the text. And somebody who changes the text can write a new fingerprint as well. For a proof, keep the number in another place too, for example in an email to a colleague.

## See also

- **Topics:** [[guides/organise/restore-a-version|Restore a version]], [[guides/share/export-a-note|Export a note]]
- **Concepts:** [[concepts/history-and-sealing|History and sealing]]
- **Reference:** [[reference/formats|File formats]]
