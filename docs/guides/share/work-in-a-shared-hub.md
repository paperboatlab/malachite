---
help: ["malachite.dialog.access-ended#troubleshooting"]
---

# Work in a shared hub

Write in the same notes as other people, at the same time. A shared hub is a hub on somebody's computer that you open in your browser, or your own hub that others have joined. The words of everybody appear while they are typed, so a test can be planned by one person and written down by another in one note.

## Sign in

Open the address that you were given. Type the **Code** and **Your name**, and press **Open the hub**. The others see your name beside your cursor, so use one that they know.

If the hub is shared through Paperboat, the button says **Continue**, and you come to [the hub's page](pb:paperboat/guides/hubs/join#the-hubs-page): press **Open** on the card of Malachite.

If you were sent a link instead, [Join a hub with a link](pb:paperboat/guides/hubs/join) in the Paperboat guide shows your side.

If you want to share a hub yourself, see [[guides/share/share-a-hub|Share a hub]].

## See who is there

Each person has a colour. A disc with the first letter of the name stands in the bar and in **Files**, beside the note that the person has open.

![A menu with two people, each with a coloured disc and the note they have open.](../../shots/malachite-work-in-a-shared-hub-people-light.webp)

*Choose a person to go to the note they are in.*

Press the discs in the bar for the list of people. Choose a name, and Malachite opens the note that this person is in. A full disc is somebody in the same note as you, and a ring somebody in another part of the hub. A dashed ring means that somebody has lost the connection; the list says since when.

In the note itself you see the cursor, the selection and the mouse pointer of the others, each with its name. If you point at a value, they see at which one.

## Write together

Type as you do in a hub of your own. Two people can write in the same paragraph or in the same [[guides/write/write-an-algorithm|algorithm]], and both texts stay. When somebody moves the block that you are typing in, your words go along with it. {kbd}`Ctrl Z` takes back your own words only.

The hub notes who did what. **History** and **Versions** in the panel **Links** name the person beside each entry, and [[guides/organise/restore-a-version|Restore]] brings an older text back.

Other things you do reach everybody as well: a note that you rename, a box that you tick, a file or a folder that you [[guides/organise/manage-files#add-files-from-your-computer|drag into **Files**]]. A theme, size or editor setting that you choose holds in all apps of the hub. It is kept in your browser and changes nothing for the others. The [[reference/interface#help|guide]] that {kbd}`F1` opens is the one for the Malachite that shares the hub.

In a hub that is shared through Paperboat, a click on the sign before the hub's name in the bar opens the **Hub** window, and **Open hub page** there leads back to [the hub's page](pb:paperboat/guides/hubs/join#the-hubs-page).

When somebody presses **Keep mine** where you and they had written in the same lines, your window says *Your changes to drain-test.md were replaced*. **Show them** opens the version that has yours.

## Packages that the hub needs

A hub can name the [[guides/organise/manage-hub-packages|packages]] that its notes rely on. When the computer that shares the hub hasn't got one of them, a line above your notes names it, such as *julixplot ^0.2.3* with *isn't installed. The host has to install it.*, or says that the host has an older one and has to update it. You can't install it from your browser. A cell that uses the package runs once the host has installed it.

## Run cells

You see the output of every cell that ran. Whether you may run cells is for the host to say. Without that right, *doesn't run from this computer* stands in the place of **Run**: ask the host to run the cell, or to allow it.

With `malachite --share`, the right is for all guests or for none. With `paperboat share <hub folder> --run-code`, every guest may run code. In a hub that you joined with a link, the host says it for each person, **Edit** or **Edit and run code**, and can change it while you are in: see [Invite people and say what they may do](pb:paperboat/guides/hubs/invite). Your window follows at once. Through `paperboat share`, only Julia cells run for guests.

In a hub that is shared through Paperboat, a run is yours for as long as you are in the hub and may run code. When you sign out, the host takes you out, or your right to run code ends, your cell that is running stops, as with **Stop**, and those that wait don't run. Closing the tab leaves your run going.

## When the connection breaks

Go on typing. A banner says *No connection · You can keep typing*, and the foot of the note says *not sent*. When the connection is back, your words go to the others and theirs come to you, and both are in the note.

{kbd}`Ctrl S` pressed while Malachite is joining the hub again waits for that and then saves. When it can't save, a message says why, and your words stay in the note.

When your sign-in ends, a window *Access ended* opens, for example after Malachite was restarted on the computer of somebody who gave you a code. Your words are still there: press **Sign in, in a new tab**, sign in, and go back to the first tab. It saves what you typed.

Don't close the tab while the note says *not sent*. The browser asks before it closes, because the words would be lost.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Some of your words are not in the note* | Somebody deleted the paragraph while you were writing in it. Press **Show them**: a copy of your words is in **Versions**. |
| *Read-only · Tomas editing* above the source of a note | **Edit source** takes your typing only while nobody else has the note open. Press **Back to the note** and write there. |
| *… is too large to be edited together* | The note has more than 8 MB. You can edit it, and the others see your change once it is saved. |
| *Moved to the trash* above a note | Somebody deleted it while you had it open. **Restore** brings it back with what you typed. |
| *Access ended* | Your sign-in to the hub has ended. Press **Sign in, in a new tab** and sign in: the first tab goes on by itself. |
| *The hub is closed* | The person who shares it has closed it or opened another one. Your tab goes on when the hub is open again. |
| *Mei has taken you out of this hub.* | Mei has removed you from the hub, and signing in again doesn't bring you back. Copy what you need: text that isn't in the hub stands below the words. To come back, ask for a new invitation. |

## See also

- **Topics:** [[guides/share/share-a-hub|Share a hub]], [[guides/organise/restore-a-version|Restore a version]], [Share a hub with all its apps](pb:paperboat/guides/hubs/share)
- **Concepts:** [[concepts/live-editing|Live editing]]
