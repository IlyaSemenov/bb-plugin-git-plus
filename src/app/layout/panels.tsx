// The resizable grid shared by the diff and the commit form.

import { type ReactNode, type RefObject, useRef } from "react"

import { defaultWideListsShare, type Preferences } from "../preferences"

import { type Layout, toTallRows, toWideColumns } from "./layout"
import { PanelBar } from "./panel-bar"
import { Splitter } from "./splitter"

/** Arranges the lists above or beside the panel while keeping their focus and scroll positions. */
export function Panels({
  layout,
  preferences,
  diffRef,
  listPane,
  onToggleLayout,
  focusApp,
  commitTitle,
  commitNotice,
  children,
}: {
  layout: Layout
  preferences: Preferences
  diffRef: RefObject<HTMLDivElement | null>
  listPane: ReactNode
  onToggleLayout(): void
  focusApp(): void
  commitTitle: string | null
  commitNotice: string | null
  children: ReactNode
}) {
  const layoutRef = useRef<HTMLDivElement>(null)
  const isWide = layout === "wide"
  return (
    <div
      ref={layoutRef}
      className="grid min-h-0 flex-1"
      style={
        isWide
          ? {
              gridTemplateRows: "auto minmax(0, 1fr)",
              gridTemplateColumns: toWideColumns(preferences.wideListsShare),
            }
          : {
              gridTemplateRows: toTallRows(preferences.listsShare),
              gridTemplateColumns: "minmax(0, 1fr)",
            }
      }
    >
      <div
        className={`relative flex min-h-0 min-w-0 flex-col ${isWide ? "row-span-2 border-r border-border" : ""}`}
      >
        {listPane}
        {isWide && (
          <Splitter
            containerRef={layoutRef}
            axis="x"
            label="Resize the lists and the diff"
            preference="wideListsShare"
            defaultShare={defaultWideListsShare}
            toTracks={toWideColumns}
          />
        )}
      </div>
      {/* Replace the bar on layout changes to end any drag of the tall layout's handle. */}
      <PanelBar
        key={layout}
        layout={layout}
        onToggleLayout={onToggleLayout}
        focusApp={focusApp}
        containerRef={layoutRef}
        preferences={preferences}
        commitTitle={commitTitle}
        commitNotice={commitNotice}
      />
      <div ref={diffRef} className="min-h-0 min-w-0 overflow-auto">
        {children}
      </div>
    </div>
  )
}
