# Export a note

Send a note to somebody who has no Malachite. You get one HTML file with everything in it: the text, the pictures, the plots and the results of the cells. It opens in any browser, also without a connection.

![A lab note in a browser, with a drawing of the tank and the formula of its model.](../../shots/malachite-export-a-note-file-light.webp)

*The exported file in a browser.*

## Make the file

1. Open the note. If the results of its cells belong in the file, [[guides/run/run-cells|run them]] first.
2. Press {kbd}`Ctrl K`, type `export` and choose **Export note as HTML…**.
3. Choose where to save the file. If you use Malachite in a browser tab, the browser downloads it.

The file gets the name of the note. *Step response at 5 cm* from the example Tank Lab becomes `step-response-5cm.html`, with 2.8 MB, most of it the video.

You can send the file by mail or put it in a chat. It holds no script, so nothing runs on the computer of the person who opens it. Only a [[guides/write/show-a-3d-model|3D model]] brings one along, which draws the model.

## What is in the file

| In the note | In the file |
| --- | --- |
| Text, tables, formulas, algorithms, callouts | The same |
| Pictures, video, sound and 3D models | Inside the file, up to 25 MB each |
| A plot of a CSV file or a [[guides/see-results/show-a-results-file\|results file]], a flow, a diagram | Drawn as in the note, as a still picture |
| A cell | Its code and the output of its last run |
| A script that the note runs | The output of its last run, with the code folded under *Source* |
| A link to a website | The link |
| A link to another note | Its words only, because the other note isn't in the file |
| The properties above the title | Left out |

## Make a PDF

Open the exported file in your browser and print it to a PDF. Before that, unfold the scripts and callouts whose words should be readable, and scroll past every 3D model once so that it is drawn. On paper a video is an empty box, so put a picture beside a video that the report depends on.

In a browser tab you can also print the open note itself, with {kbd}`Ctrl P`. On paper it is the note alone, with its properties and without the window around it.

## Tips

- An export is a copy of the note as it is now. Export it again after a change.
- To send several notes that belong together, [[guides/share/export-a-site|export the hub as a website]].

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A plot isn't in the file | The cell has no saved output. Run it, then export the note again. |
| A video isn't in the file | It has more than 25 MB. Send it beside the file, or make it shorter. |
| A wide table is cut on paper | Choose landscape or a smaller scale in the print dialog. |

## See also

- **Topics:** [[guides/run/run-cells|Run cells]], [[guides/share/export-a-site|Export a hub as a website]]
- **Examples:** [[tutorials/lab-report|Write a lab report]]
