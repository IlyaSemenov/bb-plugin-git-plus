import type { MouseEvent, ReactNode } from "react"

import { toShortcutTitle } from "./shortcuts"
import { WithTooltip } from "./with-tooltip"

/** An icon toggle with its keyboard shortcut in the tooltip. */
export function ToggleButton({
  label,
  shortcut,
  icon,
  isPressed,
  onClick,
}: {
  label: string
  /** The key as the tooltip shows it, such as "W". */
  shortcut: string
  icon: ReactNode
  isPressed: boolean
  onClick(): void
}) {
  return (
    <WithTooltip text={toShortcutTitle(label, shortcut)}>
      <button
        type="button"
        tabIndex={-1}
        aria-label={label}
        aria-pressed={isPressed}
        // Keeps the focus where it is until the click.
        onMouseDown={(event: MouseEvent) => event.preventDefault()}
        onClick={onClick}
        className={`flex size-5 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-state-hover ${
          isPressed ? "bg-state-hover text-foreground" : "text-muted-foreground"
        }`}
      >
        {icon}
      </button>
    </WithTooltip>
  )
}
