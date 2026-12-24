// Selects the changes of a status that a request's selected paths name.

import type { Side } from "../../contracts/changes"
import { createSelectionTest } from "../../contracts/path-selection"

import type { ParsedStatus } from "./status"

/**
 * Selects the changes on `side` at `paths`: each change whose path is a selected file or lies in a selected directory, which ends with a slash, or every change on `side` for `"all"`.
 *
 * The selection is `incomplete` when a change that the status skipped may lie in it.
 */
export function selectChanges(
  status: Pick<ParsedStatus, Side | "skipped">,
  side: Side,
  paths: readonly string[] | "all",
) {
  const isRequested = createSelectionTest(paths)
  return {
    changes: status[side].filter(({ path }) => isRequested(path)),
    // A selected path is UTF-8 and its directories end at a `/`, so a skipped path in it keeps the selected prefix after its lossy decoding; a match can only overstate.
    incomplete: status.skipped[side].some(isRequested),
  }
}
