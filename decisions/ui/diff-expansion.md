# Expanding the unmodified lines of a diff

A click on a separator such as "20 unmodified lines" or on "Show remaining lines" after the last change expands the hidden lines, if any.
The first click loads the whole file.

bb's diff can expand unmodified lines only with the whole text of both sides of the file, in `experimental_fullFileContents`, and the SDK does not tell when the user clicks a separator.

## Chosen design

- Git Sieve initially loads just the patch.
  It finds bb's separators by the `data-separator` attribute in the shadow root of bb's renderer.
  It underlines a separator under the pointer, as bb does once it can expand it.
- If bb still shows a separator after rendering the texts, Git Sieve replays the click to expand the lines.
- The patch gives the lines before and between hunks but no file length.
  Git Sieve overrides `diff.context` with three lines so the host knows how much context git tried to include.
  Fewer trailing context lines or a missing final newline prove that the patch reaches the end.
- With three newline-terminated lines of trailing context, Git Sieve offers "Show remaining lines" and sends the last line number shown on the new side with the patch.
  When the texts arrive, that number tells whether to replay the click on bb's `data-separator-last` inside `diffs-container`.
  If the file ends there, nothing remains to expand.
  bb shows a single remaining line directly, so Git Sieve replays the click only for two or more remaining lines.
- The host takes both texts from one `git diff` of the whole file, so that they match the patch, as bb requires, whatever the line endings, the filters, or a rename.
- The texts and the patch refresh apart, so the diff takes the texts only when the `index` line of both `git diff` outputs is the same: bb checks only the lines of the hunks, and can fail on texts with lines added after the last one.

The attributes and the `diffs-container` element are internals of bb's renderer, so a release of bb that changes them can break the clicks or the underline.

## Alternatives

- **Following `diff.context`** respects the user's Git settings.
  The host would need to read the setting separately, and with zero context even a change on the last line could appear to hide more lines.
- **Counting lines in the old blob** gives an exact count without sending the texts.
  It runs another `git cat-file` and reads the whole blob for each modified text file on each diff request, including files out of view in a selected directory.
- **Showing only the separators that bb draws from the patch.**
  This avoids offering to expand a file that already shows its last line.
  It hides any remaining lines until another separator is clicked.
  A change near the start can leave no separator to click.
- **Loading the texts with every diff.**
  It relies on nothing internal, and expands at once, the end of the file included.
  But each move through the lists and each edit of an agent would then send whole files, which is slow over a remote connection, and bb would highlight the whole files rather than their changes.
- **A button in the file's header** that loads the texts.
  It relies on nothing internal, loads on demand, and works for a file without separators too, but takes a second click to expand, and a click on a separator does nothing before it.
- **Reading each side on its own**, such as with `git cat-file` and from the working tree.
  It needs no parsing of a diff, but the working file differs from what git compares when git converts its line endings or filters it.
