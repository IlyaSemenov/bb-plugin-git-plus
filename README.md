# Git Plus for bb

Git Plus is a keyboard-first Git client for [bb](https://getbb.app), an agentic IDE for running coding agents.
Review your agent's changes as it works, right alongside the conversation: stage what you approve with a keypress, see what still needs review, and commit and push without leaving the thread.

![Git Plus beside a thread: the top bar above the Unstaged and Staged lists and the diff of the selected file](screenshots/changes.png)

Staged means approved, and Unstaged shows what is left to review.
Unlike marking a file as viewed, staging keeps a copy of the file as you staged it: when the agent edits it again, Unstaged shows only what changed since then.
When something needs work, ask the agent to fix it, and review the updated diff.
Ask the agent not to stage or commit on its own, or its changes skip your review.

## Install

```sh
bb plugin install git-plus
```

Or install it from its page on the [bb plugin marketplace](https://getbb.app/marketplace/git-plus).

Git Plus requires bb 0.51 or newer.
It works with threads on remote machines too: Git runs on the machine that holds the thread's workspace.

## Usage

Press <kbd>⌘G</kbd> (<kbd>Ctrl+G</kbd> on Windows and Linux) in a thread to open the Git tab of its side panel, or click its icon in the tab strip.
If the tab is open, the shortcut focuses Git Plus.
If Git Plus already has focus, it closes the side panel.
The tab appears in every thread whose workspace is a Git repository.
To use another shortcut, rebind "Toggle Git" in Settings → Keyboard.

In Changes, with the lists above the diff, the tab has these parts:

- **Top bar**: [Fetch, Pull, and Push](#fetch-pull-and-push) on the left, and a switch between Changes, [Commit](#commit), and [Log](#log) on the right.
  Pull shows how many commits the branch is behind its upstream, and Push how many it is ahead, as Git last saw the upstream.
- **Unstaged**, below the top bar on the left: the changes in the working tree, including untracked files.
- **Staged**, beside it on the right: the changes in the index.
- **Bar** between the lists and the diff: buttons for the diff view and the layout.
- **Diff**, bottom: the changes of the highlighted files and directories, each file under its path; click the path to open the file in a tab.

Drag a border between the parts to resize them, or double-click it to restore their sizes.
With the lists above the diff, the bar is the border between them and the diff.
In a wide tab, such as bb's side panel in full screen, Unstaged stacks above Staged on the left, and the bar and the diff take the rest of the width.
bb's full-screen panel has no shortcut by default: bind one in Settings → Keyboard, such as <kbd>⌥F</kbd> (<kbd>Alt+F</kbd> on Windows and Linux).

The lists and the diff follow the workspace as files change.
bb does not watch some paths, such as `node_modules/` and `.cache/`: an edit of a tracked file there shows when the tab opens or something else changes.
Turn on periodic refresh in [Settings](#settings) to check for such edits every 10 seconds.
A partly staged file appears in both lists, and each list shows its own part of the change.

A file that the agent moved or renamed appears in Unstaged as one renamed file, and its diff shows only the edits.
To review or stage the old and new paths separately, press <kbd>R</kbd> or click the button beside Unstaged.

Select several entries to review or move them together.
<kbd>Shift</kbd> with <kbd>↑</kbd> <kbd>↓</kbd> <kbd>Home</kbd> <kbd>End</kbd> or a click selects a range, <kbd>⌘</kbd>-click (<kbd>Ctrl</kbd>-click on Windows and Linux) adds or removes an entry, and <kbd>⌘A</kbd> (<kbd>Ctrl+A</kbd>) selects the whole list.
A selected directory includes all changes inside it.

In Unstaged or Staged:

- <kbd>Tab</kbd> moves the focus between Unstaged and Staged.
- <kbd>Enter</kbd> stages the selected files and directories in Unstaged, or unstages them in Staged; a double click on a file does the same for that file alone.
  Unstaging a deleted file that a directory replaced also unstages that directory's staged files.
- <kbd>Shift+Enter</kbd> does the same for all changes on its side, including any that appeared after the list last updated.
- With one file alone selected, <kbd>O</kbd> opens it in a tab as it is in the working tree, not as staged.
- <kbd>⌘C</kbd> (<kbd>Ctrl+C</kbd> on Windows and Linux) copies the paths of the selected files, or of the directories when only directories are selected.
- <kbd>Esc</kbd> moves the focus to the thread's message box.

These keys also work after a click in the diff and, except for <kbd>R</kbd>, in [Log](#log):

- <kbd>L</kbd> switches between Changes and Log.
- <kbd>⌘Enter</kbd> (<kbd>Ctrl+Enter</kbd> on Windows and Linux) opens the [commit panel](#commit).
- <kbd>W</kbd>, <kbd>U</kbd>, and <kbd>N</kbd> toggle line wrapping, the side-by-side view, and line numbers of the diff.
- <kbd>-</kbd> and <kbd>=</kbd> make the diff's text smaller and larger, and <kbd>0</kbd> restores its size.
- <kbd>R</kbd> toggles between showing moved files as renamed and listing their old and new paths separately.
- <kbd>F</kbd> switches between the lists above the diff and the lists beside it, until the tab turns from narrow to wide or back, such as when bb's panel enters or leaves full screen.
- <kbd>Space</kbd> and <kbd>Page Down</kbd> scroll the diff down by a page, <kbd>Shift+Space</kbd> and <kbd>Page Up</kbd> up.

If a file's diff is large or contains very long lines, it appears as plain text.
You can't view it side by side, show line numbers or expand unmodified lines unless you choose Render anyway, which can make the panel slow to respond.

## Commit

Press <kbd>⌘Enter</kbd> or choose Commit on the top bar to open the commit panel in place of the diff.
Write the subject and press <kbd>Enter</kbd> to commit, or press <kbd>Tab</kbd> to write a description too and commit with <kbd>⌘Enter</kbd> (<kbd>Ctrl+Enter</kbd> on Windows and Linux).
To return to the diff, choose Changes or press <kbd>Esc</kbd>.
Each thread keeps its draft when you switch views or reload bb.

Turn on **Amend last commit** to replace the last commit with the staged changes and the message; with an empty message, it fills in the last commit's message, so you can amend the message alone with nothing staged.

The repository's hooks run as they do for `git commit` in a terminal.
If the panel loses contact with bb while committing, check the repository before you try again: the commit may have been made.

## Log

Choose Log on the top bar or press <kbd>L</kbd> in Changes to review the current branch's history, including commits brought in by merges.
Times are shown in your local time zone.
Click a commit or press <kbd>↑</kbd> or <kbd>↓</kbd> to see its diff.
For a merge, the diff shows what changed since its first parent.

To review a part of a large commit, press <kbd>Tab</kbd> to move to Files and select files and directories as in Changes.
Select All files at the top of the tree to see the whole commit again.

Use Older and Newer to move a page at a time, or press <kbd>Home</kbd> in the history to return to the latest commit.
Press <kbd>⌘C</kbd> (<kbd>Ctrl+C</kbd> on Windows and Linux) to copy the full SHA of the selected commit; in Files, it copies paths as in Changes.
Press <kbd>Esc</kbd> to return to Changes.

## Fetch, pull, and push

Click Fetch, Pull, or Push on the top bar to run `git fetch`, `git pull`, or `git push` in the workspace, as you would in a terminal: the repository's Git configuration decides what they do, such as whether Pull rebases.
Pull and Push ask for confirmation in a dialog with these options:

- To pull a branch that diverged from its upstream, choose Merge or Rebase in the Pull dialog.
  The dialog opens with the choice that you last confirmed for the workspace.
- To replace the remote branch with a rewritten one, such as after an amend or a rebase, check Force with lease in the Push dialog.
  The option starts unchecked each time.
- To push the branch to a particular remote, choose it under To in the Push dialog.
  Check Set upstream as well to make that remote branch the upstream of yours.

Git cannot ask for a password or a passphrase here: set up a credential helper or an SSH agent on the machine of the workspace.

## Settings

In Settings → Plugins → Git Plus, turn on **Refresh every 10 seconds while the tab shows** to pick up edits under paths that bb does not watch, at the cost of running git every 10 seconds even when nothing changed.
