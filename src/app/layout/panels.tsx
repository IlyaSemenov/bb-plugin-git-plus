// The resizable grid shared by the diff and the commit form.

import { type ReactNode, type RefObject, useRef } from "react"

import { defaultUnstagedShare, defaultWideListsShare, type Preferences } from "../preferences"

import { type Layout, toTallColumns, toTallRows, toWideColumns, toWideListsRows } from "./layout"
import { PanelBar } from "./panel-bar"
import { Splitter } from "./splitter"

/** Arranges the lists above or beside the panel while keeping their focus and scroll positions. */
export function Panels({
  layout,
  preferences,
  diffRef,
  unstaged,
  staged,
  onToggleLayout,
  focusApp,
  commitTitle,
  commitNotice,
  children,
}: {
  layout: Layout
  preferences: Preferences
  diffRef: RefObject<HTMLDivElement | null>
  unstaged: ReactNode
  staged: ReactNode
  onToggleLayout(): void
  focusApp(): void
  commitTitle: string | null
  commitNotice: string | null
  children: ReactNode
}) {
  const layoutRef = useRef<HTMLDivElement>(null)
  const listsRef = useRef<HTMLDivElement>(null)
  const isWide = layout === "wide"
  // In the tall layout both wrappers use display: contents so their children share the outer grid.
  return (
    <div
      ref={layoutRef}
      className="grid min-h-0 flex-1"
      style={
        isWide
          ? {
              gridTemplateRows: "minmax(0, 1fr)",
              gridTemplateColumns: toWideColumns(preferences.wideListsShare),
            }
          : {
              gridTemplateRows: toTallRows(preferences.listsShare),
              gridTemplateColumns: toTallColumns(preferences.unstagedShare),
            }
      }
    >
      <div
        ref={listsRef}
        className={isWide ? "relative grid min-h-0 min-w-0 border-r border-border" : "contents"}
        style={isWide ? { gridTemplateRows: toWideListsRows(preferences.unstagedShare) } : {}}
      >
        <div
          className={`relative flex min-h-0 min-w-0 flex-col border-border ${isWide ? "border-b" : "border-r"}`}
        >
          {unstaged}
          {/* Keyed by the layout, as the bar is, so that a drag in progress ends when the layout switches: the removed handle gets no more pointer events. */}
          <Splitter
            key={layout}
            containerRef={isWide ? listsRef : layoutRef}
            axis={isWide ? "y" : "x"}
            label="Resize the Unstaged and Staged lists"
            preference="unstagedShare"
            defaultShare={defaultUnstagedShare}
            isSnapping
            toTracks={isWide ? toWideListsRows : toTallColumns}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col">{staged}</div>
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
      <div className={isWide ? "flex min-h-0 min-w-0 flex-col" : "contents"}>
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
        <div ref={diffRef} className={`min-h-0 overflow-auto ${isWide ? "flex-1" : "col-span-2"}`}>
          {children}
        </div>
      </div>
    </div>
  )
}
