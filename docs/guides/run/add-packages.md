# Add Julia and Python packages

When a cell says that a package isn't there, add it once. Every hub on this computer can use it from then on, and so can the other Paperboat apps.

## Add a package

Choose {menu}`Note > Manage runtimes…`. The Launcher, Paperboat's own window, opens on its **Runtimes** page. Choose the language, open **Packages**, type the name of the package and press **Add**.

In a terminal it is one line:

```sh
paperboat addon add python-package numpy
```

```text
checking numpy against your packages (python)…
adding numpy for every folder (python, network allowed for this step)…
Python packages are installed for you on this computer only: another computer needs them added again.
PACKAGE  VERSION
numpy    2.5.5
```

For a Julia package, write `julia-package` in place of `python-package`.

The session that is running takes the package up without a restart. Run the cell that failed once more:

```python
import numpy

numpy.sqrt(2)
```

```text
np.float64(1.4142135623730951)
```

[Add a Julia, Python or Modelica package](pb:paperboat/guides/packages/runtime-package) in the Paperboat guide has the rest: a certain version, a package from Git, a check before you add.

## After an update

A session goes on with the version of a package it first loaded. When you update or remove a package, a message offers to restart the session. You can also do it yourself, with {menu}`Note > Restart the Julia session` or {menu}`Note > Restart the Python session`.

## Keep the Julia packages of a project with the hub

A hub can bring a Julia environment of its own: the files `Project.toml` and `Manifest.toml` in its top folder. They name every package the project uses, each with its exact version, so the same code gives the same result on another computer.

The example Tank Lab has such a pair. On the first Julia cell a message says *Installing 37 packages from the hub's Manifest.toml*. That takes a few minutes, once. Malachite installs what the file records and leaves the file as it is.

## Packages that a hub asks for

A hub can also ask for Paperboat packages, such as a set of blocks for Simplicial or a library for Articula. Malachite then offers to install them when you open the hub. [[guides/organise/manage-hub-packages|Manage a hub's packages]] is about those.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The package is refused | It would change the version of a package you have. The message names the two, and nothing has changed. |
| A cell still uses the old version | The session loaded it before the update. Restart the session. |
| The package is there on one computer and missing on another | Packages are installed for each computer. Add it there too, or keep a `Project.toml` and a `Manifest.toml` in the hub. |

## See also

- **Topics:** [[guides/run/run-cells|Run cells]], [[guides/organise/manage-hub-packages|Manage a hub's packages]], [Add packages](pb:paperboat/guides/packages/index) in the Paperboat guide
- **Concepts:** [[concepts/cells-and-sessions|Cells and sessions]], [Runtimes](pb:paperboat/concepts/runtimes)
