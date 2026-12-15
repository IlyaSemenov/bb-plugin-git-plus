import { commitKey, toShortcutTitle } from "../shortcuts"
import { WithTooltip } from "../with-tooltip"

const segmentClass =
  "cursor-pointer rounded px-2 py-0.5 text-xs text-muted-foreground enabled:not-aria-pressed:hover:bg-state-hover aria-pressed:bg-state-active aria-pressed:text-foreground disabled:cursor-default disabled:not-aria-pressed:opacity-50"

/** Switches between the diff and the commit panel while keeping both file lists visible. */
export function ViewSwitch({
  isCommitOpen,
  canOpenCommit,
  isCommitting,
  onChanges,
  onCommit,
}: {
  isCommitOpen: boolean
  canOpenCommit: boolean
  isCommitting: boolean
  onChanges(): void
  onCommit(): void
}) {
  return (
    <div
      role="group"
      aria-label="View"
      // Keep the segments together when the sync counts leave too little room on the first line.
      className="ml-auto flex shrink-0 rounded-md border border-border bg-background p-px select-none"
      onMouseDown={event => event.preventDefault()}
    >
      <WithTooltip text={isCommitOpen ? toShortcutTitle("Show changes", "Esc") : "Show changes"}>
        <button
          type="button"
          tabIndex={-1}
          aria-pressed={!isCommitOpen}
          aria-keyshortcuts={isCommitOpen ? "Escape" : undefined}
          disabled={isCommitting}
          onClick={onChanges}
          className={segmentClass}
        >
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
          onClick={onCommit}
          className={segmentClass}
        >
          Commit
        </button>
      </WithTooltip>
    </div>
  )
}
