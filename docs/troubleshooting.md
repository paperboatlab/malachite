# Troubleshooting

What goes wrong most often in Malachite, and what to do. When Malachite shows a message, press **Learn more** on it, or look for its words in [[reference/messages|Messages]]. The pages on single tasks end with a table of their own for what concerns only them.

## Windows and hubs

| Problem | Cause and fix |
| --- | --- |
| *Malachite isn't answering* | The program behind the window is being restarted, or the computer was asleep. Wait: the window goes on by itself and saves what you typed. **Try now** asks at once. |
| *Malachite stopped* | Nothing has answered for a minute. Open the hub again from the Launcher, or with `paperboat app open malachite`. If the old window doesn't go on, press **Copy** at each file that it lists, and close it. |
| *… isn't a hub* | The folder has no settings of a hub. Press **Make it a hub**, and your files stay as they are. If your notes are a hub already, open the hub's own folder, and not the one around it. |
| A hub from an early Malachite opens as a plain folder | Its settings are in a folder `.malachite`. Press **Cancel**, rename that folder to `.paperboat`, and open the hub again. |
| *Can't find the folder* of a hub | It was moved, or its disk isn't there. `paperboat hub move` tells Paperboat the new place: [[guides/organise/manage-hubs#move-a-hub\|Move a hub]]. |
| *… isn't saved* or *… may not be saved* when you close or switch the hub | Another window holds the note, and couldn't save it or didn't answer. Save it there, or copy its text, then close or switch the hub again. |
| *Your changes to … aren't saved*, when another window opened or closed a hub | All windows show one hub. **Go back to** yours opens it again and saves the text; **Discard changes** gives the text up. |
| *Your settings file was damaged* | One file holds the settings of all Paperboat apps, and it was cut short or has a mistake. The apps go on with their usual settings. The damaged file is kept under the name in the message, so you can repair it and put it back, or choose your settings again. |
| *Couldn't save the setting* | The disk is full, or you may not write in Paperboat's folder. The message names the file. |
| {kbd}`Ctrl N` or {kbd}`Ctrl W` does something else | Malachite is open in a browser, which keeps these keys for itself. A Paperboat window has them all. |

## Notes and files

| Problem | Cause and fix |
| --- | --- |
| The note takes no typing | It is [[guides/organise/seal-a-note\|sealed]], or the hub is an example. Write a note beside the sealed one, or [[guides/organise/open-an-example#make-a-copy-to-change\|copy the example]]. |
| *Couldn't save drain-test.md* | The disk is full, or the file is read-only. Your text stays in the window. When there is room again, press {kbd}`Ctrl S`. |
| A link says *not written yet* | No file has this name or path. Check the spelling. If you renamed the file in another program, choose **Rewrite links to this note** in the menu of the file. |
| A file isn't in **Files** or in the search | It is a setting, or a program made it. Choose **All files** in the **⋮** menu of **Files**. Names under **Leave out** in the [[reference/hub-settings#leave-out\|hub's settings]] never show. |
| A note opens empty, and *… couldn't be read: permission is denied* | You may not read this file. Its owner can give you the permission, or you can change it in your file manager. |
| *… doesn't show what other programs change* | This computer watches too many files already. Close some programs and open the hub again. |
| *A conflict copy in …* | Two computers changed the same file before the synced folder caught up. Keep what you want in one of the two and move the other to the trash: [[guides/share/sync-with-a-cloud-folder#when-a-note-was-changed-on-both\|When a note was changed on both]]. |
| Something you wrote is gone | Go to **Versions** at the foot of the panel **Links**, and [[guides/organise/restore-a-version\|restore the version]] that still has it. |
| A file is gone | Look into the [[guides/organise/manage-files#get-back-a-deleted-file\|trash]]. |
| *Moved to the trash* or *This file is no longer there* above a note or a file | It was deleted while you had it open. **Restore** brings back one in the trash, with what you typed. **Save as…** makes a new file of what the window has. |
| *… is not UTF-8 text*, and letters of a note show as � | Another program saved the note in another encoding. Opening it changes nothing in the file, but a change saves the text as it shows, and those letters are lost. To keep them, save the file as UTF-8 in that program and open it again. **Save as…**, before any change, copies the file as it is. |

## Cells and packages

| Problem | Cause and fix |
| --- | --- |
| The first run takes minutes | Julia or Python is being downloaded, or the packages in the hub's `Manifest.toml` are. This happens once, and a message says what is going on. |
| No cell runs, or `/` offers no `/python` or `/julia` | Paperboat finds no Podman, no Docker, and no Julia or Python of your own. Its [requirements](pb:paperboat/reference/requirements) say what to install. |
| *Read-only file system* | The code wrote outside the hub, into `.paperboat/`, or into an example. Write beside the note, or into a folder `out`. |
| *No module named …* or *Package … not found* | The package isn't installed. [[guides/run/add-packages\|Add it]]; the session needs no restart for that. |
| A package is still the old one after an update | The session loaded it before. Choose {menu}`Note > Restart the Python session`, or the same for Julia. |
| A variable has an old value | A cell that you changed hasn't run again. Restart the session and press {kbd}`Ctrl Shift Enter` to run the whole note. |
| A cell gets nothing from the internet | Cells have no network. Download the file yourself and put it into the hub. |
| A cell doesn't end | Press **Stop**. If it doesn't react within three seconds, Malachite restarts the session, and its variables are gone. |

## Sharing and websites

| Problem | Cause and fix |
| --- | --- |
| Guests don't reach a shared hub | [[guides/share/share-a-hub#troubleshooting\|Share a hub]] goes through the causes: the address, the port, a firewall, the code. |
| *No connection · You can keep typing* | The network to the computer that shares the hub is gone. Go on, but keep the tab open: your words are sent when the connection is back. |
| *doesn't run from this computer* in the place of **Run**, or *the host hasn't let you run code in this hub* | You may edit, and not run code. The person who shares the hub can run the cell, or allow it: under **People** for somebody who came with a link, or by sharing the hub again with `--share-cells` after `malachite --share`. Through `paperboat share`, Python cells never run for guests. |
| An exported guide has no search | You opened its pages as files. Put the folder on a web server, or [[guides/share/export-a-site#show-it-on-your-computer\|start a small one]]. |
| **Export…** under the slides is grey | Something on a slide doesn't fit or is missing. Point at the button for the list, and see [[guides/share/show-slides#check-that-everything-fits\|Check that everything fits]]. |
| *Couldn't export the slides*, with *… is an example: copy it to change it* | The file goes into the hub, and an example takes no new one. [[guides/organise/open-an-example#make-a-copy-to-change\|Copy the example]] and export from the copy. |
| A note isn't in the exported guide | It is on the list **Hidden** in the [[reference/reader-settings#hidden\|reader's settings]], or no contents list names it and **Other pages** is **Hidden**. |

## If nothing helps

1. Restart the part that hangs. For cells, choose **Restart the Python session** or **Restart the Julia session** in the **Note** menu. For the window, press **Restart** on Malachite's row under **Active sessions** in the Launcher. Your notes are files, and stay as they are.
2. Look at what Malachite wrote while it ran. In a terminal, `paperboat session list` names what is running, for example `malachite-32044`, and `paperboat session logs malachite-32044` shows its log until you press {kbd}`Ctrl C`.
3. Tell us with {menu}`Help > Report an issue…`. Put into the report what **Copy version info** in {menu}`Help > About Malachite` gives you, and what you did just before.

## See also

- **Topics:** [[guides/run/run-cells|Run cells]], [[guides/organise/restore-a-version|Restore a version]], [[guides/organise/manage-files|Manage files]]
- **Reference:** [[reference/messages|Messages]], [System requirements](pb:paperboat/reference/requirements), [Troubleshooting for all of Paperboat](pb:paperboat/troubleshooting)
