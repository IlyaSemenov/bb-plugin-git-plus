import { logPageSize } from "../../contracts/log"

/** The start of a page and the selected row on that page, both zero-based. */
export interface LogCursor {
  skip: number
  index: number
}

/** Returns the cursor position for `key`, crossing page boundaries with the arrow keys, or null for a key the list leaves alone. */
export function moveLogCursor(
  cursor: LogCursor,
  key: string,
  count: number,
  hasMore: boolean,
): LogCursor | null {
  const { skip, index } = cursor
  if (key === "Home") return { skip: 0, index: 0 }
  if (!count) return null
  if (key === "End") return { skip, index: count - 1 }
  if (key === "ArrowUp") {
    if (index > 0) return { skip, index: index - 1 }
    return skip ? { skip: skip - logPageSize, index: logPageSize - 1 } : cursor
  }
  if (key === "ArrowDown") {
    if (index + 1 < count) return { skip, index: index + 1 }
    return hasMore ? { skip: skip + logPageSize, index: 0 } : cursor
  }
  return null
}
