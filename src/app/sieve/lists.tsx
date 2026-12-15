import { type ReactNode, useRef } from "react"

import { type Layout, toSieveColumns, toSieveRows } from "../layout/layout"
import { Splitter } from "../layout/splitter"
import { defaultUnstagedShare } from "../preferences"

/** Divides the space between Unstaged and Staged, side by side above the diff or stacked beside it. */
export function SieveLists({
  layout,
  unstagedShare,
  unstaged,
  staged,
}: {
  layout: Layout
  unstagedShare: number
  unstaged: ReactNode
  staged: ReactNode
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const isStacked = layout === "wide"
  const toTracks = isStacked ? toSieveRows : toSieveColumns
  return (
    <div
      ref={containerRef}
      className="grid min-h-0 min-w-0 flex-1"
      style={
        isStacked
          ? { gridTemplateRows: toTracks(unstagedShare) }
          : { gridTemplateColumns: toTracks(unstagedShare) }
      }
    >
      <div
        className={`relative flex min-h-0 min-w-0 flex-col border-border ${isStacked ? "border-b" : "border-r"}`}
      >
        {unstaged}
        {/* Replacing the handle ends a drag when the layout changes its axis. */}
        <Splitter
          key={layout}
          containerRef={containerRef}
          axis={isStacked ? "y" : "x"}
          label="Resize the Unstaged and Staged lists"
          preference="unstagedShare"
          defaultShare={defaultUnstagedShare}
          isSnapping
          toTracks={toTracks}
        />
      </div>
      <div className="flex min-h-0 min-w-0 flex-col">{staged}</div>
    </div>
  )
}
