// A bar in a file's diff that looks like bb's separator of unmodified lines, for the plugin's own actions on the diff.

import type { ReactNode } from "react"

/** The classes that a bar shares, whether a button or a holder of other content. */
const barClass = "min-h-8 rounded-[6px] px-[1ch] py-1"

/**
 * A bar at the `edge` of a file's diff, at the diff's font size, that is a button like bb's separator when given `onClick`, and otherwise holds `children`, such as a message with buttons of its own.
 *
 * bb renders its separator inside a shadow root, so the bar copies its colors and font.
 */
export function DiffSeparator({
  edge,
  fontSize,
  onClick,
  children,
}: {
  edge: "top" | "bottom"
  fontSize: number
  onClick?: () => void
  children: ReactNode
}) {
  const style = {
    fontFamily: "system-ui, sans-serif",
    fontSize,
    backgroundColor:
      "light-dark(color-mix(in lab, var(--background) 96%, black), color-mix(in lab, var(--background) 85%, white))",
    color: "color-mix(in lab, var(--foreground) 65%, var(--background))",
  }
  return (
    <div className={`bg-background px-2 ${edge === "top" ? "pt-2" : "pb-2"}`}>
      {onClick ? (
        <button
          type="button"
          tabIndex={-1}
          className={`${barClass} block w-full cursor-pointer truncate text-left hover:underline`}
          style={style}
          onClick={onClick}
        >
          {children}
        </button>
      ) : (
        <div className={`${barClass} flex flex-wrap items-center gap-x-[1ch]`} style={style}>
          {children}
        </div>
      )}
    </div>
  )
}
