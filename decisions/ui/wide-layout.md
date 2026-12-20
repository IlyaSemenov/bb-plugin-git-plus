# Laying out a wide tab

A tab much wider than high, such as bb's side panel in full screen, shows the lists stacked on the left of the diff rather than side by side above it, so that the diff does not share its height with the lists.

## Chosen design

- The tab picks the wide layout when its width is at least 1.25 times its height, and the tall one otherwise.
- <kbd>F</kbd> in the tab, or the layout toggle on the bar, switches to the other layout until another layout fits the tab, such as when the panel enters or leaves full screen; the choice stays discarded when the tab returns to its earlier shape.
- Full screen is bb's own panel command, which the user binds to a key in bb; the plugin cannot run it, since the SDK's panel controller offers no full screen.
- Switching layouts changes the grid tracks while keeping the lists and the diff mounted, preserving focus and scroll positions where the new sizes allow.
  Unstaged and Staged share a grid of their own, as do the commit history and the commit's files, so the outer grid can place either pair in the same space.

## Alternatives

- **A full-screen overlay of the plugin's own**, opened with <kbd>F</kbd>, as a modal `<dialog>` or a fixed element in a portal.
  It needs no shortcut of bb, but a modal dialog would cover bb's toasts and tooltips, which report failed moves and name the keys, and a portal fights bb's stacking and focus, such as <kbd>Esc</kbd> to the composer.
- **A layout that only <kbd>F</kbd> picks**, kept as a preference.
  It never surprises with a switch, but needs a key press each time the panel enters or leaves full screen.
