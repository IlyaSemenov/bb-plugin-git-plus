// The commit history and the files of the selected commit, which pick the diff of Log.

import { useState } from "react"

import type { Layout } from "../layout/layout"
import { ListPair } from "../layout/list-pair"
import { defaultCommitsShare, defaultWideCommitsShare } from "../preferences"

import type { LogCursor } from "./cursor"
import { useCommitFiles } from "./use-commit-files"
import { useLog } from "./use-log"

/** Builds the commit history beside the files of its selected commit, and returns the part of the commit that the diff shows. */
export function useHistory({
  reviewKey,
  environmentId,
  layout,
  commitsShare,
  wideCommitsShare,
  tip,
  cursor,
  onSelect,
  enabled,
  placeholder,
  error,
  onCopy,
}: {
  reviewKey: string
  environmentId: string
  layout: Layout
  /** The share of the history in the tall layout. */
  commitsShare: number
  /** The share of the history in the wide layout. */
  wideCommitsShare: number
  /** The current tip, or null outside Log, during loading or on an unborn branch. */
  tip: string | null
  cursor: LogCursor
  onSelect(tip: string, cursor: LogCursor): void
  enabled: boolean
  /** What the history shows while the tip loads or the branch has no commits. */
  placeholder: string
  /** A failure to read the tip, shown above any cached commits. */
  error: string | null
  /** Called on ⌘C or Ctrl+C in Files with the paths of the selection, as Unstaged and Staged copy them: of the files, or of the directories when only directories are selected. */
  onCopy(paths: readonly string[]): void
}) {
  const [activeList, setActiveList] = useState<"commits" | "files">("commits")
  const commits = useLog({
    environmentId,
    tip,
    cursor,
    onSelect,
    enabled,
    placeholder,
    error,
    onFocus: () => setActiveList("commits"),
    onSwitch: () => files.listRef.current?.focus(),
  })
  const files = useCommitFiles({
    reviewKey,
    environmentId,
    sha: commits.sha,
    enabled,
    onFocus: () => setActiveList("files"),
    onSwitch: () => commits.listRef.current?.focus(),
    onCopy,
  })
  return {
    lists: (
      // Each layout keeps a share of its own: the history needs width beside Files, but no more height than Files below it.
      <ListPair
        layout={layout}
        {...(layout === "wide"
          ? {
              share: wideCommitsShare,
              preference: "wideCommitsShare",
              defaultShare: defaultWideCommitsShare,
            }
          : { share: commitsShare, preference: "commitsShare", defaultShare: defaultCommitsShare })}
        label="Resize the commit history and the commit's files"
        first={commits.list}
        second={files.list}
      />
    ),
    activeListRef: activeList === "commits" ? commits.listRef : files.listRef,
    sha: commits.sha,
    paths: files.paths,
    truncated: files.truncated,
  }
}
