# Architecture

How Malachite is built, for people who work on it. The rest of this guide says what it does. What every file of the code is for is in [ARCHITECTURE.md](https://github.com/paperboatlab/malachite/blob/main/ARCHITECTURE.md) in the repository.

## The parts

Malachite is two programs. The window is a web page, and a small server on the same computer gives it the files of one hub. Neither of them runs your code:

![[diagrams/architecture-1.diagram.svg]]

*The server does all the work on files. For a cell it asks Paperboat's service `paperboatd` for a session, and then talks to that session itself.*

The page talks to the server over HTTP and sockets at 127.0.0.1. On Linux and macOS the server asks the system whose program is at the other end of each connection, and answers only the programs of the user it runs as, and on Linux root's too. Another user of the computer gets one sentence with the status 403. An address that you [[guides/share/share-a-hub|share]] is a separate one, where everybody signs in.

| Part | What it does | Where |
| --- | --- | --- |
| Window | Draws the notes, the panels and the dialogs | `client/`, in TypeScript with React |
| Server | Reads and writes the hub, finds the links and tags, keeps the versions | `server/`, in TypeScript on Node |
| Shared code | What both need: the parts of a note, the words of the messages, and the drawing of a note as a page | `shared/` |
| Paperboat's service | Starts Julia or Python in a container | `paperboatd`, in [Paperboat](https://github.com/paperboatlab/paperboat) |

The menus, the tree of files, the code editor and the dialogs are the same in every app. They come from Paperboat's own library, [paperboat-ui](https://github.com/paperboatlab/paperboat-ui).

## What happens when you type

1. After a short pause in your typing, the window sends the text of the note to the server.
2. The server makes sure that the note lies in the hub and that nobody has changed the file meanwhile. Then it writes the file, and adds a line to the [[reference/formats#activity-log|activity log]].
3. It reads the title, the links and the tags of this one note again. So the panel **Links**, the search and the views are right at once, also in a large hub.
4. Every other window of the hub hears of the change and shows it.

A change from outside, by another app, Git or a cloud folder, takes the same way from step 3 on. The server watches the folder and tells the windows which files are different. In a shared hub, the words travel while you type them: [[concepts/live-editing|Live editing]].

## What happens when you run a cell

1. The window sends the name of the note and a hash of the cell, a short number made from its code. The server finds the cell in the file. If it isn't there any more, nothing runs.
2. The cell joins the queue of its language. The first one starts a session: `paperboatd` starts a container that sees the folder of the hub and no other files of yours.
3. The server sends the code to the session. What it prints and draws comes back while it runs, and the window shows it.
4. The result goes into `.paperboat/out`, in a file named after the hash. When you change the code, the hash is another one, so an old result can never stand below new code.

## Rules the code keeps

| Rule | What follows from it |
| --- | --- |
| The files are the record | No database stands beside them. The index of links and tags is made from the notes each time a hub opens, and a copy of the folder is a copy of everything. |
| No Git folder in a hub | The versions are kept with Git, but in Paperboat's own folder. A hub can be in a repository of yours, and the two don't meet. |
| The activity log only grows | No line of it is changed or removed. |
| Sealed is final | The server writes nothing into a [[guides/organise/seal-a-note\|sealed]] note, whoever asks. It only puts back the text that was sealed. |
| Every path is checked | A path that leads out of the hub is refused, also through a link in the folder. |
| Malachite runs no code itself | A cell can do what its session can do, and no more. |
| Files of other apps are shown, not changed | Malachite reads a flow or a model to draw it. You change it in its app. |
| Only this computer is let in | The server listens on 127.0.0.1. [[guides/share/share-a-hub\|Sharing]] is the one exception, and there everybody signs in. |
| The text of a note isn't trusted | HTML in it shows as text, and a link goes to the hub, to another guide or to the web. A note from somebody else can't run anything by being opened. |

## Build it and change it

You need Node 22.18 or newer. Clone the [repository](https://github.com/paperboatlab/malachite), and then:

```sh
npm ci
npm run build
bin/malachite ~/my-hub
```

The last line prints an address to open in a browser. To run cells, it also needs `paperboatd`, which comes with Paperboat.

`npm run build` makes this guide too, for {kbd}`F1`, and stops when a page has a mistake. `npm run dev`, which builds again after each change, leaves the guide out. If a copy has none, {kbd}`F1` says *This copy has no docs*.

`npm run check` checks the form and the types of your change in a few seconds. `npm test` runs all the tests, in a sandbox: they get a Paperboat of their own, and touch none of your hubs. To run one file of tests, name it:

```sh
scripts/sandbox.sh -- node --test test/contents.test.ts
```

After a change to a command, a key, a setting, a panel or a message, run `npm run docs:export` too. [[technical/docs-and-ci|Build an app's guide]] explains why. ARCHITECTURE.md has a table that says where to make the usual changes.

## See also

- **Concepts:** [[concepts/cells-and-sessions|Cells and sessions]], [[concepts/history-and-sealing|History and sealing]], [[concepts/live-editing|Live editing]]
- **Reference:** [[reference/formats|File formats]]
- **For developers:** [[technical/docs-and-ci|Build an app's guide]], [Write an app](pb:paperboat/develop/writing-an-app)
