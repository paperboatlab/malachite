# Manage a hub's packages

A hub can name the packages its notes rely on. Whoever opens the hub sees at once what is missing and installs it with one click. A **package** adds something to Paperboat and its apps: a plotting package for Julia, blocks for Simplicial, or [[guides/organise/make-a-package|templates for notes]].

## Install what a hub asks for

A line across the top of the window lists what the hub needs, with a tick beside what you have. Press **Install** on a row, or **Install all**.

![The line above a hub, with a row for each of its three packages. Two have a tick, the third has an Install button.](../../shots/malachite-manage-hub-packages-notice-light.webp)

*The line above the hub (1), a package you have (2), one that is missing (3), and the button for all that are missing (4).*

You can do this later. Notes open without the packages, and only a cell that uses a missing one fails until it is installed. The line goes away when everything is there, and **×** hides it until you open the hub again. A [[guides/share/work-in-a-shared-hub#packages-that-the-hub-needs|guest of a shared hub]] reads it without the buttons.

Each row says how things stand, for example *isn't installed: 0.2.3 fits* or *you have 0.1.0, older: 0.2.3 fits*. Where it says *isn't in any index you have*, Paperboat doesn't know a place to get the package from. [Add the index](pb:paperboat/guides/packages/index-add) that has it.

## Open a hub that brings its own packages

A hub can carry packages in its `packages` folder. If you made the hub, they are installed without a question. If somebody else made it, Malachite asks first.

![A dialog that names who made the hub and lists its package, with buttons to install it or to open the hub without it.](../../shots/malachite-manage-hub-packages-question-light.webp)

*Who made the hub (1), the package it brings (2), and the box that trusts the hub from now on (3). One button installs the package and opens the hub (4).*

Take the tick off a package you don't want. **Install 1 and open** installs the others, and **Open without them** installs none. Malachite asks again only when the hub brings a newer version.

> [!warning] Nobody has checked these packages
> They come from the person who made the hub. Blocks for Simplicial are programs that run on your computer with your rights, so they start without a tick. Install them only if you trust that person.

**Trust this hub** stops the questions: its packages are then installed and updated by themselves. A web page in the hub, such as a plot saved as HTML, may then also read the hub's files. You can change your mind in {menu}`Settings > Hub > Packages`, or in a terminal:

```text
$ paperboat hub untrust "Furuta Lab"
Furuta Lab (~/Documents/paperboat/Furuta Lab) isn't trusted now: its own packages ask before they install, and its web pages can't read the hub's files
```

Trust is kept on your computer for this one folder. The hub can't give it to itself, and a copy in another folder asks again.

## Name a package in your own hub

When your notes use a package, name it in the hub, so that others get it too.

1. Open {menu}`Settings > Hub > Packages` and press **Add to this hub…**.
2. Choose the package. The row says what will be written, such as *0.2.3 installed · would add julixplot = ^0.2.3*.
3. Press **Add to this hub**.

![A table with three packages, the versions the hub wants, where they come from and what is installed.](../../shots/malachite-manage-hub-packages-settings-light.webp)

*What the hub asks for (1), and what you have (2). The button at the end of a row takes the package off the hub (3).*

A package that you install while your hub is open, from the offer of an [[guides/organise/open-an-example|example]] or from the search, is added to this list by itself.

The list is a part of the hub's settings file, `.paperboat/hub.toml`:

```toml
[packages]
labnotes = { path = "packages/labnotes" }
julixplot = "^0.2.3"
```

The first line is a package in the hub itself. [[guides/organise/make-a-package|Make a package]] writes such a line for you. The second is a package from an index, and `^0.2.3` stands for this version or a later one below 1.0.0.

**×** at the end of a row takes the package off the hub. It stays installed on your computer until you [remove it](pb:paperboat/guides/packages/update-remove) in the Launcher.

Packages of a language, such as `numpy`, aren't listed here. [[guides/run/add-packages|Add packages]] describes how to get those.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *its range isn't one Paperboat reads* | A version in `hub.toml` needs all three numbers: `^0.2.0`, not `^0.2`. |
| *labnotes from Furuta Lab isn't installed · you have labnotes from …* | You have another package of that name, and yours stays. To take the hub's, remove yours in the Launcher and open the hub again. |
| *hub.toml's [packages] is written in a way Malachite doesn't change* | Somebody wrote the list by hand, with several lines for one package. Change it by hand too. |

## See also

- **Topics:** [[guides/run/add-packages|Add packages]], [[guides/organise/make-a-package|Make a package]], [[guides/share/share-a-hub|Share a hub]]
- **Concepts:** [Packages](pb:paperboat/concepts/packages)
- **Reference:** [[reference/hub-settings|Hub settings]]
