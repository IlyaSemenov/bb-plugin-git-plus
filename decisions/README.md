# Decisions

## Commit

- [Committing with git on the host](commit/host-commit.md): `git commit` of the index through the plugin's host entry, rather than bb's `environments.commit`, which stages everything first.
- [Keeping commit drafts in the browser](commit/draft-storage.md): the browser's local storage, one key for each thread and environment, rather than memory alone or the plugin's storage on the bb server.

## Log

- [Reviewing commit history](log/history.md) follows all parents in the log and shows each merge against its first parent.
- [Browsing the files of a commit](log/commit-files.md): a tree of the commit's files beside the history, with a root row for the whole commit, rather than beside the diff or in place of the history; Changes has no root row.

## Preferences

- [Keeping the view preferences in the browser](preferences/browser-storage.md): the browser's local storage, shared by every Git tab, rather than the plugin's storage on the bb server.

## Preview

- [Checking the working files that Open needs](preview/working-file-checks.md): resolving every path of a response as bb's preview does, rather than only the paths that the status suggests may lack a file.

## Refresh

- [Live refresh from bb's workspace events](refresh/live-refresh.md): bb's events, with an optional periodic refresh for paths its watcher skips, rather than a watcher of the plugin's own.

## Staging

- [Moving changes with single git commands](staging/single-git-commands.md): `git update-index` on the literal paths to stage and `git reset` to unstage, as a terminal would, rather than a locked copy of the index.
- [Showing a file moved in the working tree as renamed](staging/unstaged-renames.md): pairs that git finds in a temporary copy of the index, with a button in the Unstaged header to turn them off, rather than a deleted and an untracked file, or `git add --intent-to-add` in the repository's own index.

## Sync

- [Fetching, pulling, and pushing with plain git commands](sync/plain-git-commands.md): `git fetch`, `git pull`, and `git push` with no arguments unless the user chooses an option, as in a terminal, rather than arguments or a stash of the plugin's own that make them succeed more often.

## UI

- [Ordering the changes](ui/change-order.md): the lists' tree order, directories first, for the diffs too, rather than the order of `git status`.
- [Rendering large diffs](ui/large-diffs.md) keeps viewers near the visible part of the pane and shows large individual patches as plain text.
- [Showing the original path of a renamed or copied file](ui/original-path.md): a line of its own under the path in the header of the file's diff, rather than after the file's name in the list, or above or beside the path in the header.
- [Expanding the unmodified lines of a diff](ui/diff-expansion.md): loading the whole file on a click on a separator or on "Show remaining lines", rather than with every diff or through a button in the header.
- [Sizing the diff's text](ui/diff-font-size.md): bb's diff renderer's own CSS custom properties, which the SDK does not offer, rather than no zoom or a zoom of the whole pane.
- [Laying out a wide tab](ui/wide-layout.md): the lists beside the diff when the tab is wide, such as bb's full-screen panel, with <kbd>F</kbd> to switch, rather than a full-screen overlay of the plugin's own.
- [Showing bb's tooltips](ui/bb-tooltips.md): bb's tooltip component, vendored from its plugin registry, rather than the browser's `title` tooltips or a tooltip of the plugin's own.
- [Canceling a sync command](ui/cancel-sync.md) with a second click on its button keeps the top bar compact and the buttons in place.
- [Showing sync results](ui/sync-feedback.md) uses a brief checkmark on the button for success and no message for cancellation.
- [Switching views](ui/switching-views.md) with a segmented control on the top bar shows which view is active.

## Writing a decision

- Write each decision in a file of its own under its topic directory, such as `decisions/git/`, and list it in that topic's section of this index, above this one; add a topic only when none fits.
- Write in it the chosen design, the alternatives it weighs, and their costs.
- Mention another project only when its design is an alternative that the decision weighs.
- Add readable code examples where they make the designs easier to compare.
- In a comment beside the code of a decision, state its reason in one clause; do not link the decision from the code.
