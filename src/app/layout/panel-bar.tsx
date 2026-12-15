// The bar of the diff: view and layout controls, or the title of the open commit panel.

import { experimental_Icon as Icon } from "@get-bb/plugin-sdk/app"
import type { MouseEvent, PointerEvent, ReactNode, RefObject } from "react"

import {
  defaultListsShare,
  diffFontSizeBounds,
  diffViewKeys,
  type DiffViewOption,
  type DiffZoom,
  diffZoomKeys,
  getPreferences,
  type Preferences,
  toggleDiffView,
  updatePreferences,
  zoomDiff,
} from "../preferences"
import { toShortcutTitle } from "../shortcuts"
import { WithTooltip } from "../with-tooltip"

import { type Layout, layoutKey, toTallRows } from "./layout"
import { startShareDrag } from "./share-drag"

/** A glyph of numbered lines for the line numbers toggle, which bb's icons lack. */
const lineNumbersGlyph = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-3.5"
    aria-hidden
  >
    <path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
  </svg>
)

/** A glyph of two stacked panes left of a tall one, for the toggle of the wide layout. */
const wideLayoutGlyph = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-3.5"
    aria-hidden
  >
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M9 3v18M3 12h6" />
  </svg>
)

const wideLayoutLabel = "Lists beside the diff"

/** The toggles of the diff view, with their icons. */
const toggles: readonly { option: DiffViewOption; icon: ReactNode; label: string }[] = [
  {
    option: "wrap",
    icon: <Icon name="TextWrap" className="size-3.5" aria-hidden />,
    label: "Wrap lines",
  },
  {
    option: "split",
    icon: <Icon name="Columns2" className="size-3.5" aria-hidden />,
    label: "Side by side",
  },
  { option: "lineNumbers", icon: lineNumbersGlyph, label: "Line numbers" },
]

/** The buttons that zoom the diff, with their icons; 0 in the app restores the size. */
const zooms: readonly { zoom: Exclude<DiffZoom, "reset">; icon: string; label: string }[] = [
  { zoom: "smaller", icon: "Minus", label: "Smaller text" },
  { zoom: "larger", icon: "Plus", label: "Larger text" },
]

/** Whether `target` lies in a button of the bar, which a drag or a double click there leaves to the button. */
function isInButton(target: EventTarget) {
  return target instanceof Element && target.closest("button") !== null
}

/**
 * The bar of the diff, which in the `layout` of `containerRef` lies between the lists and the diff when tall, or above the diff when wide.
 *
 * In the tall layout, a drag of the bar outside its buttons sets the share of the lists, and a double click restores the default.
 */
export function PanelBar({
  layout,
  onToggleLayout,
  containerRef,
  preferences,
  commitTitle,
  commitNotice,
  focusApp,
}: {
  layout: Layout
  onToggleLayout(): void
  /** The grid of the lists, the bar, and the diff, whose height the share divides in the tall layout. */
  containerRef: RefObject<HTMLElement | null>
  preferences: Preferences
  /** The title of the commit panel, or null when the diff is visible. */
  commitTitle: string | null
  /** The brief "Committed" or "Amended" message, or null when hidden. */
  commitNotice: string | null
  /** Called on a click of a button, which does not take the focus, to bring the focus into the app when it is elsewhere. */
  focusApp(): void
}) {
  // The focus moves on the click rather than the press, so that a press released outside the button leaves it alone.
  const keepFocus = (event: MouseEvent) => event.preventDefault()
  /** Returns a click handler that brings the focus into the app and then runs `action`. */
  const toClickHandler = (action: () => void) => () => {
    focusApp()
    action()
  }
  const isHandle = layout === "tall"
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current
    if (container === null || isInButton(event.target)) return
    const bar = event.currentTarget
    startShareDrag(event, {
      container,
      axis: "y",
      gutter: bar.offsetHeight,
      boundary: bar.getBoundingClientRect().top - container.getBoundingClientRect().top,
      readShare: () => getPreferences().listsShare,
      onMove: share => {
        container.style.gridTemplateRows = toTallRows(share)
      },
      onEnd: listsShare => updatePreferences({ listsShare }),
    })
  }

  return (
    <div
      {...(isHandle && {
        role: "separator",
        "aria-orientation": "horizontal",
        "aria-label": "Resize the lists and the diff",
        onPointerDown,
        onDoubleClick: (event: MouseEvent<HTMLDivElement>) => {
          if (!isInButton(event.target)) updatePreferences({ listsShare: defaultListsShare })
        },
      })}
      className={`flex items-center gap-1 border-border bg-surface-raised px-3 py-[3px] select-none ${
        isHandle ? "col-span-2 cursor-row-resize touch-none border-y" : "border-b"
      }`}
    >
      {commitTitle !== null ? (
        // As tall as the buttons, so that the lists do not move when the panel opens.
        <span className="px-1 text-xs leading-5 font-semibold">{commitTitle}</span>
      ) : (
        <>
          {toggles.map(({ option, icon, label }) => (
            <WithTooltip
              key={option}
              text={toShortcutTitle(label, diffViewKeys[option].toUpperCase())}
            >
              <button
                type="button"
                tabIndex={-1}
                aria-label={label}
                aria-pressed={preferences[option]}
                onMouseDown={keepFocus}
                onClick={toClickHandler(() => toggleDiffView(option))}
                className={`flex size-5 cursor-pointer items-center justify-center rounded hover:bg-state-hover ${
                  preferences[option] ? "bg-state-hover text-foreground" : "text-muted-foreground"
                }`}
              >
                {icon}
              </button>
            </WithTooltip>
          ))}
          <span className="w-2" />
          <WithTooltip text={toShortcutTitle(wideLayoutLabel, layoutKey.toUpperCase())}>
            <button
              type="button"
              tabIndex={-1}
              aria-label={wideLayoutLabel}
              aria-pressed={!isHandle}
              onMouseDown={keepFocus}
              onClick={toClickHandler(onToggleLayout)}
              className={`flex size-5 cursor-pointer items-center justify-center rounded hover:bg-state-hover ${
                isHandle ? "text-muted-foreground" : "bg-state-hover text-foreground"
              }`}
            >
              {wideLayoutGlyph}
            </button>
          </WithTooltip>
          <span className="w-2" />
          {zooms.map(({ zoom, icon, label }) => (
            <WithTooltip key={zoom} text={toShortcutTitle(label, diffZoomKeys[zoom][0] ?? "")}>
              <button
                type="button"
                tabIndex={-1}
                aria-label={label}
                aria-keyshortcuts={diffZoomKeys[zoom][0]}
                disabled={
                  preferences.diffFontSize ===
                  (zoom === "larger" ? diffFontSizeBounds.max : diffFontSizeBounds.min)
                }
                onMouseDown={keepFocus}
                onClick={toClickHandler(() => zoomDiff(zoom))}
                className="flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-state-hover disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent"
              >
                <Icon name={icon} className="size-3.5" aria-hidden />
              </button>
            </WithTooltip>
          ))}
        </>
      )}
      <span className="flex-1" />
      {commitTitle === null && commitNotice !== null && (
        <span className="min-w-0 truncate px-1 text-xs text-muted-foreground">{commitNotice}</span>
      )}
    </div>
  )
}
