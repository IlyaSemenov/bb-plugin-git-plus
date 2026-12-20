import { type ReactNode, useRef } from "react"

import { type Layout, toPairColumns, toPairRows } from "./layout"
import { type SharePreference, Splitter } from "./splitter"

/** Divides the space of the lists between `first` and `second`: side by side above the diff, or stacked beside it. */
export function ListPair({
  layout,
  share,
  preference,
  defaultShare,
  label,
  first,
  second,
}: {
  layout: Layout
  /** The share of `first`, which `preference` keeps. */
  share: number
  preference: SharePreference
  defaultShare: number
  /** The accessible name of the handle between the lists, such as "Resize the Unstaged and Staged lists". */
  label: string
  first: ReactNode
  second: ReactNode
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const isStacked = layout === "wide"
  const toTracks = isStacked ? toPairRows : toPairColumns
  return (
    <div
      ref={containerRef}
      className="grid min-h-0 min-w-0 flex-1"
      style={
        isStacked ? { gridTemplateRows: toTracks(share) } : { gridTemplateColumns: toTracks(share) }
      }
    >
      <div
        className={`relative flex min-h-0 min-w-0 flex-col border-border ${isStacked ? "border-b" : "border-r"}`}
      >
        {first}
        {/* Replacing the handle ends a drag when the layout changes its axis. */}
        <Splitter
          key={layout}
          containerRef={containerRef}
          axis={isStacked ? "y" : "x"}
          label={label}
          preference={preference}
          defaultShare={defaultShare}
          isSnapping
          toTracks={toTracks}
        />
      </div>
      <div className="flex min-h-0 min-w-0 flex-col">{second}</div>
    </div>
  )
}
