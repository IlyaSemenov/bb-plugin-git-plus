# Rendering large diffs

The host limits the number of files and the size of the response.
Even within those limits, a directory or a commit can contain tens of thousands of lines, with many HTML elements per line in bb's diff viewer.

## Chosen design

- Pause observation and queries while the tab is hidden.
  Keep the mounted content so showing the tab again preserves expanded lines and the scroll position.
- Keep the file headers in tree order and mount each viewer within 400 pixels of the scroll pane, so the next file can render before it enters view.
  Estimate its height from the patch line count and reserve the last measured height while the viewer is away or waiting for highlighting.
  The scrollbar can shift as the actual heights become known, especially with wrapping.
  Unmounting the viewer loses its selection and expanded lines.
- Use bb's viewer for patches of up to 1,500 lines, 65,536 UTF-16 code units in total and 4,096 per line, including headers and line endings.
  These are heuristics for the cost of line controls, highlighting and minified code.
  The SDK takes a whole patch and offers no way to render a range of its lines.
- Show larger patches as unified text in blocks near the viewport.
  A line too long for a block gets a block of its own to keep the patch intact.
  This gives up highlighting, split view, line numbers, context expansion and bb's Add to chat action for those patches.
- Offer Render anyway in a bar above the plain text, styled like bb's separator of unmodified lines, which shows that patch in bb's viewer.
  The choice lasts while the file stays in the diff, across refreshes of its patch.

## Alternatives

- **Unmount every viewer while the tab is hidden.**
  This frees the memory of the few remaining viewers, but collapses expanded lines and can move the reader back to the top on reopening.
- **Render each file once as it comes into view.**
  This preserves expansion when scrolling back, but a full pass over the selection keeps every viewer in memory.
- **Limit only the number of mounted files.**
  A single minified bundle or a generated file with many short lines can still stall the renderer.
- **Split patches into smaller patches for bb's viewer.**
  This keeps highlighting but requires rewriting hunk ranges and preserving the pairing of deletions and additions, line numbers and context expansion across boundaries.
- **Lower the host's response limit.**
  Smaller responses help remote connections but omit changes from review and still allow many elements per byte.
