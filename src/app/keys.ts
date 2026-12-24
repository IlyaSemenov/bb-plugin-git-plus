// What keys do anywhere in the Git Plus app: those of the diff view, the pairing of moved files, the layout, the diff's scroll, the commit panel and the log, rather than of the active list.

import { experimental_matchesShortcutKey } from "@get-bb/plugin-sdk/app"

import { layoutKey } from "./layout/layout"
import {
  diffViewKeys,
  type DiffViewOption,
  type DiffZoom,
  diffZoomKeys,
  pairRenamesKey,
} from "./preferences"
import type { View } from "./view"

/** A key press, with the fields that tell the app's shortcuts apart. */
export interface AppKeyPress {
  key: string
  code: string
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  repeat: boolean
}

/** Whether `press` is `key` with ⌘ on Apple's systems, or with Ctrl elsewhere, such as ⌘A, with the letter found by its position on a non-Latin layout, as bb finds its own shortcuts. */
export function isCommandKeyPress(press: AppKeyPress, key: string, isApple: boolean) {
  const commandKey = isApple ? press.metaKey : press.ctrlKey
  const otherKey = isApple ? press.ctrlKey : press.metaKey
  return (
    commandKey &&
    !otherKey &&
    !press.altKey &&
    !press.shiftKey &&
    experimental_matchesShortcutKey(press, key)
  )
}

/** What a key press does in the app. */
export type AppKeyAction =
  | { kind: "toggleDiffOption"; option: DiffViewOption }
  | { kind: "zoom"; zoom: DiffZoom }
  | { kind: "togglePairRenames" }
  | { kind: "layout" }
  | { kind: "leave" }
  | { kind: "scroll"; direction: 1 | -1 }
  | { kind: "selectView"; view: View }
  | { kind: "copySha" }

/** The key that toggles Log outside text fields. */
export const logKey = "l"

/** The diff view options, which the keys of {@link diffViewKeys} toggle. */
const viewOptions = Object.keys(diffViewKeys) as DiffViewOption[]

/** The zooms of the diff by the keys that make them. */
const zoomsByKey: Readonly<Record<string, DiffZoom>> = Object.fromEntries(
  Object.entries(diffZoomKeys).flatMap(([zoom, keys]) => keys.map(key => [key, zoom as DiffZoom])),
)

/**
 * Returns what `press` does in the app, or null for a press that the app leaves alone, such as a key of the lists or a held toggle.
 *
 * ⌘Enter or Ctrl+Enter opens the commit panel, L toggles history, W, U, and N toggle the diff view, R pairs moved files in Unstaged, F switches the layout, -, = or +, and 0 zoom the diff, and Space, Shift+Space, Page Down, and Page Up scroll it.
 * Esc leaves Changes for the thread's composer, and returns to Changes from Log and Commit.
 * In Log, ⌘C or Ctrl+C copies the selected commit hash, unless Files has handled the press, and R does nothing, since Unstaged is hidden.
 * A held toggle acts once, while a held zoom or scroll repeats, as in editors.
 */
export function toAppKeyAction(
  press: AppKeyPress,
  view: View,
  isApple: boolean,
): AppKeyAction | null {
  if (view === "log" && isCommandKeyPress(press, "c", isApple)) {
    return press.repeat ? null : { kind: "copySha" }
  }
  if (press.key === "Enter" && (press.metaKey || press.ctrlKey) && !press.altKey) {
    return press.repeat ? null : { kind: "selectView", view: "commit" }
  }
  if (press.metaKey || press.ctrlKey || press.altKey) return null
  if (press.key === "Escape" && !press.shiftKey) {
    if (press.repeat) return null
    return view === "changes" ? { kind: "leave" } : { kind: "selectView", view: "changes" }
  }
  // Letter keys match by their position on a non-Latin layout, such as Russian, as bb's own shortcuts do.
  const option = viewOptions.find(option =>
    experimental_matchesShortcutKey(press, diffViewKeys[option]),
  )
  if (option !== undefined) return press.repeat ? null : { kind: "toggleDiffOption", option }
  if (view !== "log" && experimental_matchesShortcutKey(press, pairRenamesKey)) {
    return press.repeat ? null : { kind: "togglePairRenames" }
  }
  if (experimental_matchesShortcutKey(press, logKey)) {
    return press.repeat ? null : { kind: "selectView", view: view === "log" ? "changes" : "log" }
  }
  if (experimental_matchesShortcutKey(press, layoutKey)) {
    return press.repeat ? null : { kind: "layout" }
  }
  const zoom = zoomsByKey[press.key]
  if (zoom !== undefined) return { kind: "zoom", zoom }
  if (press.key === "PageDown" || press.key === "PageUp") {
    return { kind: "scroll", direction: press.key === "PageUp" ? -1 : 1 }
  }
  if (press.key === " ") return { kind: "scroll", direction: press.shiftKey ? -1 : 1 }
  return null
}

/** The elements that the app leaves every key to, such as a text field or a select. */
const takesAllKeysSelector =
  "input:not([type=button], [type=checkbox], [type=radio], [type=reset], [type=submit]), textarea, select, [contenteditable]:not([contenteditable=false])"

/** The controls that the app leaves Space to, such as a button or a checkbox. */
const takesSpaceSelector = "button, input, summary"

/** Whether the app leaves a press of `key` to `target`, the element of the press: every key in a text field or a select, and Space on a control, such as a button. */
export function isKeyOfTarget(target: Element, key: string) {
  if (target.closest(takesAllKeysSelector) !== null) return true
  return key === " " && target.closest(takesSpaceSelector) !== null
}
