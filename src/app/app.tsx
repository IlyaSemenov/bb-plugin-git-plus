// The review in one environment, shared by the changes and commit views.

import { experimental_useRpcMutation, experimental_useRpcQuery } from "@get-bb/plugin-sdk/app"
import { type KeyboardEvent, type RefObject, useCallback, useEffect, useRef } from "react"

import { serverContract } from "../contracts/server"

import { focusElement } from "./bb/focus"
import { useFileOpener } from "./bb/open-file"
import { type CommitDraft, toCommitTitle, toDraftMessage } from "./commit/draft"
import { CommitPanel } from "./commit/panel"
import { dropStaleCommitAmend, runCommit, updateCommitState, useCommitState } from "./commit/store"
import { useCopyPath } from "./copy-path"
import { DiffPane } from "./diff-pane"
import { isKeyOfTarget, toAppKeyAction } from "./keys"
import { type Layout, useLayout } from "./layout/layout"
import { Panels } from "./layout/panels"
import { TopBar } from "./layout/top-bar"
import { useNoticeExpiry } from "./notice"
import { toggleDiffView, usePreferences, zoomDiff } from "./preferences"
import { useSieve } from "./sieve/use-sieve"

/** The fraction of the diff pane's height that Space and Page Down scroll, keeping a few lines of context. */
const diffPageFraction = 0.9

/** Coordinates the workspace queries, selection, commit draft and application shortcuts for one review. */
export function App({
  reviewKey,
  environmentId,
  isVisible,
  fittingLayout,
  focusAppRef,
  onEscape,
}: {
  /** A stable key for the lifetime of this instance, distinct for each thread and environment. */
  reviewKey: string
  environmentId: string
  isVisible: boolean
  /** The layout that fits the container, or null until it is measured. */
  fittingLayout: Layout | null
  /** Set to a function that focuses the active list, or the commit panel while it is open, and returns whether it took the focus. */
  focusAppRef: RefObject<(() => boolean) | null>
  /** Called on Esc in a list. */
  onEscape(): void
}) {
  const status = experimental_useRpcQuery({
    contract: serverContract,
    method: "status",
    input: { environmentId },
    enabled: isVisible,
  })
  const { layout, toggleLayout } = useLayout(reviewKey, fittingLayout)
  const lastCommit = experimental_useRpcQuery({
    contract: serverContract,
    method: "lastCommit",
    input: { environmentId },
    enabled: isVisible,
  })
  const last = lastCommit.data?.outcome === "available" ? lastCommit.data.commit : null
  const commit = experimental_useRpcMutation({ contract: serverContract, method: "commit" })
  const commitState = useCommitState(reviewKey)
  const { notice: commitNotice } = commitState
  const isCommitOpen = commitState.isOpen
  // An amend that the user chose stays with its commit: when another one becomes the last, the amend turns off and the user chooses again.
  const isLastLoaded = lastCommit.data !== undefined
  useEffect(() => {
    if (!isLastLoaded) return
    dropStaleCommitAmend(reviewKey, last)
  }, [reviewKey, isLastLoaded, last, commitState.draft, commitState.isCommitting])
  useNoticeExpiry(commitNotice, shown =>
    // Clears only this notice, not one of a later commit.
    updateCommitState(reviewKey, state => (state.notice === shown ? { notice: null } : {})),
  )
  const diffRef = useRef<HTMLDivElement>(null)
  const appRef = useRef<HTMLDivElement>(null)
  const preferences = usePreferences()

  const changes = status.data?.outcome === "available" ? status.data : null
  const opener = useFileOpener(environmentId, changes?.workspacePrefix ?? null)
  const copyPath = useCopyPath()
  const sieve = useSieve({
    reviewKey,
    environmentId,
    changes,
    placeholder:
      changes !== null ? "No changes" : status.error === null ? "Loading…" : "Not available",
    opener,
    onCopy: copyPath.copy,
    onEscape,
  })
  const { activeListRef } = sieve
  const isCommitOpenRef = useRef(isCommitOpen)
  const focusCommitPanel = useCallback(
    () => focusElement(diffRef.current?.querySelector("[role=dialog] input") ?? null),
    [],
  )
  const focusActiveList = useCallback(() => focusElement(activeListRef.current), [activeListRef])
  useEffect(() => {
    // The open commit panel takes the focus, since it is what the user writes in.
    focusAppRef.current = () => (isCommitOpenRef.current ? focusCommitPanel() : focusActiveList())
    return () => {
      focusAppRef.current = null
    }
  }, [focusAppRef, focusActiveList, focusCommitPanel])
  useEffect(() => {
    const wasOpen = isCommitOpenRef.current
    isCommitOpenRef.current = isCommitOpen
    // The panel that had the focus is gone, so the list takes it back.
    if (wasOpen && !isCommitOpen) focusActiveList()
  }, [isCommitOpen, focusActiveList])

  if (status.data?.outcome === "not_applicable") {
    return <p className="p-3 text-xs text-muted-foreground">{status.data.message}</p>
  }

  const stagedCount = changes === null ? null : changes.stagedCount
  // Opens even with nothing staged, to amend the last commit's message.
  const canOpenCommit = stagedCount !== null && (stagedCount > 0 || last !== null)
  const openCommit = () => {
    // An open panel, which the lists beside it can leave, keeps its error and takes the focus back.
    if (isCommitOpen) {
      focusCommitPanel()
      return
    }
    if (!canOpenCommit) return
    updateCommitState(reviewKey, () => ({ isOpen: true, error: null }))
  }
  const closeCommit = () => updateCommitState(reviewKey, () => ({ isOpen: false }))
  const changeCommitDraft = (draft: CommitDraft) =>
    updateCommitState(reviewKey, state => ({
      draft,
      isAmendDropped: draft.amendOf === state.draft.amendOf && state.isAmendDropped,
    }))
  // Shortcuts of the whole app, which skip a press that a list already handled or that its target takes, such as a letter typed in the commit message.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return
    if (event.target instanceof Element && isKeyOfTarget(event.target, event.key)) return
    const action = toAppKeyAction(event)
    if (action === null) return
    event.preventDefault()
    if (action.kind === "view") toggleDiffView(action.option)
    else if (action.kind === "zoom") zoomDiff(action.zoom)
    else if (action.kind === "layout") toggleLayout()
    else if (action.kind === "commit") openCommit()
    else {
      const pane = diffRef.current
      pane?.scrollBy({ top: action.direction * pane.clientHeight * diffPageFraction })
    }
  }

  return (
    // Takes the focus on a click outside the lists and the controls, such as in the diff, so that the app's shortcuts work there.
    <div
      ref={appRef}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="flex h-full min-h-0 flex-col outline-none"
    >
      <TopBar
        sync={{
          environmentId,
          upstream: changes?.upstream,
          branch: changes?.branch,
          remotes: changes?.remotes,
          pushTarget: changes?.pushTarget,
        }}
        viewSwitch={{
          isCommitOpen,
          canOpenCommit,
          isCommitting: commitState.isCommitting,
          onChanges: isCommitOpen ? closeCommit : focusActiveList,
          onCommit: openCommit,
        }}
      />
      <Panels
        layout={layout}
        diffRef={diffRef}
        preferences={preferences}
        unstaged={sieve.unstaged}
        staged={sieve.staged}
        onToggleLayout={toggleLayout}
        focusApp={() => {
          if (!appRef.current?.contains(document.activeElement)) focusAppRef.current?.()
        }}
        commitTitle={isCommitOpen ? toCommitTitle(commitState.draft, stagedCount) : null}
        commitNotice={commitNotice?.text ?? null}
      >
        {isCommitOpen ? (
          <CommitPanel
            draft={commitState.draft}
            onDraftChange={changeCommitDraft}
            stagedCount={stagedCount}
            last={last}
            isCommitting={commitState.isCommitting}
            error={commitState.error}
            isAmendDropped={commitState.isAmendDropped}
            onCommit={() =>
              void runCommit(reviewKey, draft =>
                commit.mutate({
                  environmentId,
                  message: toDraftMessage(draft),
                  amendOf: draft.amendOf,
                }),
              )
            }
            onClose={closeCommit}
          />
        ) : changes === null ? (
          status.error === null ? (
            <p className="p-3 text-xs text-muted-foreground">Loading…</p>
          ) : (
            <p className="p-3 text-xs text-destructive">{status.error.message}</p>
          )
        ) : (
          <>
            {status.error !== null && (
              <p className="px-3 pt-3 text-xs text-destructive">
                Could not refresh the changes: {status.error.message}
              </p>
            )}
            {changes.truncated && (
              <p className="px-3 pt-3 text-xs text-muted-foreground">
                Some changes may not be listed.
              </p>
            )}
            <DiffPane
              environmentId={environmentId}
              side={sieve.activeSide}
              paths={sieve.getSelectedPaths()}
              enabled={isVisible}
              view={preferences}
              headers={{
                opener,
                copiedPaths: copyPath.copiedPaths,
                onCopy: copyPath.copy,
              }}
            />
          </>
        )}
      </Panels>
    </div>
  )
}
