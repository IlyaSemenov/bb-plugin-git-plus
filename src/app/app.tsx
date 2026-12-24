// The review in one environment, shared by Changes, Commit and Log.

import { experimental_useRpcMutation, experimental_useRpcQuery } from "@get-bb/plugin-sdk/app"
import { type KeyboardEvent, type RefObject, useCallback, useEffect, useRef } from "react"

import type { DiffSelection } from "../contracts/changes"
import { serverContract } from "../contracts/server"

import { copyText } from "./bb/clipboard"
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
import { useHistory } from "./log/use-history"
import { NoChanges } from "./no-changes"
import { useNoticeExpiry } from "./notice"
import { toggleDiffView, togglePairRenames, usePreferences, zoomDiff } from "./preferences"
import { isApple } from "./shortcuts"
import { useSieve } from "./sieve/use-sieve"
import { selectLogCommit, showView, useView, type View } from "./view"

/** The fraction of the diff pane's height that Space and Page Down scroll, keeping a few lines of context. */
const diffPageFraction = 0.9

/** Whether the browser should copy selected diff text instead of the commit SHA. */
function hasDiffSelection(pane: HTMLElement | null) {
  const selection = window.getSelection()
  if (!pane || !selection?.rangeCount) return false
  // A composed range places text inside bb's shadow DOM at its host in the diff pane.
  const range = selection.getComposedRanges?.()[0] ?? selection.getRangeAt(0)
  return !selection.isCollapsed && pane.contains(range.startContainer)
}

/** Returns a key that tells the changes of `selection` apart from those of another selection. */
function toDiffSelectionKey(selection: DiffSelection) {
  const paths = selection.paths === "all" ? "all" : selection.paths.join("\0")
  return `${"sha" in selection ? selection.sha : selection.side}\0${paths}`
}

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
  /** Called on Esc anywhere in Changes. */
  onEscape(): void
}) {
  const preferences = usePreferences()
  const { pairRenames } = preferences
  const status = experimental_useRpcQuery({
    contract: serverContract,
    method: "status",
    input: { environmentId, pairRenames },
    enabled: isVisible,
  })
  // Keeps the previous lists and their selection while the new pairing mode loads.
  const lastStatus = useRef<{ data: NonNullable<typeof status.data>; pairRenames: boolean }>(null)
  if (status.data !== undefined) lastStatus.current = { data: status.data, pairRenames }
  const statusData = lastStatus.current?.data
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
  const isLastLoaded = lastCommit.data !== undefined
  const { view, cursor } = useView(reviewKey, isLastLoaded ? (last?.sha ?? null) : undefined)
  const isCommitOpen = view === "commit"
  // An amend that the user chose stays with its commit: when another one becomes the last, the amend turns off and the user chooses again.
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
  /** Brings the focus into the app when it is elsewhere, for a button that does not take it. */
  const focusApp = () => {
    if (!appRef.current?.contains(document.activeElement)) focusAppRef.current?.()
  }

  const changes = statusData?.outcome === "available" ? statusData : null
  const opener = useFileOpener(environmentId, changes?.workspacePrefix ?? null)
  const copyPath = useCopyPath()
  const sieve = useSieve({
    reviewKey,
    environmentId,
    layout,
    unstagedShare: preferences.unstagedShare,
    changes,
    // How the shown changes were read rather than the preference, which they follow once they load.
    isPairingShown: lastStatus.current?.pairRenames ?? pairRenames,
    onTogglePairing: () => {
      focusApp()
      togglePairRenames()
    },
    placeholder:
      changes !== null ? <NoChanges /> : status.error === null ? "Loading…" : "Not available",
    opener,
    onCopy: copyPath.copy,
  })
  const log = useHistory({
    reviewKey,
    environmentId,
    layout,
    commitsShare: preferences.commitsShare,
    wideCommitsShare: preferences.wideCommitsShare,
    tip: view === "log" ? (last?.sha ?? null) : null,
    cursor,
    onSelect: (tip, next) => selectLogCommit(reviewKey, tip, next),
    enabled: isVisible,
    placeholder: isLastLoaded ? "No commits" : "Loading…",
    error:
      lastCommit.error?.message ??
      (lastCommit.data?.outcome === "not_applicable" ? lastCommit.data.message : null),
    onCopy: copyPath.copy,
  })
  const activeListRef = view === "log" ? log.activeListRef : sieve.activeListRef
  const focusView = useCallback(
    () =>
      isCommitOpen
        ? focusElement(diffRef.current?.querySelector("[role=dialog] input") ?? null)
        : focusElement(activeListRef.current),
    [isCommitOpen, activeListRef],
  )
  const previousView = useRef(view)
  useEffect(() => {
    focusAppRef.current = focusView
    // A view change replaces the focused panel, including when a successful commit closes its form.
    if (previousView.current !== view) focusView()
    previousView.current = view
    return () => {
      focusAppRef.current = null
    }
  }, [focusAppRef, focusView, view])
  const logSelection = log.sha === null ? null : { sha: log.sha, paths: log.paths }
  // The commit form shows no diff, which does not need the paths of a potentially large selection.
  const changesSelection =
    view === "changes" ? { side: sieve.activeSide, ...sieve.getSelection() } : null
  const diffSelection = view === "log" ? logSelection : changesSelection
  const diffSelectionKey = diffSelection === null ? null : toDiffSelectionKey(diffSelection)
  // Starts the diff of other changes at its top, but not a refresh of the same ones.
  useEffect(() => {
    diffRef.current?.scrollTo(0, 0)
  }, [view, diffSelectionKey])

  if (statusData?.outcome === "not_applicable") {
    return <p className="p-3 text-xs text-muted-foreground">{statusData.message}</p>
  }

  const stagedCount = changes === null ? null : changes.stagedCount
  // Opens even with nothing staged, to amend the last commit's message.
  const canOpenCommit = stagedCount !== null && (stagedCount > 0 || last !== null)
  const selectView = (next: View) => {
    if (commitState.isCommitting) return
    if (next === view) {
      focusView()
      return
    }
    if (next === "commit") {
      if (!canOpenCommit) return
      updateCommitState(reviewKey, () => ({ error: null }))
    }
    showView(reviewKey, next)
  }
  const headers = { opener, copiedPaths: copyPath.copiedPaths, onCopy: copyPath.copy }
  const changeCommitDraft = (draft: CommitDraft) =>
    updateCommitState(reviewKey, state => ({
      draft,
      isAmendDropped: draft.amendOf === state.draft.amendOf && state.isAmendDropped,
    }))
  // Shortcuts of the whole app, which skip a press that a list already handled or that its target takes, such as a letter typed in the commit message.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return
    if (event.target instanceof Element && isKeyOfTarget(event.target, event.key)) return
    const action = toAppKeyAction(event, view, isApple)
    if (action === null) return
    switch (action.kind) {
      case "copySha":
        if (log.sha === null || hasDiffSelection(diffRef.current)) return
        void copyText(log.sha, "Could not copy the commit SHA")
        break
      case "toggleDiffOption":
        toggleDiffView(action.option)
        break
      case "zoom":
        zoomDiff(action.zoom)
        break
      case "togglePairRenames":
        togglePairRenames()
        break
      case "layout":
        toggleLayout()
        break
      case "leave":
        onEscape()
        break
      case "selectView":
        if (event.key === "Escape") event.stopPropagation()
        selectView(action.view)
        break
      case "scroll": {
        const pane = diffRef.current
        pane?.scrollBy({ top: action.direction * pane.clientHeight * diffPageFraction })
        break
      }
      default:
        return action satisfies never
    }
    event.preventDefault()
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
          view,
          canOpenCommit,
          isCommitting: commitState.isCommitting,
          onSelect: selectView,
        }}
      />
      <Panels
        layout={layout}
        diffRef={diffRef}
        preferences={preferences}
        listPane={view === "log" ? log.lists : sieve.lists}
        onToggleLayout={toggleLayout}
        focusApp={focusApp}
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
            onClose={() => selectView("changes")}
          />
        ) : view === "log" ? (
          logSelection !== null && (
            <>
              {log.truncated && (
                <p className="px-3 pt-3 text-xs text-muted-foreground">
                  Some files of the commit may not be listed.
                </p>
              )}
              <DiffPane
                environmentId={environmentId}
                selection={logSelection}
                enabled={isVisible}
                scrollRef={diffRef}
                view={preferences}
                headers={headers}
              />
            </>
          )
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
            {changesSelection !== null && (
              <DiffPane
                environmentId={environmentId}
                selection={changesSelection}
                enabled={isVisible}
                scrollRef={diffRef}
                view={preferences}
                headers={headers}
              />
            )}
          </>
        )}
      </Panels>
    </div>
  )
}
