# Manage a hub's packages

Use this when a hub relies on packages, or you want it to.

## Install what a hub asks for

1. Open the hub. A line at the top says which packages are not met.
2. Press **Install** on one, or **Install all**.

The line goes away once every need is met. **×** hides it until the hub opens again.

A hub you made, or trusted, installs its own packages without asking. Any other hub asks first, naming who made it, listing what each package adds, and leaving toolkits unticked. Index packages are only installed when you press for them.

> [!note] Screenshot placeholder: malachite-manage-hub-packages-notice
> - **Shows:** the packages notice and the question a hub asks.
> - **State:** an untrusted hub with one package in `packages/` and one from an index.
> - **Label:** 1 notice row, 2 Install, 3 Trust this hub, 4 Install and open.
> - **Crop:** the top of the window and the dialog. Light and dark.

## Add or remove one

1. Open {menu}`Settings > Hub > Packages`.
2. Press **Add to this hub…** and choose a package you have.

A row's **×** takes its entry off the hub. It never uninstalls the package.

## Variations

- **Trust a hub:** **Trust this hub**, or `paperboat hub trust <hub>`. Trust is kept on your computer, not in the hub.

## If it doesn't work

- ***hub.toml's [packages] is written in a way Malachite doesn't change*:** edit it by hand.
- **A package is from somewhere else:** yours is kept. Nothing changes.

## See also

- [[reference/formats|Formats]]: `[packages]`.
- [Packages in the Paperboat guide](pb:paperboat/guides/packages/index)
