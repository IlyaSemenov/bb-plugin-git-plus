# Browsing the files of a commit

## Chosen design

Log shows Files, the tree of the files that the selected commit changed, beside the commit history, in the place that Staged takes beside Unstaged in Changes.
In the tall layout the history and Files stand side by side above the diff, and the history takes 60% of the width by default, since its subjects need more width than file names.
In the wide layout the history stacks above Files, left of the diff, and takes half of the height by default.
Each layout keeps its share separately, since the two shares divide different axes.
Tab moves the focus between them, as between Unstaged and Staged, and the diff shows the selection of Files.

The tree opens with a root row, All files, which stands for the whole commit and is selected whenever another commit is selected, since the paths selected in one commit may not exist in the next.
The diff requests the selected paths of the commit, or `"all"` for the root row, so that the diff of the root row needs no list of paths and does not wait for the tree.

Changes has no root row.
There the review goes file by file from the first file, and a root row would let an accidental Enter stage every change on the side, which merges unreviewed edits of a partly staged file into its staged copy; ⌘A and Shift+Enter already select and move the whole side.

## Alternatives

- **Files left of the history** keeps the history in its place, but reads from the file to the commit, against the order in which they narrow the diff.
- **Files left of the diff**, below the history, keeps the history at full width, but takes the width of the diff, which a side-by-side diff needs most.
- **Three columns in the wide layout**, history, Files, and the diff, read from left to right in the order of the hierarchy, but narrow the diff and lay out Log unlike Changes.
- **Files in place of the history**, opened with Enter on a commit and closed with Esc, gives the tree the whole width, but hides the history, so that moving to the next commit takes two key presses and the tree of each commit is seen only after it opens.
- **Keeping the selected paths across commits** helps to follow one file through history, but shows an empty diff for a commit that did not change the selected paths, until the user selects again.
