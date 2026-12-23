# Add properties

Properties are short facts about a note: what kind it is, how far it has got, when it is due. They stand above the title, and [[guides/see-results/use-views|views]] sort and filter notes by them.

> [!note] Picture: malachite-add-properties-table
> **Shows:** the properties of a note, with the menu that adds one.
> **State:** a copy of the example Tank Lab; *Pump check* open; the menu of **Add property** open.
> **Crop:** the properties and the menu.
> **Alt:** A list of properties with created, author, project, kind, status and tags, and a menu that offers due and assignee.
> **Caption:** The menu offers the properties this note doesn't have yet.

## Add a property

1. Press **Add property** above the title.
2. Choose a property from the menu.
3. Choose its value, or type it.

| Property | What it says | How you set it |
| --- | --- | --- |
| `kind` | The sort of note: a note, an experiment, a protocol | A menu with the kinds your hub already uses |
| `status` | How far it has got: open, in progress, done | A menu with the values your hub already uses |
| `project` | The project it belongs to | Type it |
| `tags` | Words to find it by | **+** adds one, **×** takes one off |
| `due` | The day it has to be ready | A date field that starts as today |
| `assignee` | Who works on it | Type the name |

In the menus of `kind` and `status`, **Other…** takes a value your hub doesn't have yet. From then on the menu offers it in every note.

`created` and `author` are written by Malachite when it makes the note, and `sealed` when you [[guides/organise/seal-a-note|seal]] it. You can't change these three.

## Make your own property

Choose **Other…** in the menu of **Add property** and type a name and a value with a colon between them, for example `supply: 24 V`. A value written as a date, `2027-03-01`, gets a date field.

To take a property off, press the **×** at the end of its row.

## Tag words in the text

`#pump` anywhere in the text is a tag as well. Views and the [[guides/see-results/search-a-hub|search]] count it with the ones above the title.

## What the file holds

The properties are the first lines of the file, between two rows of dashes:

```markdown
---
kind: experiment
status: done
project: tank-level
tags: [pump]
supply: 24 V
---

# Pump check
```

You can type them there yourself with {menu}`View > Edit source`, or have a script write them. [[reference/note-syntax#properties|Note syntax]] has the rules for names and values.

## Tips

- Agree on a few values for `status` and use them in every note. A [[guides/see-results/use-views|board]] makes one column for each value, so *done* and *finished* would stand apart.
- On a board you don't need to open the note: drag its card to another column and Malachite changes the property.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The properties can't be changed | The note is [[guides/organise/seal-a-note\|sealed]], or it belongs to an example. Copy the example to change it. |
| A view doesn't show the note | The view filters by another value. Look at the chips above the view. |
| A timeline leaves the note out | Its date isn't written as `YYYY-MM-DD`. |

## See also

- **Topics:** [[guides/see-results/use-views|Use views]], [[guides/see-results/search-a-hub|Search a hub]]
- **Reference:** [[reference/note-syntax|Note syntax]], [[reference/formats|File formats]]
