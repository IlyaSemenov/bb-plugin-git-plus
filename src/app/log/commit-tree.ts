// Which part of a commit the tree of its files selects as the selected commit changes.

import { initialTreeState, rootKey, type TreeState } from "../change-tree/tree"

/** The state of a commit's tree when the commit is selected: the root row, which shows the whole commit. */
export const commitTreeState: TreeState = { ...initialTreeState, cursor: rootKey }

/** The tree state of a review with the commit it belongs to, or with null before any commit. */
export interface CommitTree {
  sha: string | null
  state: TreeState
}

/** Returns the tree state that the commit `sha` shows: the stored one of the same commit, or the root row of another, since the paths selected in one commit may not exist in the next. */
export function toCommitTreeState(stored: CommitTree, sha: string | null) {
  return stored.sha === sha ? stored.state : commitTreeState
}

/**
 * Returns the stored tree after the selection of the commit `sha`, or `stored` itself when it stays.
 *
 * It keeps the tree while no commit is selected, such as outside Log, and starts another commit from the root row, so that a return to the previous commit starts from it too.
 */
export function followCommit(stored: CommitTree, sha: string | null): CommitTree {
  return sha === null || stored.sha === sha ? stored : { sha, state: commitTreeState }
}
