// The tree of the files that the selected commit changed, which picks the part of the commit that the diff shows.

import { experimental_useRpcQuery } from "@get-bb/plugin-sdk/app"
import { useEffect, useMemo, useRef } from "react"

import { serverContract } from "../../contracts/server"
import { ChangeList } from "../change-tree/list"
import { addRootNode, buildChangeTree, toSelectedPaths, toVisibleRows } from "../change-tree/tree"
import { createKeyedStore, useKeyedState } from "../keyed-store"
import { NoChanges } from "../no-changes"

import { type CommitTree, commitTreeState, followCommit, toCommitTreeState } from "./commit-tree"

/** The tree state of each review with the commit it belongs to, kept while bb shows another tab. */
const treeStore = createKeyedStore<CommitTree>(() => ({ sha: null, state: commitTreeState }))

/** Builds the list of the files of the commit `sha` and returns the paths of its selection, which the diff shows. */
export function useCommitFiles({
  reviewKey,
  environmentId,
  sha,
  enabled,
  onFocus,
  onSwitch,
  onCopy,
}: {
  reviewKey: string
  environmentId: string
  /** The selected commit, or null while there is none. */
  sha: string | null
  enabled: boolean
  /** Called when the list takes focus. */
  onFocus(): void
  /** Called on Tab and Shift+Tab, which move focus to the commit history. */
  onSwitch(): void
  onCopy(paths: readonly string[]): void
}) {
  const listRef = useRef<HTMLDivElement>(null)
  const query = experimental_useRpcQuery({
    contract: serverContract,
    method: "commitChanges",
    input: { environmentId, sha: sha ?? "" },
    enabled: enabled && sha !== null,
  })
  const data = sha === null ? undefined : query.data
  const changes = data?.outcome === "available" ? data.changes : null
  const tree = useMemo(
    // The root row stands for the whole commit, which an empty one does not need.
    () => (changes?.length ? addRootNode(buildChangeTree(changes), "All files") : []),
    [changes],
  )
  const state = toCommitTreeState(useKeyedState(treeStore, reviewKey), sha)
  useEffect(() => {
    treeStore.update(reviewKey, current => followCommit(current, sha))
  }, [reviewKey, sha])
  const rows = useMemo(() => toVisibleRows(tree, state.collapsed), [tree, state.collapsed])
  const failure =
    sha === null
      ? null
      : (query.error?.message ?? (data?.outcome === "not_applicable" ? data.message : null))

  const list = (
    <ChangeList
      title="Files"
      count={changes?.length ?? null}
      rows={rows}
      placeholder={
        failure !== null ? (
          <span className="text-destructive">{failure}</span>
        ) : changes === null ? (
          sha === null ? null : (
            "Loading…"
          )
        ) : (
          <NoChanges />
        )
      }
      state={state}
      // Ignores keys in the empty list without a commit, so that they cannot replace the selection of the previous commit.
      onStateChange={next => {
        if (sha !== null) treeStore.update(reviewKey, () => ({ sha, state: next }))
      }}
      // The diff always shows this list's selection.
      isActive
      onFocus={onFocus}
      onSwitch={onSwitch}
      onCopy={onCopy}
      listRef={listRef}
    />
  )
  return {
    list,
    listRef,
    // The whole commit until its files load, so that the diff of the root row, which they select first, loads meanwhile.
    paths: rows.length === 0 ? ("all" as const) : toSelectedPaths(rows, state),
    truncated: data?.outcome === "available" && data.truncated,
  }
}
