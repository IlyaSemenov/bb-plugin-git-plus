# Reviewing commit history

## Chosen design

Log lists the commits reachable from HEAD in `git log` order, including commits brought in by merges.
Each diff compares the selected commit with its first parent, showing what a merge brought into the branch.
A commit with no visible parent, including a shallow boundary, shows its whole tree as additions.

Log shows author timestamps in the viewer's time zone so commits made on machines in different zones share one clock.

Each page requests 100 commits and one extra to tell whether another page follows.
Every page starts from the same commit hash and skips the preceding entries.
A change of HEAD starts a fresh list at the new tip.

## Alternatives

- **Following only the first parent** makes the branch's main line easier to scan but hides the individual changes brought in by a merge.
- **A combined merge diff** highlights files changed relative to every parent but can show nothing for a merge that brought in many files.
- **A single request for the entire history** makes scrolling back immediate after loading, but delays the first diff and can exceed the host's response limit.
  Paging bounds the response at the cost of walking the skipped history again for each older page.
- **Showing each author's local time with its UTC offset** preserves the time the author saw but leaves the reader to convert times when comparing commits.
