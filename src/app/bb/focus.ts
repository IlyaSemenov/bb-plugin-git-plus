// Lets the toggle command move the focus into the Git tab of its thread.

import { useEffect } from "react"

/** The attribute that holds the thread id on the root element of a Git tab. */
const gitTabRootAttribute = "data-git-plus-thread"

/** The props that mark the root element of the Git tab of `threadId`. */
export function toGitTabRootProps(threadId: string) {
  return { [gitTabRootAttribute]: threadId }
}

/** The focus callbacks of the shown Git tabs, by thread: each returns whether it took the focus. */
const focusTargets = new Map<string, () => boolean>()

/** Makes `focus` what {@link focusGitTab} calls for `threadId`, until the returned function removes it. */
export function registerFocusTarget(threadId: string, focus: () => boolean) {
  focusTargets.set(threadId, focus)
  return () => {
    // A later registration of the thread replaces this one, which then must not remove it.
    if (focusTargets.get(threadId) === focus) focusTargets.delete(threadId)
  }
}

/** Makes `focus` what {@link focusGitTab} calls for `threadId` while `isVisible`. */
export function useGitTabFocusTarget(threadId: string, isVisible: boolean, focus: () => boolean) {
  useEffect(() => {
    if (isVisible) return registerFocusTarget(threadId, focus)
  }, [threadId, isVisible, focus])
}

/** Whether the Git tab of `threadId` or any of its descendants has focus. */
export function isGitTabFocused(threadId: string) {
  const root = document.activeElement?.closest(`[${gitTabRootAttribute}]`)
  return root?.getAttribute(gitTabRootAttribute) === threadId
}

/** Moves the focus into the shown Git tab of `threadId`; returns false when none takes it. */
export function focusGitTab(threadId: string) {
  return focusTargets.get(threadId)?.() ?? false
}

/** Focuses `element`; returns whether it took the focus. */
export function focusElement(element: HTMLElement | null) {
  element?.focus()
  return element !== null && document.activeElement === element
}
