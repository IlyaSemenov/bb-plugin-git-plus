import { experimental_Icon as Icon } from "@get-bb/plugin-sdk/app"

import { logKey } from "../keys"
import { commitKey, toShortcutTitle } from "../shortcuts"
import type { View } from "../view"
import { WithTooltip } from "../with-tooltip"

// Styled as the diff view's toggles: only the selected view has a background.
const segmentClass =
  "flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground enabled:hover:bg-state-hover aria-pressed:bg-state-hover aria-pressed:text-foreground disabled:cursor-default disabled:not-aria-pressed:opacity-50"

/** Selects a view or returns focus to the current view. */
export function ViewSwitch({
  view,
  canOpenCommit,
  isCommitting,
  onSelect,
}: {
  view: View
  canOpenCommit: boolean
  isCommitting: boolean
  onSelect(view: View): void
}) {
  const isCommitOpen = view === "commit"
  const logKeyLabel = logKey.toUpperCase()
  const changesKey = isCommitOpen ? "Esc" : view === "log" ? `Esc, ${logKeyLabel}` : null
  return (
    <div
      role="group"
      aria-label="View"
      // Keep the segments together when the sync counts leave too little room on the first line.
      className="ml-auto flex shrink-0 gap-1 select-none"
      onMouseDown={event => event.preventDefault()}
    >
      <WithTooltip text={changesKey ? toShortcutTitle("Show changes", changesKey) : "Show changes"}>
        <button
          type="button"
          tabIndex={-1}
          aria-pressed={view === "changes"}
          aria-keyshortcuts={
            isCommitOpen ? "Escape" : view === "log" ? `Escape ${logKeyLabel}` : undefined
          }
          disabled={isCommitting}
          onClick={() => onSelect("changes")}
          className={segmentClass}
        >
          <Icon name="git-plus/changes" className="size-3.5" aria-hidden />
          Changes
        </button>
      </WithTooltip>
      <WithTooltip
        text={
          isCommitOpen
            ? "Focus commit subject"
            : toShortcutTitle("Open commit panel", commitKey.label)
        }
      >
        <button
          type="button"
          tabIndex={-1}
          aria-pressed={isCommitOpen}
          aria-keyshortcuts={isCommitOpen ? undefined : commitKey.ariaKeyshortcuts}
          disabled={isCommitting || (!isCommitOpen && !canOpenCommit)}
          onClick={() => onSelect("commit")}
          className={segmentClass}
        >
          <Icon name="git-plus/commit" className="size-3.5" aria-hidden />
          Commit
        </button>
      </WithTooltip>
      <WithTooltip
        text={
          view === "changes"
            ? toShortcutTitle("Show commit history", logKeyLabel)
            : "Show commit history"
        }
      >
        <button
          type="button"
          tabIndex={-1}
          aria-pressed={view === "log"}
          aria-keyshortcuts={view === "changes" ? logKeyLabel : undefined}
          disabled={isCommitting}
          onClick={() => onSelect("log")}
          className={segmentClass}
        >
          <Icon name="git-plus/log" className="size-3.5" aria-hidden />
          Log
        </button>
      </WithTooltip>
    </div>
  )
}
