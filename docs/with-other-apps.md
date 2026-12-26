# Work with other apps

A project has more than notes: a model from Articula, a script from Julix, a flow from Simplicial. All of them are files in the same [hub](pb:paperboat/concepts/hubs). A note brings them together. It shows each file as it is now, runs the scripts, and computes with what they leave behind.

![[diagrams/with-other-apps-1.diagram.svg]]

*What a note takes from the other apps.*

## Put the parts of a project into one note

The example [[guides/organise/open-an-example|My Hub]] has a guitar pedal in it. Its tone knob is a filter of one resistor and one capacitor. Three files belong to the filter: a model, a script and a flow. This note shows the first two and then goes on computing:

````markdown
# Tone control

The filter behind the tone knob, one resistor and one capacitor:

![[ToneFilter.mo]]

The parts as numbers:

![[knobs.jl]]

How much of a 1 kHz tone gets through?

```julia
f = 1000
gain = 1 / sqrt(1 + (f / tone_hz)^2)
println("A 1 kHz tone keeps ", round(100gain; digits = 1), " % of its swing.")
```
````

The model appears as a card with its name, its description and the button **Open in Articula**. The script is a card with **Run**. {kbd}`Ctrl Shift Enter` runs the card and the cell:

```text
cut-off 723.4 Hz, drive 2.0
A 1 kHz tone keeps 58.6 % of its swing.
```

The cell takes `tone_hz` from the script, because the scripts and the cells of a hub share one [[concepts/cells-and-sessions|session]]. If you simulate the model in Articula, the tone comes out at 0.59 of its swing: the note and the model agree.

## Julix

Julix is the app for longer scripts. Write and debug `knobs.jl` there, and keep the note for what it means. The card in the note runs the saved file, in the folder of the file, as Julix does. When the script has changed since the last run, the card says *stale · file changed*. A click on the file's name opens it in Julix. [[guides/run/run-a-script|Run a script from a note]] has the details.

A Board of Julix can go into a note too. **Save board as…** in its **⋮** menu writes a results file, and each card of the Board is a [[guides/see-results/show-a-results-file#choose-what-the-plot-shows|view]] that the note can draw.

The session of the notes and the one of Julix are separate. A variable that you see in Julix's **Workspace** isn't known in a cell; the script that made it is what they share. [Work with other apps](pb:julix/with-other-apps) in the Julix guide shows the other side.

## Articula

A model, `.mo`, shows its package, its description and what it is made of. **Open in Articula** draws its diagram and simulates it. After a run, **CSV** above a plot in Articula saves the curves you see. Put the file into the hub, and the note draws them again:

```markdown
![[ToneFilter-plot1.csv]]
```

![[ToneFilter-plot1.csv]]

This is the filter behind the tone knob, `vin` before it and `vout` after it. From the second swing on, 0.59 of the tone is left, as the cell above has computed. A cell can read the same file and go on with its numbers. [Export results](pb:articula/guides/share/export-results) shows how to get all variables of a run.

## Simplicial

A flow, `.psf`, is drawn with its blocks and wires. `![[watering.psf#Each pot]]` draws one group of blocks alone. A station, `.pst`, shows its name and what it holds. **Open in Simplicial** opens the file where you can change and run it.

After a run, {menu}`Run > Save results…` in Simplicial keeps the signals in a results file, `.pbr`. The note draws them with `![[tank.pbr]]`, and says above the plot when the flow has changed since. [[guides/see-results/show-a-results-file|Show a results file]] has a run to try it with. To go on with the numbers, read the file in a Julia cell with the package JulixBase, which comes with Julix:

```julia
using JulixBase
r = load_results("tank.pbr")
r["level"]
```

```text
Series(level: 101 samples, cm, linear, 0–10 s)
```

## Look at a file, and go to its app

Click a file of another app in **Files**, and Malachite shows it first, with a button above it that opens the app. If you would rather go to the app at once, set *When you click another app's file* to **Straight to the app** in {menu}`Settings > General`.

{kbd}`Alt A` goes to another app on the same hub without choosing a file. [Switch to another app](pb:paperboat/guides/organise/switch-app) explains both ways.

A note doesn't need the other apps. Malachite draws the cards and the flows itself, and runs scripts on its own. Without the app, the button on the card opens the file in Malachite, as text.

## See also

- **Topics:** [[guides/see-results/show-results-in-a-note|Show results in a note]], [[guides/see-results/show-a-results-file|Show a results file]], [[guides/run/run-a-script|Run a script from a note]]
- **Examples:** [Keep the trail in a note](pb:paperboat/workflows/keep-the-trail) joins a model, a controller, a measurement and a flow
- **Reference:** [[reference/embeds|Embeds]], [What goes from app to app](pb:paperboat/with-other-apps)
- **The other guides:** [Julix](pb:julix/index), [Articula](pb:articula/index), [Simplicial](pb:simplicial/index)
