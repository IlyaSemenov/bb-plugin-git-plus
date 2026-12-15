// The notices that the bars show for a while after an action, such as "Committed".

import { useEffect, useRef } from "react"

/** The default time in milliseconds that a bar shows a notice. */
const defaultNoticeMs = 6000

/**
 * Calls `clear` with `notice` after `durationMs` milliseconds.
 * A new notice object or a change in duration restarts the timer.
 */
export function useNoticeExpiry<Notice extends object>(
  notice: Notice | null,
  clear: (notice: Notice) => void,
  durationMs = defaultNoticeMs,
) {
  // The latest `clear`, which callers create on each render, so that rendering again does not restart the timer.
  const clearRef = useRef(clear)
  useEffect(() => {
    clearRef.current = clear
  })
  useEffect(() => {
    if (notice === null) return
    const timer = setTimeout(() => clearRef.current(notice), durationMs)
    return () => clearTimeout(timer)
  }, [notice, durationMs])
}
