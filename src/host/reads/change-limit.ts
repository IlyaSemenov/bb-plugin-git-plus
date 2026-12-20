// Bounds a list of changes by the bytes of JSON that a response carries.

import type { Change } from "../../contracts/changes"

/** Keeps the leading `changes` that fit `maxJsonBytes` of JSON, counting a separator after each; the result is `truncated` when it drops any. */
export function limitChanges(changes: Change[], maxJsonBytes: number) {
  let bytes = 0
  const index = changes.findIndex(
    change => (bytes += Buffer.byteLength(JSON.stringify(change)) + 1) > maxJsonBytes,
  )
  return index === -1
    ? { changes, truncated: false }
    : { changes: changes.slice(0, index), truncated: true }
}
