# Add Julia and Python packages

Use this when a cell needs a Julia or Python package.

1. Choose {menu}`Note > Manage runtimes…`, or open the Launcher's Packages page.
2. Add the package.

From a terminal, use `paperboat addon add julia-package <name>` or `python-package`.

A package is installed once, for you, and every hub has it. A new one is ready in running sessions with no restart, and a notification says so. After an update, a session that already imported the package keeps the old version until you restart it; the notification offers **Restart**.

## Variations

- **A hub's own environment:** a hub's `Project.toml` and `Manifest.toml` are used in that hub. On a new computer, the first Julia session installs what the Manifest records and leaves the Manifest as it is.
- **An installed package** is taken up by Python at once; a removed one stays loaded until you restart.
- **Packages a hub asks for:** see [[guides/organise/manage-hub-packages|Manage a hub's packages]].

## If it doesn't work

- **An old version is still used:** restart the session, {menu}`Note > Restart the Julia session` or **Restart the Python session**.

## See also

- [Packages in the Paperboat guide](pb:paperboat/guides/packages/index)
- [[guides/run/run-cells|Run cells]]
