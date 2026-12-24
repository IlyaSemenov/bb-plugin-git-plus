# Showing a file moved in the working tree as renamed

`git status` does not consider untracked files when it looks for renames, so a file moved in the working tree usually appears as a deleted and an untracked one until it is staged.

## Chosen design

Unstaged shows such a file as one renamed file, and Enter stages both of its paths.
A button at the end of the Unstaged header, or <kbd>R</kbd>, turns this off, and the two paths then show separately, as `git status` lists them.
The browser keeps the choice with the view preferences.

- When the status lists both deleted and untracked files, the host copies the index to a temporary directory, marks the untracked files in the copy with `git add --intent-to-add`, and reads `git status` with it.
  git pairs the files by its own rules and the user's rename settings, so Unstaged usually shows the renames that Staged does after staging.
- The host takes only the renames from that second status, and shows the files separately when it fails.
- The search runs with the user's hooks and external filters turned off, since `git add` runs the `post-index-change` hook even on a copy of the index, and git passes each new file through its clean filter to compare it.
  The `core.fsmonitor` program stays on, since every `git status` runs it anyway.
  Without its filter, a moved file that Staged shows as renamed can show separately in Unstaged, such as one in Git LFS.
- Only the read of the lists looks for renames.
  A diff, an expansion of a diff, and a move send the pairs that the list shows, and the host applies each pair while its original path is still deleted and its new path untracked.
  Moving through the list therefore does not repeat the search, and Enter does not stage a deletion that the row does not show.
- The diff of such a rename compares the original in the index with the working file by name, as `git diff :0:old -- new`, which needs no copy of the index.

When there are untracked files to compare with the deleted ones, each read of the lists costs a copy of the index and four more git commands.
On a Mac with an SSD, with 20 moved files, they added about 35 ms in a repository of 200 files and 70 ms in one of 20,000.
Turned off, or without such files, it runs no extra command.
The host looks for no renames above 2000 untracked files, since the time of `git add` with a list of paths grows with the square of their number, and leaves out each file above 1 MiB, since git reads every new file whole on each search.

A deleted file and a similar new one that is not its replacement show as a rename too, as in Staged, and can be staged separately only with the pairing off.

A rename that git lists by itself, after the user ran `git add --intent-to-add`, stays one with the pairing off.

## Alternatives

- **Listing the files separately by default**, as `git status` does.
  It costs nothing and lets the user stage each file alone, but the edits of a moved file are lost in the diff of a whole new file, which is when a review needs them.
- **The button on the bar of the diff**, beside the other toggles.
  It keeps the toggles together, but this one changes the list rather than the diff, and the bar's buttons are hidden while the commit panel is open.
- **A setting in Settings → Plugins.**
  It takes no room in the tab, but the user would have to leave the review to stage one of the two paths.
- **`git add --intent-to-add` in the repository's own index.**
  It needs no copy, and `git status` in a terminal then shows the rename too, but it changes the index without the user's request and takes the lock that an agent's git commands need.
- **Pairing in the plugin**, by equal hashes or a similarity of its own.
  Equal hashes are cheap to compare but miss a file that was moved and edited, and a similarity of its own would show other renames in Unstaged than git shows in Staged.
- **Looking for the renames again on each request**, with only the choice of the mode sent.
  The requests stay small, but every step through the list repeats the search, and a pair that appears or vanishes between the list and Enter stages other paths than the row shows.
