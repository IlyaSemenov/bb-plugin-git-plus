import type { Change, RenamePair } from "../../contracts/changes"
import { createSelectionTest } from "../../contracts/path-selection"

/**
 * The renames among the shown `changes` with either path in the selected `paths`.
 *
 * The original path counts too: the deletion of a file that left a selected directory shows with its new path, not in that directory.
 */
export function findShownRenames(
  changes: readonly Change[],
  paths: readonly string[] | "all",
): RenamePair[] {
  const isSelected = createSelectionTest(paths)
  return changes.flatMap(({ kind, path, origPath }) =>
    kind === "renamed" && origPath !== undefined && (isSelected(path) || isSelected(origPath))
      ? [{ path, origPath }]
      : [],
  )
}
