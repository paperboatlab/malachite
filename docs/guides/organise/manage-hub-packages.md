# Manage a hub's packages

Use this when a hub relies on packages, or you want it to.

> [!note] Picture: malachite-manage-hub-packages-notice
> **Shows:** the line that says which packages a hub needs.
> **State:** a copy of the example My Hub with `julixplot = "^0.1"` and `control = "^0.3"` under `[packages]` in `.paperboat/hub.toml` (use the versions the index has); neither installed; the list of packages opened out.
> **Crop:** the notice and the top of the window.
> **Alt:** A line that says the hub needs two packages, with an Install key for each.
> **Caption:** The hub opens at once; the packages can wait until you need them.

> [!note] Picture: malachite-manage-hub-packages-question
> **Shows:** the question a hub asks when it brings packages of its own.
> **State:** a hub *Furuta Lab* that somebody else made, with a package `labnotes` in its `packages/` folder, opened for the first time and not trusted.
> **Labels:** 1 who made it, 2 the packages, 3 **Trust this hub**, 4 the key that installs and opens.
> **Crop:** the dialog.
> **Alt:** A dialog that names who made the hub and lists its package, with keys to install it or to open the hub without it.
> **Caption:** Malachite asks before it installs what a hub brings with it.

> [!note] Picture: malachite-manage-hub-packages-settings
> **Shows:** the packages of a hub in its settings.
> **State:** the hub of the picture above after `julixplot` was installed; {menu}`Settings > Hub > Packages` in view.
> **Crop:** the settings page from **Packages** to **Add to this hub…**.
> **Alt:** A table with the packages the hub wants, where they come from and what is installed.
> **Caption:** What the hub asks for, and what you have.

## Install what a hub asks for

1. Open the hub. A line at the top says which packages are not met.
2. Press **Install** on one, or **Install all**.

Each row says why, such as *you have 0.1.0, older*. While installing it says *checking it fits…*, then *installed 0.2.0*, or why it can't be and that nothing was changed, with **Details**. The line goes away once every need is met. **×** hides it until the hub opens again.

A hub you made, or trusted, installs its own packages without asking and says so. Any other hub asks first, once for each new version, naming who made it as unverified, listing what each package adds, and leaving toolkits unticked, since a toolkit is built and run on your computer. **Open without them** installs nothing. Index packages are only installed when you press for them.

A hub's own packages sit in `packages/<name>`. A newer version there updates on the next open, and they stay installed when you close the hub. A package that leads outside the hub is not read. A package that clashes with one you have changes nothing and says so.

## Add or remove one

1. Open {menu}`Settings > Hub > Packages`.
2. Press **Add to this hub…** and choose a package you have.

A row's **×** takes its entry off the hub. It never uninstalls the package, and a folder under `packages/` stays. The list shows what the hub wants and what you have. **Add to this hub…** says what it writes, such as *would add control = ^0.3.1*.

## Variations

- **Trust a hub:** **Trust this hub**, or `paperboat hub trust <hub>`. Trust is kept on your computer, not in the hub.

## If it doesn't work

- ***hub.toml's [packages] is written in a way Malachite doesn't change*:** edit it by hand. Only one plain line a package is changed.
- ***A package's packages can't be read*:** the hub opens without it.
- **A package is from somewhere else:** yours is kept. Nothing changes.

## See also

- [[reference/formats|Formats]]: `[packages]`.
- [Packages in the Paperboat guide](pb:paperboat/guides/packages/index)
