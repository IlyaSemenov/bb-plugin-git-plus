import { useEffect } from "react"

import { createKeyedStore, useKeyedState } from "./keyed-store"
import type { LogCursor } from "./log/cursor"

/** The view selected on the top bar. */
export type View = "changes" | "commit" | "log"

interface ViewState {
  view: View
  /** The position in the history of a particular tip, or null to start at the top. */
  logCursor: (LogCursor & { tip: string }) | null
}

/** Each thread and environment keeps its view while bb shows another tab. */
const viewStore = createKeyedStore<ViewState>(() => ({ view: "changes", logCursor: null }))

/** Selects a view and clears the history position on leaving Log. */
export function showView(reviewKey: string, view: View) {
  viewStore.update(reviewKey, current => (current.view === view ? {} : { view, logCursor: null }))
}

/** Returns the view and history position retained for this review. */
export const getViewState = viewStore.get

/** Remembers the selected row together with the tip that defines the page order. */
export function selectLogCommit(reviewKey: string, tip: string, cursor: LogCursor) {
  viewStore.update(reviewKey, () => ({ logCursor: { tip, ...cursor } }))
}

/** Returns the saved position for this tip, or the first row of the first page. */
export function resolveLogCursor(saved: ViewState["logCursor"], tip: string | null): LogCursor {
  return saved?.tip === tip ? saved : { skip: 0, index: 0 }
}

/** Returns the view and Log cursor, retaining the saved position while the tip loads (undefined) and clearing it when the tip changes. */
export function useView(reviewKey: string, tip: string | null | undefined) {
  const { view, logCursor } = useKeyedState(viewStore, reviewKey)
  useEffect(() => {
    if (tip !== undefined && logCursor && logCursor.tip !== tip) {
      viewStore.update(reviewKey, () => ({ logCursor: null }))
    }
  }, [reviewKey, tip, logCursor])
  return { view, cursor: resolveLogCursor(logCursor, tip ?? null) }
}
