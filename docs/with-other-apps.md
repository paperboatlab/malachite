# Work with other apps

Every Paperboat app opens the same hub. Malachite shows the other apps' files in notes and opens them where they belong. Without the app installed, a file opens in Malachite.

## Julix

**Takes:** `.jl` scripts. Embed one with `![[models/step.jl]]` for a run card that runs in the script's folder, as Julix runs it. The card's path opens it in Julix.

**Gives:** notes and runs live in the same hub. Julia cells and run cards use the hub's Julia session.

**Cell integration:** a cell reads what a script wrote in the hub by its path, such as a CSV or an FMU in an `out/` folder. See [[guides/run/run-cells|Run cells]].

See [Malachite in the Julix guide](pb:julix/with-other-apps).

## Articula

**Takes:** `.mo` models. An embed shows the class, its package, description and inner classes. **Open in Articula** draws the diagram and runs it.

**Gives:** what Articula exports into the hub, such as an FMU or a linear model, is read by cells by its path.

See [Malachite in the Articula guide](pb:articula/with-other-apps).

## Simplicial

**Takes:** flows (`.psf`, `.pss`) and stations (`.pst`). An embed draws them read-only; `#part` shows one part. **Open in Simplicial** edits or runs them.

**Gives:** notes beside the flows, and the gains and results that cells compute, as files in the hub.

See [Malachite in the Simplicial guide](pb:simplicial/with-other-apps).

## Paperboat

**Takes:** hubs, packages, runtimes, settings and the app list. See [[guides/run/add-packages|Add packages]] and [[guides/organise/manage-hub-packages|Manage a hub's packages]].

**Gives:** packages with note templates; see [[guides/organise/make-a-package|Make a package]].

A click on another app's file shows it in Malachite first, with **Open in** above it; typing in a text file saves the file. {menu}`Settings > General > Other apps` can open the app straight away instead.

**Switch app** ({kbd}`Alt A`) goes to another app on the same hub.

See [the Paperboat guide](pb:paperboat/index).

## See also

- [[reference/embeds|Embeds]]
