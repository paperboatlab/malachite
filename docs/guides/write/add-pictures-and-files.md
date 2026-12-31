# Add pictures and files

Bring a photo, a video, a recording or a data file into a note. Malachite copies the file into the hub beside the note, so the two stay together when you move or share the hub.

## Add a file from your computer

Drag the file from its folder onto the note and drop it between two lines. A screenshot or a picture you copied can be pasted with {kbd}`Ctrl V`. To bring in files without putting them in a note, [[guides/organise/manage-files#add-files-from-your-computer|drag them onto a folder in **Files**]].

You can also type `/image`, `/video` or `/audio` on an empty line, press {kbd}`Enter` and choose **From this computer…**.

| What you add | What the note shows |
| --- | --- |
| A picture (`.png`, `.jpg`, `.webp`, `.svg`, `.gif`) | The picture, with room for a caption below it |
| A video or a sound | A player |
| Anything else, such as a CSV file, a PDF or a 3D model | A link that opens the file |

A pasted picture gets a name made of the date and the time, for example `pasted-20261223-212503.png`.


## Give a picture a caption

Click **Write a caption…** below the picture, and say what it shows. Your readers see these words below the picture too, and a screen reader reads them out.

A picture can also have a caption for everybody and a longer description for people who can't see it. Describe the picture in the field below it. Then write the caption on the next line of the note, in italics:

```markdown
![The level falls from 40 cm to zero in 85 seconds, fast at first](drain.svg)

*The level in the tank during the drain test.*
```

![The level falls from 40 cm to zero in 85 seconds, fast at first](../../examples/drain-light.svg)

*The level in the tank during the drain test.*

In the [[concepts/the-reader|reader]] and on a website the line in italics is now the caption, and the description is for screen readers only. Without a description they read the caption.

## Show what is in a file

A link names a file. An embed shows what is in it. Type `![[` on an empty line and a part of the file's name, then press {kbd}`Enter`:

```markdown
![[drain.csv]]
```

Malachite draws the numbers of a CSV file as a plot, with the first column along the bottom:

![[drain.csv]]

In a note the wheel scrolls the note, also over the plot. Hold {kbd}`Ctrl` and turn the wheel to zoom into the plot.

A script becomes a card that runs it, a [[guides/write/show-a-3d-model|3D model]] can be turned, a Simplicial flow shows its blocks, and another note shows its text. [[reference/embeds|Embeds]] lists every kind of file with what the note makes of it.

## Edit a picture

Point at the picture and press **Edit (crop, rotate)**. In the editor you can crop and turn the picture, draw arrows and boxes, write on it, number its parts, or cover something that shouldn't be seen.

![A picture of a tank rig with an arrow, two numbers and a crop frame, and the row of tools above it.](../../shots/malachite-add-pictures-and-files-editor-light.webp)

*Mark up or crop a picture without leaving the note.*

**Save** writes over the picture. The one from before goes to the trash, where you can get it back. **×** closes the editor, and asks first when you changed something. So does closing Malachite's window, where **Save** writes the picture.

When somebody renames the file while you edit, in another window or in a shared hub, **Save** writes it under the new name. When they move it to the trash, **Save** says that it isn't found: restore it and save again. When the picture can't be written, such as a read-only file, the editor says why and keeps your work.

**Full screen**, beside **Edit (crop, rotate)**, shows the picture as large as the screen.

## Show a picture from the web

Choose {menu}`Note > Insert web embed…` and paste the address of the picture. The picture stays where it is: Malachite loads it each time the note opens. An address that isn't a picture becomes a link.

## One picture for light and one for dark

Give two pictures the same name with `-light` and `-dark` at the end, for example `step-light.png` and `step-dark.png`. Embed one of them, and the note shows the one that fits the theme.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A data file shows its name and no plot | The file is over 1 MB, which is too large for a note. Write a smaller one from a script. |
| A picture from the web is replaced by its address | The computer is offline, or the address is wrong. |
| The file can't be dropped | The note is [[guides/organise/seal-a-note\|sealed]], or it belongs to an example. |

## See also

- **Topics:** [[guides/write/show-a-3d-model|Show a 3D model]], [[guides/see-results/show-results-in-a-note|Show results in a note]], [[guides/share/take-a-screenshot|Take a screenshot]], [[guides/write/draw-a-diagram|Draw a diagram]]
- **Reference:** [[reference/embeds|Embeds]]
