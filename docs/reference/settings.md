# Settings

Open with {menu}`File > Settings…`, the rail or {kbd}`Ctrl ,`. The pages:

| Page | Holds | Applies to |
| --- | --- | --- |
| **General** | Theme, interface scale, what a click on another app's file does, how another app opens, how long the previous app runs | Every app |
| **Malachite** | How notes open, where cells run, new hubs' folder, note text size, margin, Files | Malachite |
| **Editor** | Code colours, font, size, tabs, wrapping, completion, lint, preview tabs, keys (Standard, Vim, Helix) | Every app with an editor |
| **Hub** | The open hub's name, author, history, folder, packages and reader. With no hub open: **Connect to a hub…** | The hub |
| **Shortcuts** | Every key | |

Settings are kept in Paperboat's `settings.json`, so every window has them, and a change shows at once. A guest in a shared hub keeps theirs in the browser and has no **Hub** page.

With Vim or Helix keys, the mode and the `:` line show under the text, `:w` saves, and Malachite's own keys still work.

## Malachite's settings

```reference settings
```

The **Malachite** page also shows that a note opens in Blocks, that its lines wrap, and that cells run in the note's folder. These are not settings.

A note's text size changes with {kbd}`Ctrl =`, {kbd}`Ctrl -` and {kbd}`Ctrl 0`, from 80 % to 160 %. It changes only the note.

## See also

- [[reference/hub-settings|Hub settings]]
- [Settings in the Paperboat guide](pb:paperboat/reference/settings)
