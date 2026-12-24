# Take a screenshot

Take a picture of a plot or of the whole window, put numbers and arrows on it, and save it in the hub. Every Paperboat app has this tool. In Malachite the picture can go straight into a note, where it follows the light or dark theme of the reader.

> [!note] Picture: malachite-take-a-screenshot-editor
> **Shows:** a picture of a note's plot, marked with two numbers.
> **State:** a copy of the example Tank Lab; *Step response at 5 cm* open and scrolled to the plot of `identify.jl`, which has run; {menu}`View > Screenshot and annotate…` with *A region* drawn around the plot and *Light and dark*; the marks 1 at the peak and 2 where the level settles, with the legends *peak 5.43 cm* and *settled after 38 s*.
> **Labels:** 1 the tools, 2 the marks and their legends, 3 **Save…**.
> **Crop:** the whole editor.
> **Alt:** The screenshot editor with a plot of the tank's level, two numbered marks on it and their legends at the right.
> **Caption:** Mark the parts of a picture before you save it.

## Take and mark the picture

1. Scroll to the part that the picture should show, for example the plot in *Step response at 5 cm*.
2. Open {menu}`View > Screenshot and annotate…`.
3. Next to **What**, choose the window, a panel, or a region that you draw yourself.
4. If the picture is for a note, choose **Light and dark** next to **Theme**.
5. Press **Capture**. In a browser tab, the browser asks you first.

The picture opens in an editor. Press {kbd}`N` and click the peak of the curve to put a number there, or press {kbd}`A` and drag an arrow. The tools and their keys are the same in every app: [Take a screenshot](pb:paperboat/guides/organise/screenshot) in the Paperboat guide explains them.

**Copy** puts the picture on the clipboard, for a mail or a chat.

## Show it in a note

Press **Save…** and type a name, here `step-5cm`. Malachite writes three files into the folder `screenshots` of the hub:

```text
screenshots/step-5cm-light.webp
screenshots/step-5cm-dark.webp
screenshots/step-5cm.scene.toml
```

Write one line in the note for the pair:

```markdown
![[step-5cm-light.webp]]
```

The note shows the light picture in the light theme and the dark one in the dark theme. [[guides/share/read-a-hub|Malachite reader]] and an [[guides/share/export-a-site|exported website]] do the same.

The file that ends in `.scene.toml` remembers the marks. Keep it if you want to take the same picture again later.

## Tips

- Any two pictures work as such a pair when their names end in `-light` and `-dark` and they are in the same folder.
- When you save under a name that exists, Malachite asks first and moves the old files to the [[guides/organise/manage-files|trash]].

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| **Save…** is grey | No hub is open, or the hub is a read-only example. **Copy** works all the same. |
| The browser refuses to take the picture | You are a guest in a hub shared over plain `http`, and some browsers allow this only on a safe connection. Ask the person who shares the hub to take it. |

## See also

- **Topics:** [[guides/write/add-pictures-and-files|Add pictures and files]], [[guides/share/export-a-note|Export a note]]
- **Reference:** [Screenshots](pb:paperboat/reference/screenshots), [[reference/embeds|Embeds]]
