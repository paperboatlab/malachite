# Seal a note

Seal a note when its text must stay as it is: a finished measurement, a calibration, a report you signed off. Malachite then takes no more changes to it, and stores a fingerprint of the text with the date and your name.

## Seal it

1. Open the note and read it once more. What you typed last is sealed too.
2. Press **Seal…** at the right of the note's path.
3. Press **Seal**.

> [!note] Picture: malachite-seal-a-note-sealed
> **Shows:** a sealed note, with the word *sealed* in its head and the time among its properties.
> **State:** a copy of the example Tank Lab; *Pump check* sealed with **Seal…**, with the author *Mei*.
> **Crop:** the note from its path to the end of the text.
> **Alt:** A note whose head says sealed, with the status sealed and the time of the seal among its properties.
> **Caption:** A sealed note says so in its head, and shows when it was sealed.

The note now says *sealed* where it said *saved*, its **status** is *sealed*, and the time stands among its properties. In the file they are four lines:

```yaml
status: sealed
sealed: "2026-12-23T21:53:49Z"
sealed_by: Mei
hash: "sha256:9ae010003aba0a1f46a36462c6b5c4a539abc9e269b22da20446e5138d956ad3"
```

The [[guides/see-results/explore-links#see-what-happened|log]] of the hub records the seal as well.

## What a seal stops

In Malachite you can still read a sealed note, copy from it and link to it. You can't type in it, change its properties, or run its cells. Their results stay as they were. The file can be renamed and moved, because its name isn't part of the text.

A link in a sealed note stays as it was written. When you rename the note it points to, a message says so: *1 link left in 1 sealed note*.

To correct something, write a new note and link the sealed one, for example with the line `Replaces [[pump-check]]: the gains were for the old sensor.`

## What a seal doesn't stop

A seal protects a note from changes by accident. It is no lock against somebody who wants to change it:

- Another program can write the file, and Malachite doesn't point that out.
- A version from before the seal can be [[guides/organise/restore-a-version|restored]], and the note is then open again. The sealed text stays in its versions.

The fingerprint tells you whether the text is still the one that was sealed. It is the SHA-256 sum of everything below the properties. In a terminal, in the folder of the note:

```sh
sed '1,/^---$/d' pump-check.md | sha256sum
```

```text
9ae010003aba0a1f46a36462c6b5c4a539abc9e269b22da20446e5138d956ad3  -
```

The two are the same, so nobody has touched the text. On a Mac, write `shasum -a 256` for `sha256sum`. Somebody who changes the text can also write a new fingerprint, so for a proof keep the number in another place too, for example in an email to a colleague.

## See also

- **Topics:** [[guides/organise/restore-a-version|Restore a version]], [[guides/share/export-a-note|Export a note]]
- **Concepts:** [[concepts/history-and-sealing|History and sealing]]
- **Reference:** [[reference/formats|File formats]]
