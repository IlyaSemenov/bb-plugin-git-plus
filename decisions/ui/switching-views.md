# Switching views

## Chosen design

Changes, Commit, and Log share a segmented control on the right of the top bar.
The selected segment identifies the current view, and each segment selects its view directly.
The control wraps as a unit when it does not fit beside Fetch, Pull, and Push.

As with the diff view's toggles, only the selected segment has a background, and the control has no frame, so that it weighs no more than the sync buttons beside it.
Each segment shows an icon before its label, as the sync buttons do; the plugin draws the three icons as one set, since bb has none for a commit or a history.

## Alternatives

- **A Commit button below Staged that turns into Cancel** puts the action next to the files it commits in the tall layout.
  In the wide layout the same button sits above the diff, away from Staged, and Cancel gives no indication that the draft survives.
  Log would need a separate control.
- **A framed control**, with a border and a background around the segments, sets the views apart from the sync commands as one choice of three.
  It draws more attention than any other control of the tab, while the selected segment and the place at the opposite end of the bar already tell the views from the commands.
