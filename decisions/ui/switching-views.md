# Switching views

## Chosen design

Changes, Commit, and Log share a segmented control on the right of the top bar.
The selected segment identifies the current view, and each segment selects its view directly.
The control wraps as a unit when it does not fit beside Fetch, Pull, and Push.

## Alternatives

- **A Commit button below Staged that turns into Cancel** puts the action next to the files it commits in the tall layout.
  In the wide layout the same button sits above the diff, away from Staged, and Cancel gives no indication that the draft survives.
  Log would need a separate control.
