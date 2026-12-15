import { experimental_Icon as Icon } from "@get-bb/plugin-sdk/app"

import { updateSyncState, useSyncState } from "./store"

/** A failed cancellation or the last failed command's output below the top bar. */
export function SyncAlerts({ environmentId }: { environmentId: string }) {
  const { notice, error } = useSyncState(environmentId)
  return (
    <>
      {notice && "text" in notice && (
        <div role="alert" className="border-b border-border px-3 py-2 text-xs text-destructive">
          {notice.text}
        </div>
      )}
      {error !== null && (
        <section
          role="alert"
          className="flex max-h-40 min-h-0 flex-col gap-1 border-b border-border px-3 py-2 text-xs"
        >
          <div className="flex items-center gap-1 font-medium text-destructive">
            <Icon name="AlertTriangle" className="size-3.5 shrink-0" aria-hidden />
            <span className="flex-1">
              git {error.command} {error.isOutcomeUnknown ? "outcome unknown" : "failed"}
            </span>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Dismiss"
              onMouseDown={event => event.preventDefault()}
              onClick={() => updateSyncState(environmentId, () => ({ error: null }))}
              className="flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-state-hover"
            >
              <Icon name="X" className="size-3.5" aria-hidden />
            </button>
          </div>
          <pre className="min-h-0 overflow-auto font-mono leading-snug whitespace-pre-wrap">
            {error.message}
          </pre>
        </section>
      )}
    </>
  )
}
