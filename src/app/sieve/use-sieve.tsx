// The paired Unstaged and Staged lists of a review.

import { experimental_showErrorToast, experimental_useRpcMutation } from "@get-bb/plugin-sdk/app"
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react"

import { maxSelectedPaths, type Side, type WorkingTreeChanges } from "../../contracts/changes"
import { serverContract } from "../../contracts/server"
import type { FileOpener } from "../bb/open-file"
import { ChangeList } from "../change-tree/list"
import {
  buildChangeTree,
  initialTreeState,
  pinSelection,
  toSelectedPaths,
  toVisibleRows,
  type TreeState,
} from "../change-tree/tree"
import type { Layout } from "../layout/layout"
import { ListPair } from "../layout/list-pair"
import { defaultUnstagedShare, pairRenamesKey } from "../preferences"
import { ToggleButton } from "../toggle-button"

import { findShownRenames } from "./shown-renames"

const initialStates: Record<Side, TreeState> = {
  unstaged: initialTreeState,
  staged: initialTreeState,
}

/** A glyph of a file with an arrow into it, for the toggle of renames; an arrow alone beside Staged would read as staging. */
const renamesGlyph = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-3.5"
    aria-hidden
  >
    <path d="m10 18 3-3-3-3M14 2v4a2 2 0 0 0 2 2h4M4 11V4a2 2 0 0 1 2-2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h7" />
  </svg>
)

/** Both tree states and the active side by review, retained across remounts in this session. */
const selections = new Map<string, { activeSide: Side; states: Record<Side, TreeState> }>()

/** Builds both change lists and exposes the active list for focus and diff requests. */
export function useSieve({
  reviewKey,
  environmentId,
  layout,
  unstagedShare,
  changes,
  isPairingShown,
  onTogglePairing,
  placeholder,
  opener,
  onCopy,
}: {
  reviewKey: string
  environmentId: string
  layout: Layout
  unstagedShare: number
  changes: WorkingTreeChanges | null
  /** Whether `changes` show files moved in the working tree as renamed. */
  isPairingShown: boolean
  onTogglePairing(): void
  placeholder: ReactNode
  opener: FileOpener
  onCopy(paths: readonly string[]): void
}) {
  const move = experimental_useRpcMutation({ contract: serverContract, method: "move" })
  // The first opening selects the first unstaged file, which the pinning below pins.
  const [activeSide, setActiveSide] = useState<Side>(
    () => selections.get(reviewKey)?.activeSide ?? "unstaged",
  )
  const [states, setStates] = useState(() => selections.get(reviewKey)?.states ?? initialStates)
  useEffect(() => {
    selections.set(reviewKey, { activeSide, states })
  }, [reviewKey, activeSide, states])
  const unstagedRef = useRef<HTMLDivElement>(null)
  const stagedRef = useRef<HTMLDivElement>(null)
  const listRefs = { unstaged: unstagedRef, staged: stagedRef }
  const unstagedTree = useMemo(() => buildChangeTree(changes?.unstaged ?? []), [changes?.unstaged])
  const stagedTree = useMemo(() => buildChangeTree(changes?.staged ?? []), [changes?.staged])
  const unstagedRows = useMemo(
    () => toVisibleRows(unstagedTree, states.unstaged.collapsed),
    [unstagedTree, states.unstaged.collapsed],
  )
  const stagedRows = useMemo(
    () => toVisibleRows(stagedTree, states.staged.collapsed),
    [stagedTree, states.staged.collapsed],
  )
  const rows = { unstaged: unstagedRows, staged: stagedRows }

  // Keeps each cursor on the row it shows, so that the next refresh of the changes starts from it.
  useEffect(() => {
    setStates(current => {
      const unstaged = pinSelection(unstagedRows, current.unstaged)
      const staged = pinSelection(stagedRows, current.staged)
      return unstaged === current.unstaged && staged === current.staged
        ? current
        : { unstaged, staged }
    })
  }, [unstagedRows, stagedRows])

  /** The renames that a request for `paths` on `side` names, which only the unstaged side takes. */
  const toShownRenames = (side: Side, paths: readonly string[] | "all") =>
    side === "unstaged" ? findShownRenames(changes?.unstaged ?? [], paths) : []

  // Moves the changes on `side` at `paths`, or all of them, to the other list, and shows why when git refuses.
  const moveChanges = (side: Side, paths: readonly string[] | "all") => {
    const fallbackMessage = side === "unstaged" ? "Could not stage" : "Could not unstage"
    if (paths !== "all" && paths.length > maxSelectedPaths) {
      experimental_showErrorToast({
        error: new Error(`Select at most ${maxSelectedPaths} entries to move them at once.`),
        fallbackMessage,
      })
      return
    }
    move
      .mutate({
        environmentId,
        side,
        paths: paths === "all" ? paths : [...paths],
        renames: toShownRenames(side, paths),
      })
      .then(result => {
        if (result.outcome !== "moved") throw new Error(result.message)
      })
      .catch((error: unknown) => experimental_showErrorToast({ error, fallbackMessage }))
  }
  const renderList = (side: Side, title: string, headerAction?: ReactNode) => (
    <ChangeList
      title={title}
      count={changes === null ? null : changes[side].length}
      headerAction={headerAction}
      rows={rows[side]}
      placeholder={placeholder}
      state={states[side]}
      onStateChange={state => setStates(current => ({ ...current, [side]: state }))}
      isActive={activeSide === side}
      onFocus={() => setActiveSide(side)}
      onSwitch={() => listRefs[side === "unstaged" ? "staged" : "unstaged"].current?.focus()}
      onOpen={({ node }) => {
        if (node.kind === "file" && opener.canOpen(node.change)) {
          opener.open(node.change.path)
        }
      }}
      onCopy={onCopy}
      onMove={paths => moveChanges(side, paths)}
      onMoveAll={() => moveChanges(side, "all")}
      listRef={listRefs[side]}
    />
  )

  return {
    lists: (
      <ListPair
        layout={layout}
        share={unstagedShare}
        preference="unstagedShare"
        defaultShare={defaultUnstagedShare}
        label="Resize the Unstaged and Staged lists"
        first={renderList(
          "unstaged",
          "Unstaged",
          <ToggleButton
            label="Show moved files as renamed"
            shortcut={pairRenamesKey.toUpperCase()}
            icon={renamesGlyph}
            isPressed={isPairingShown}
            onClick={onTogglePairing}
          />,
        )}
        second={renderList("staged", "Staged")}
      />
    ),
    activeListRef: listRefs[activeSide],
    activeSide,
    // A commit form does not need the paths of a potentially large selection.
    getSelection: () => {
      const paths = toSelectedPaths(rows[activeSide], states[activeSide])
      return { paths, renames: toShownRenames(activeSide, paths) }
    },
  }
}
