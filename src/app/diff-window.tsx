// Mounts a patch or text block only near the visible part of the diff pane, reserving its space elsewhere.

import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react"

/** Mounts content near the visible part of the diff and keeps it mounted while the tab is hidden. */
export function DiffWindow({
  enabled,
  scrollRef,
  estimatedHeight,
  children,
}: {
  enabled: boolean
  scrollRef: RefObject<HTMLDivElement | null>
  estimatedHeight: number
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  // Start with a placeholder so even the first paint of a directory never mounts every viewer.
  const [isMounted, setIsMounted] = useState(false)
  const [height, setHeight] = useState<number>()
  // Stop observing before the browser lays out the hidden tab so expanded lines survive reopening it.
  useLayoutEffect(() => {
    const element = ref.current
    if (!element || !enabled) return
    const observer = new IntersectionObserver(
      entries => {
        const { rootBounds, isIntersecting } = entries.at(-1)!
        // The pane can disappear before bb tells the tab it is hidden.
        if (!rootBounds?.width || !rootBounds.height) return
        setIsMounted(isIntersecting)
      },
      // The scroll pane clips the diff, so the extra margin must extend from the pane's edges.
      { root: scrollRef.current, rootMargin: "400px 0px" },
    )
    observer.observe(element)
    return () => {
      // Discard queued entries so a late callback cannot unmount the hidden tab's content.
      observer.takeRecords()
      observer.disconnect()
    }
  }, [enabled, scrollRef])

  useEffect(() => {
    const content = contentRef.current
    if (!content || !enabled) return
    // Measure the content independently of the minimum height so a shorter patch can shrink.
    const observer = new ResizeObserver(entries => {
      const measured = entries[0]!.contentRect.height
      // Ignore the zero height of bb's viewer before it renders.
      if (measured > 0) setHeight(measured)
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [enabled, isMounted])

  return (
    <div ref={ref} style={{ minHeight: height ?? estimatedHeight }}>
      {isMounted && <div ref={contentRef}>{children}</div>}
    </div>
  )
}
