# Export a note

Send a note to somebody who has no Malachite. You get one HTML file with everything in it: the text, the pictures, the plots and the results of the cells. It opens in any browser, also without a connection. For paper, you can [make a PDF](#make-a-pdf) instead.

![A lab note in a browser, with a drawing of the tank and the formula of its model.](../../shots/malachite-export-a-note-file-light.webp)

*The exported file in a browser.*

## Make the file

1. Open the note. If the results of its cells belong in the file, [[guides/run/run-cells|run them]] first.
2. Press {kbd}`Ctrl K`, type `export` and choose **Export note as HTML…**.
3. Choose where to save the file. If you use Malachite in a browser tab, the browser downloads it.

The file gets the name of the note. *Step response at 5 cm* from the example Tank Lab becomes `step-response-5cm.html`, with 1.3 MB, most of it the type it is written in.

You can send the file by mail or put it in a chat. What the note holds as script or HTML never runs in it. The file holds a script of Malachite's own only where something in it moves: a plot, a figure of a cell or a [[guides/write/show-a-3d-model|3D model]].

## What is in the file

| In the note | In the file |
| --- | --- |
| Text, tables, formulas, algorithms, callouts | The same |
| Pictures, video, sound and 3D models | Inside the file, up to 25 MB each |
| A plot of a CSV file or a [[guides/see-results/show-a-results-file\|results file]], a figure of a cell | [Live](#plots-in-the-file): your reader zooms into it, measures in it and hides lines |
| A flow, a diagram | Drawn as in the note, as a still picture |
| A cell | Its code and the output of its last run |
| A script that the note runs | The output of its last run, with the code folded under *Source* |
| A link to a website | The link |
| A link to another note | Its words only, because the other note isn't in the file |
| The properties above the title | Left out |

## Plots in the file

A plot in the file is the same plot as in the note, also when the file is opened without a connection. For that, its data goes along: the whole CSV file, or every signal and event of the results file, so whoever gets the note can read them. A plot of many columns or signals can so hand on more than it shows.

On a phone, a finger that goes up or down scrolls past a plot and leaves it as it is, a finger that goes sideways moves it in time, and two fingers zoom and move the plot alone.

A plot is live with up to 8 MB of data, and the plots and figures of one note with up to 25 MB. Past that it is a still picture, with a line below it that says so.

## Make a PDF

A PDF is the note on pages, to print or to send.

1. Press {kbd}`Ctrl K`, type `pdf` and choose **Export note as PDF…**.
2. In a Paperboat window, choose where to save the file. In a browser tab, the browser's print dialog opens with the pages: choose to save them as a PDF there.

The pages are the ones of the HTML file, always light. Plots, figures and 3D models are still pictures, and links to websites can be clicked. A callout that starts folded, and the code of a script under *Source*, stay folded. To have their words on paper, export the note as HTML, unfold them in your browser and print the page from there. On paper a video is an empty box, so put a picture beside a video that the report depends on.

In a browser tab you can also print the open note itself, with {kbd}`Ctrl P`. On paper it is the note alone, with its properties and without the window around it.

## Tips

- An export is a copy of the note as it is now. Export it again after a change.
- A note that is cut into slides can also [[guides/share/show-slides#export-the-slides|go out as slides]].
- To send several notes that belong together, [[guides/share/export-a-site|export the hub as a website]].

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A plot isn't in the file | The cell has no saved output. Run it, then export the note again. |
| A video isn't in the file | It has more than 25 MB. Send it beside the file, or make it shorter. |
| A wide table is cut on paper | In a browser tab, choose landscape or a smaller scale in the print dialog. |

## See also

- **Topics:** [[guides/run/run-cells|Run cells]], [[guides/share/export-a-site|Export a hub as a website]]
- **Examples:** [[tutorials/lab-report|Write a lab report]]
