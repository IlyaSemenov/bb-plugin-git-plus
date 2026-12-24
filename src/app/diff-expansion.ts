// Expands the unmodified lines of a file's diff, loading the whole file on the first click on a separator such as "20 unmodified lines".

import { experimental_showErrorToast, experimental_useRpcQuery } from "@get-bb/plugin-sdk/app"
import { type MouseEvent, type PointerEvent, useEffect, useRef, useState } from "react"

import type { DiffComparison } from "../contracts/changes"
import { toPatchRevision } from "../contracts/patch-revision"
import { serverContract } from "../contracts/server"

import { hasExpandableTail } from "./expandable-tail"

// The SDK does not tell of these clicks, so the selectors match the markup inside the shadow root of bb's renderer; where they match nothing, the diff stays as it is.

/** Matches a line of bb's diff that stands for unmodified lines, such as "20 unmodified lines". */
const separatorSelector = '[data-separator^="line-info"]'

/** Matches such a line while bb cannot expand it, for lack of the whole file. */
const collapsedSelector = `${separatorSelector}:not([data-expand-index])`

/** Matches the label of such a line, which fills it beside the buttons that bb shows once it can expand the line. */
const labelSelector = `${separatorSelector} [data-separator-content]`

/** Matches the text of a label, the only part of it that bb expands on a click. */
const textSelector = "[data-unmodified-lines]"

/** Shows a label that bb cannot expand yet under the pointer as bb does one that it can. */
const hoverStyles = new CSSStyleSheet()
hoverStyles.replaceSync(`${labelSelector}:hover { cursor: pointer; text-decoration: underline; }`)

/**
 * The separator to click when bb has rendered the full texts.
 * `hunkIndex` is the index of the following hunk, which bb uses as `data-expand-index`.
 * For the trailing separator, `after` is the last line the patch shows on the new side.
 */
type SeparatorPlace = { root: ShadowRoot; hunkIndex: number } | { root: ShadowRoot; after: number }

/** Returns the index of the hunk after `separator`, a line that bb cannot expand yet: such a line stands before each hunk, except the first one when it starts at the start of the file. */
function toHunkIndex(separator: Element) {
  const separators = [...(separator.parentElement?.children ?? [])].filter(child =>
    child.matches(separatorSelector),
  )
  const isBeforeFirstHunk = separators[0]?.hasAttribute("data-separator-first") === true
  return separators.indexOf(separator) + (isBeforeFirstHunk ? 0 : 1)
}

/**
 * Replays the click once bb has replaced the patch-only separators with expandable ones.
 * Returns false while the observer should keep waiting for bb to render them.
 */
function expandSeparator(place: SeparatorPlace) {
  const { root } = place
  if (root.querySelector(collapsedSelector) !== null) return false
  const target =
    "after" in place ? "[data-separator-last]" : `[data-expand-index="${place.hunkIndex}"]`
  const text = root
    .querySelector(`${separatorSelector}${target}`)
    ?.querySelector<HTMLElement>(textSelector)
  // A change at the start can leave no separator at all until bb renders the texts.
  if (!text && "after" in place) return false
  text?.click()
  return true
}

/**
 * Lets the diff of the file at `path`, which shows `patch`, expand its unmodified lines.
 *
 * The first click on a separator loads the texts of the file and expands its lines.
 * Pass the returned `texts` to bb's diff as `experimental_fullFileContents`, and the `containerProps` to an element around it and the button of `onTailClick`.
 */
export function useDiffExpansion({
  environmentId,
  comparison,
  path,
  origPath,
  patch,
  enabled,
}: {
  environmentId: string
  comparison: DiffComparison
  path: string
  /** The path that the file was renamed or copied from. */
  origPath: string | undefined
  patch: string
  /** Whether to read the texts: false while the tab is hidden. */
  enabled: boolean
}) {
  const [isRequested, setIsRequested] = useState(false)
  // The clicked separator that waits for the texts.
  const clicked = useRef<SeparatorPlace | null>(null)
  const container = useRef<HTMLDivElement>(null)
  const { data, error, isFetching, refetch } = experimental_useRpcQuery({
    contract: serverContract,
    method: "fileTexts",
    // Without an undefined value, on which bb crashes the tab: an input must be JSON.
    input: { environmentId, ...comparison, path, ...(origPath !== undefined && { origPath }) },
    enabled: enabled && isRequested,
  })
  // Ignores texts that the query keeps from before, until a click asks for them.
  const result = isRequested ? data : undefined
  // The patch and the texts refresh apart, and bb's diff can fail on texts with lines added after the last hunk of its patch.
  const texts =
    result?.outcome === "available" && result.revision === toPatchRevision(patch)
      ? result.texts
      : undefined
  const failure = result !== undefined && result.outcome !== "available" ? result.message : null

  // A refreshed patch may have other hunks, so a click that waits is dropped.
  useEffect(() => () => void (clicked.current = null), [patch])

  useEffect(() => {
    if (texts !== undefined) {
      const place = clicked.current
      if (place === null) return
      // At EOF there is no separator to replay, and bb shows a single remaining line directly.
      if ("after" in place && !hasExpandableTail(texts.new.content, place.after)) {
        clicked.current = null
        return
      }
      const expand = () => {
        if (!expandSeparator(place)) return
        clicked.current = null
        observer.disconnect()
      }
      // bb's diff takes a while to show the texts, since it highlights them in a worker first.
      const observer = new MutationObserver(expand)
      observer.observe(place.root, { childList: true, subtree: true })
      expand()
      return () => observer.disconnect()
    }
    if (!isFetching && (failure !== null || error !== null)) {
      if (clicked.current !== null) {
        experimental_showErrorToast({
          error,
          fallbackMessage: failure ?? "Could not load the unmodified lines",
        })
      }
      clicked.current = null
      // Until the next click, so that each change in the workspace does not read the file again in vain.
      setIsRequested(false)
    }
  }, [texts, failure, error, isFetching])

  function requestExpansion(place: SeparatorPlace) {
    clicked.current = place
    if (isRequested) void refetch()
    else setIsRequested(true)
  }

  return {
    texts,
    onTailClick: (after: number) => {
      const root = container.current?.querySelector("diffs-container")?.shadowRoot
      if (root) requestExpansion({ root, after })
    },
    containerProps: {
      ref: container,
      onClick: (event: MouseEvent) => {
        const path = event.nativeEvent.composedPath()
        const label = path.find(
          (target): target is Element => target instanceof Element && target.matches(labelSelector),
        )
        const separator = label?.closest(separatorSelector)
        if (label === undefined || separator == null) return
        if (!separator.matches(collapsedSelector)) {
          const text = label.querySelector<HTMLElement>(textSelector)
          // bb underlines the whole label but expands only on a click on its text.
          if (text !== null && !path.includes(text)) text.click()
          return
        }
        requestExpansion({
          root: separator.getRootNode() as ShadowRoot,
          hunkIndex: toHunkIndex(separator),
        })
      },
      onPointerMove: (event: PointerEvent) => {
        const root = event.nativeEvent
          .composedPath()
          .find((target): target is ShadowRoot => target instanceof ShadowRoot)
        if (root !== undefined && !root.adoptedStyleSheets.includes(hoverStyles)) {
          root.adoptedStyleSheets.push(hoverStyles)
        }
      },
    },
  }
}
