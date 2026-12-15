// The Git Sieve tab of a thread's side panel.

import {
  experimental_useTabVisible,
  type ExperimentalPanelController,
  type ExperimentalPanelTabs,
  type ExperimentalTabReference,
  type ExperimentalThreadTabProps,
  useComposer,
} from "@get-bb/plugin-sdk/app"
import { useCallback, useEffect, useRef } from "react"

import { App } from "../app"
import { useFittingLayout } from "../layout/layout"

import { focusElement, toSieveRootProps, useSieveFocusTarget } from "./focus"

/** The id bb derives for this plugin from its package name. */
const pluginId = "git-sieve"

/** The Git Sieve tab of a thread: fixed, so bb shows it as an icon with the title as its tooltip, like bb's built-in Diff tab. */
export const sieveTabRef = {
  id: "sieve",
  context: { kind: "thread" },
  availability: "fixed",
} as const satisfies ExperimentalTabReference

/** The Git Sieve tab among the side panel's tabs, which lists it only where the tab's `useVisible` shows it. */
function findSieveTab({ tabs }: ExperimentalPanelTabs) {
  return tabs.find(
    ({ detail }) =>
      detail.kind === "plugin" && detail.pluginId === pluginId && detail.tab.id === sieveTabRef.id,
  )
}

/** Whether the side panel lists the Git Sieve tab. */
export function isSieveTabListed(panel: ExperimentalPanelController) {
  return findSieveTab(panel.getTabs()) !== undefined
}

/** Whether the side panel shows the Git Sieve tab: open, with the tab selected. */
export function isSieveTabShowing(panel: ExperimentalPanelController) {
  const tabs = panel.getTabs()
  return tabs.open && tabs.selectedKey !== null && findSieveTab(tabs)?.key === tabs.selectedKey
}

/** The key of the review of `environmentId` in `threadId`: each thread keeps its own, even in a shared environment. */
function toReviewKey(threadId: string, environmentId: string) {
  return `${threadId}:${environmentId}`
}

/** The contents of the Git Sieve tab. */
export function SieveTab({ threadId, environment }: ExperimentalThreadTabProps) {
  const isVisible = experimental_useTabVisible()
  const rootRef = useRef<HTMLDivElement>(null)
  const focusAppRef = useRef<(() => boolean) | null>(null)
  // In a thread's panel, the thread's composer.
  const composer = useComposer()
  // The active list takes the focus, or the tab itself when it shows a message instead of the lists.
  const focus = useCallback(
    () => focusAppRef.current?.() === true || focusElement(rootRef.current),
    [],
  )
  useSieveFocusTarget(threadId, isVisible, focus)
  const fittingLayout = useFittingLayout(rootRef)
  useEffect(() => {
    if (!isVisible) return
    const frame = requestAnimationFrame(() => focus())
    return () => cancelAnimationFrame(frame)
  }, [isVisible, focus])
  return (
    <div
      ref={rootRef}
      {...toSieveRootProps(threadId)}
      tabIndex={-1}
      className="h-full min-h-0 outline-none"
    >
      {environment === null ? (
        <p className="p-3 text-xs text-muted-foreground">The thread has no environment.</p>
      ) : (
        // A key, so that another thread or environment starts from its own remembered review.
        <App
          isVisible={isVisible}
          key={toReviewKey(threadId, environment.id)}
          reviewKey={toReviewKey(threadId, environment.id)}
          environmentId={environment.id}
          fittingLayout={fittingLayout}
          focusAppRef={focusAppRef}
          onEscape={() => composer.focus()}
        />
      )}
    </div>
  )
}
