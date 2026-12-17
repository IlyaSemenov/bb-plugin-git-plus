// Keeps bb's syntax highlighting and per-line controls within a single file's rendering budget.

// Lines cost gutter and code elements even for blank lines, and minified code can pack many tokens into a single line.
const maxHighlightLines = 1500
const maxHighlightLength = 64 * 1024
const maxHighlightLineLength = 4096

/** The line count for estimating the height of a highlighted patch, or the plain text blocks of a large patch. */
type PatchRendering =
  | { kind: "highlighted"; lines: number }
  | { kind: "plain"; blocks: { text: string; lines: number }[] }

/**
 * Chooses how to show a patch, counting the git headers too.
 * Plain blocks preserve whole lines so scrolling and copying never introduce breaks into a long line.
 */
export function toPatchRendering(patch: string): PatchRendering {
  let hasLongLine = false
  let start = 0
  let blockLines = 0
  const blocks = []
  // Scan without splitting the whole string into potentially millions of short lines.
  for (let offset = 0; offset < patch.length;) {
    const newline = patch.indexOf("\n", offset)
    const end = newline === -1 ? patch.length : newline + 1
    if (end - offset > maxHighlightLineLength) hasLongLine = true
    if (blockLines > 0 && (blockLines >= maxHighlightLines || end - start > maxHighlightLength)) {
      blocks.push({ text: patch.slice(start, offset), lines: blockLines })
      start = offset
      blockLines = 0
    }
    blockLines++
    offset = end
  }
  if (!hasLongLine && blocks.length === 0) return { kind: "highlighted", lines: blockLines }
  blocks.push({ text: patch.slice(start), lines: blockLines })
  return { kind: "plain", blocks }
}
