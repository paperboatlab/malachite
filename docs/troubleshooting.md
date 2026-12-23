# Troubleshooting

Find the symptom. Each message Malachite shows is in [[reference/messages|Messages]].

## Malachite isn't answering

**Cause:** Malachite stopped, is starting again, or the network to the sharing computer is gone. **Fix:** wait, or press **Try now**. The window goes on by itself and saves what you typed. Copy unsaved text with **Copy** if you must close. Start it again with `paperboat app open malachite`.

## The note takes no typing

**Cause:** the note is sealed, or the hub is an example. **Fix:** write a new note, or copy the example.

## A link says *not written yet*

**Cause:** no file has that name or path, or a file was renamed outside Malachite. **Fix:** check the path, create the file, or use **Rewrite links to this note**. See [[concepts/links-and-contents|Links and contents]].

## A file is not in Files or search

**Cause:** Files shows your own files only, or `ignore` leaves it out. **Fix:** choose **All files**, or change **Leave out** in {menu}`Settings > Hub`.

## A cell says *Read-only file system*

**Cause:** it wrote in `.paperboat/`, or in an example. **Fix:** write beside the note or in `out/`.

## The first run takes minutes

**Cause:** the runtime image, or a hub's Manifest packages, are being installed. **Fix:** wait; the message says what is happening.

## A package is not found, or an old version runs

**Cause:** it isn't installed, or the session imported the old one. **Fix:** add it; a new package needs no restart. After an update, restart the session. See [[guides/run/add-packages|Add packages]].

## A conflict copy appears

**Cause:** two computers changed the same file in a synced folder. **Fix:** keep what you want in one and trash the other.

## Two people's text is doubled after a conflict

**Cause:** a known limit when a plain-text conflict falls next to a blank line. **Fix:** delete the extra line, or restore a version.

## The exported site has no search

**Cause:** it was opened as a file. **Fix:** serve the folder with a web server.

## A setting can't be saved

**Cause:** the disk with Paperboat's home is full, or a settings file is damaged. **Fix:** free space, or repair the file the message names. The hub still opens. A half-written settings file is set aside, not overwritten.

## Something else

Choose {menu}`Help > Report an issue…`.

## See also

- [[reference/messages|Messages]]
- [Troubleshooting in the Paperboat guide](pb:paperboat/troubleshooting)
