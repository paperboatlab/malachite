# Show a 3D model

Put a part into a note as a model that everybody can turn and look at from all sides. That suits anything you print, mill or scan.

![[sensor-bracket.stl]]

This bracket holds the level sensor of a tank. The sensor hangs in the large hole, and two screws hold the plate on the wall. Drag the bracket to see it from below.

## Put a model into a note

1. Drag the file from its folder onto the note, and drop it between two lines. Malachite copies it into the hub, and the note shows a link such as `[[sensor-bracket.stl]]`.
2. Type `!` right before the link. The model takes the place of the link.

When the file is in the hub already, type `![[` on an empty line and a part of its name, then press {kbd}`Enter`. To look at a model without a note, click its file in **Files**.

The note draws the file as it is on disk. Export the part again under the same name, and the note shows the new shape.

## Look at it from all sides

![A grey bracket with a large hole and two screw holes on a card, with a small cube at the top right.](../../shots/malachite-show-a-3d-model-card-light.webp)

*The cube (1) and **Home** (2) choose the side you see. The line below has the size and the number of triangles (3).*

| To | Do this |
| --- | --- |
| Turn the model | Drag it, with the mouse or with one finger. Or click it and press the arrow keys. |
| Move it | Drag it with the right button of the mouse, or with two fingers. Or hold {kbd}`Shift` and drag. |
| Zoom | Hold {kbd}`Ctrl` and turn the wheel, or spread two fingers. Or click it and press {kbd}`+` or {kbd}`-`. The wheel alone scrolls the page. |
| See one side straight on | Click that side of the cube at the top right. An edge or a corner of the cube works too. |
| Go back to the first view | Press **Home**, the house below the cube. |

At the cube you also see the directions of the file: *x* is red, *y* green and *z* blue. The line below the model has its size along *x*, *y* and *z*, and the number of its triangles. The size is in the unit that the part was drawn in. For the bracket that is the millimetre: it is 44 mm wide, 62 mm deep and 56 mm high.

## Files you can show

| File | Where it comes from | What you see |
| --- | --- | --- |
| `.stl` | CAD programs, often for a 3D printer | The shape in grey |
| `.obj` | Many 3D programs | The shape, in the colours of the `.mtl` file that belongs to it |
| `.ply` | 3D scanners | The shape, in the colours of its points |
| `.glb`, `.gltf` | Blender and other 3D programs | The shape with its colours and pictures. The size is in metres |

- **How large:** up to 200 MB and 3 million triangles. A note opens faster with a small file, so choose a coarse mesh when you export. The bracket has 716 triangles and takes 36 KB.
- **Files that belong together:** an `.obj` or a `.gltf` can need other files for its colours or its shape. Keep them in the folder of the model. You can drop all of them together, and then delete the links that you don't need.
- **STEP, and the files of the CAD program itself:** the note shows a card with the name. Export the part as STL or GLB to see it.

## What readers get

| Where | What it shows |
| --- | --- |
| The [[concepts/the-reader\|reader]] and an [[guides/share/export-a-site\|exported website]] | The same model, to turn and zoom |
| A [[guides/share/export-a-note\|note exported as HTML]] | The same, for a model of up to 25 MB. The file of the note grows by the size of the model and about 1 MB |
| Paper | A picture of the model as you turned it |

> [!warning] A website holds the file itself
> Everybody who can open the website can also save the model. Before you publish a part, check that you may give it away.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The part lies on its back | An `.stl` and a `.ply` stand with *z* up, as CAD programs write them, and the other files with *y* up. This file has it the other way round. Turn the model, or choose the other upward direction when you export the part. |
| On paper the card of a model is empty | You printed right after the note opened. Wait a few seconds and print again. A model of more than 25 MB has to be on the screen once before that. |
| *… needs arm.bin, which isn't there.* | The shape is in a second file. Put that file into the folder of the model. |
| *without plate.mtl* below the model | The colours are in a second file. Put it there too. |
| *… is damaged or cut off.* | The file wasn't written to its end. Export the part again. |
| *… has no triangles to show.* | The file holds only points or lines, as some scans do. Make a surface of them in the program that you scanned with. |
| *… save it as triangles to show it.* or *… save it without compression to show it.* | Export the part again with the setting that the message names. |
| *… is too large to show* or *… took longer than 60 seconds to read.* | The mesh is too fine. Export a coarser one. |
| *3D view unavailable* | The browser can't use the graphics card. Turn on hardware acceleration in its settings, or update the driver of the card. |

## See also

- **Topics:** [[guides/write/add-pictures-and-files|Add pictures and files]], [[guides/share/export-a-site|Export a hub as a website]], [[guides/share/export-a-note|Export a note]]
- **Reference:** [[reference/embeds|Embeds]], [[reference/site-export|Site export]]
