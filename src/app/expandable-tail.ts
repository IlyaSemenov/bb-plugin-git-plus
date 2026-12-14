// Decides whether to replay a click on the separator after the last hunk.

/** Whether at least two lines follow line `after` in the loaded file, including an unterminated last line. */
export function hasExpandableTail(content: string, after: number) {
  let offset = -1
  for (let line = 0; line <= after; line++) {
    offset = content.indexOf("\n", offset + 1)
    if (offset === -1) return false
  }
  return offset + 1 < content.length
}
