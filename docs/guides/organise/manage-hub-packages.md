# Manage a hub's packages

Use this when a hub relies on packages, or you want it to.

## Install what a hub asks for

1. Open the hub. A line at the top says which packages are not met.
2. Press **Install** on one, or **Install all**.

Each row says why, such as *you have 0.1.0, older*. While installing it says *checking it fits…*, then *installed 0.2.0*, or why it can't be and that nothing was changed, with **Details**. The line goes away once every need is met. **×** hides it until the hub opens again.

A hub you made, or trusted, installs its own packages without asking and says so. Any other hub asks first, once for each new version, naming who made it as unverified, listing what each package adds, and leaving toolkits unticked, since a toolkit is built and run on your computer. **Open without them** installs nothing. Index packages are only installed when you press for them.

A hub's own packages sit in `packages/<name>`. A newer version there updates on the next open, and they stay installed when you close the hub. A package that leads outside the hub is not read. A package that clashes with one you have changes nothing and says so.

> [!note] Screenshot placeholder: malachite-manage-hub-packages-notice
> - **Shows:** the packages notice and the question a hub asks.
> - **State:** an untrusted hub with one package in `packages/` and one from an index.
> - **Label:** 1 notice row, 2 Install, 3 Trust this hub, 4 Install and open.
> - **Crop:** the top of the window and the dialog. Light and dark.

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
