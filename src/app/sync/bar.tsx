// The bar above the lists that fetches, pulls, and pushes, with what the last command said.

import { experimental_Icon as Icon, experimental_useRpcMutation } from "@get-bb/plugin-sdk/app"
import { useState } from "react"

import { serverContract } from "../../contracts/server"
import { type SyncCommand, type SyncRequest, toSyncArgs, type Upstream } from "../../contracts/sync"
import { useNoticeExpiry } from "../notice"
import { WithTooltip } from "../with-tooltip"

import { SyncConfirmDialog } from "./confirm-dialog"
import { SyncOptions } from "./options"
import { readRememberedReconcile, rememberReconcile } from "./remembered-reconcile"
import { cancelSync, runSync, updateSyncState, useSyncState } from "./store"
import { toUpstreamText } from "./upstream-text"

/** How long a sync button shows a checkmark in place of its icon after its command succeeds. */
const successMarkMs = 1000

/** A button of the bar. */
interface SyncButton {
  command: SyncCommand
  icon: string
  label: string
  /** Whether the command runs only once the user confirms it, since it changes the branch or the remote. */
  confirms: boolean
}

/** The buttons of the bar. */
const buttons: readonly SyncButton[] = [
  { command: "fetch", icon: "ArrowReloadHorizontal", label: "Fetch", confirms: false },
  { command: "pull", icon: "ArrowDown", label: "Pull", confirms: true },
  { command: "push", icon: "ArrowUp", label: "Push", confirms: true },
]

/** Returns the request of `command` that runs, or that its dialog opens with, in `environmentId`: the remembered way to reconcile for Pull, and no option for the others. */
function toInitialRequest(command: SyncCommand, environmentId: string): SyncRequest {
  switch (command) {
    case "fetch":
      return { command }
    case "pull":
      // Read on each opening, so that the dialog opens with what another window confirmed last too.
      return { command, reconcile: readRememberedReconcile(environmentId) }
    case "push":
      return { command, forceWithLease: false, destination: null }
    default:
      return command satisfies never
  }
}

/** The number of commits that the button of `command` shows, as the last status counted them: those that the branch is behind its upstream for Pull, and ahead of it for Push; null when there are none to show. */
function toCommitCount(command: SyncCommand, upstream: Upstream | undefined) {
  const counts = upstream?.counts
  if (counts == null) return null
  const count = command === "pull" ? counts.behind : command === "push" ? counts.ahead : 0
  return count > 0 ? count : null
}

/**
 * The bar above the lists with Fetch, Pull, and Push, each of which runs its git command in `environmentId` or cancels it while it runs.
 *
 * Pull and Push run once the user confirms them in a dialog: Pull's opens with the way to reconcile that it last confirmed in the environment, and Push's opens as plain `git push`.
 * A failed command's output shows below the bar until the next command starts or the user dismisses it.
 */
export function SyncBar({
  environmentId,
  upstream,
  branch,
  remotes,
  pushTarget,
}: {
  environmentId: string
  /** How the branch differs from its upstream, as the status last read it, or undefined until a status is read. */
  upstream: Upstream | undefined
  /** Whether HEAD is detached, as the status last read it, or undefined until a status is read. */
  branch: string | null | undefined
  /** The remotes of the repository, as the status last read them, or undefined until a status is read. */
  remotes: readonly string[] | undefined
  /** Where `git push` pushes the branch, such as `origin/main`, as the status last read it, null when git names none, or undefined until a status is read. */
  pushTarget: string | null | undefined
}) {
  const sync = experimental_useRpcMutation({ contract: serverContract, method: "sync" })
  const cancel = experimental_useRpcMutation({ contract: serverContract, method: "cancelSync" })
  const { running, error, notice } = useSyncState(environmentId)
  // The command that the dialog asks for, with the options chosen so far.
  const [confirming, setConfirming] = useState<{ label: string; request: SyncRequest } | null>(null)
  const succeeded = notice && "succeeded" in notice ? notice.succeeded : null
  useNoticeExpiry(
    notice,
    // Clears only this notice, not one of a later command.
    shown =>
      updateSyncState(environmentId, state => (state.notice === shown ? { notice: null } : {})),
    succeeded ? successMarkMs : undefined,
  )
  const start = (request: SyncRequest) =>
    void runSync(environmentId, request.command, runId =>
      sync.mutate({ environmentId, request, runId }),
    )

  return (
    <>
      <div className="flex items-center gap-1 border-b border-border bg-surface-raised px-3 py-[3px] select-none">
        {buttons.map(button => {
          const { command, icon, label } = button
          const count = toCommitCount(command, upstream)
          const isRunning = running?.command === command
          const cancelLabel = isRunning ? `Cancel git ${command}` : undefined
          return (
            <WithTooltip key={command} text={cancelLabel ?? `git ${command}`}>
              <button
                // If the command ends during a click on Cancel, releasing the mouse must not start it again.
                key={isRunning ? running.runId : command}
                type="button"
                tabIndex={-1}
                aria-label={cancelLabel}
                disabled={running !== null && !isRunning}
                // Keeps the focus in the lists.
                onMouseDown={event => event.preventDefault()}
                onClick={() => {
                  if (isRunning) {
                    void cancelSync(environmentId, runId => cancel.mutate({ runId }))
                    return
                  }
                  const request = toInitialRequest(command, environmentId)
                  if (button.confirms) setConfirming({ label, request })
                  else start(request)
                }}
                className="group/sync flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-xs hover:bg-state-hover disabled:cursor-default disabled:text-muted-foreground disabled:hover:bg-transparent"
              >
                {isRunning ? (
                  <>
                    <Icon name="Spinner" className="size-3.5 group-hover/sync:hidden" aria-hidden />
                    <Icon
                      name="X"
                      className="hidden size-3.5 text-destructive group-hover/sync:block"
                      aria-hidden
                    />
                  </>
                ) : (
                  <Icon
                    name={succeeded === command ? "Check" : icon}
                    className="size-3.5"
                    aria-hidden
                  />
                )}
                {label}
                {count !== null && (
                  <span className="rounded bg-state-hover px-1 tabular-nums">{count}</span>
                )}
              </button>
            </WithTooltip>
          )
        })}
        <span role="status" className="sr-only">
          {succeeded && `git ${succeeded} succeeded`}
        </span>
      </div>
      {notice && "text" in notice && (
        <div role="alert" className="border-b border-border px-3 py-2 text-xs text-destructive">
          {notice.text}
        </div>
      )}
      {confirming !== null && (
        <SyncConfirmDialog
          label={confirming.label}
          description={
            upstream === undefined || branch === undefined
              ? null
              : toUpstreamText(upstream, branch === null)
          }
          gitCommand={["git", ...toSyncArgs(confirming.request)].join(" ")}
          onConfirm={() => {
            // Another tab of the environment may have started a command while the dialog was open.
            if (running === null) {
              const { request } = confirming
              if (request.command === "pull") rememberReconcile(environmentId, request.reconcile)
              start(request)
            }
          }}
          onClose={() => setConfirming(null)}
        >
          <SyncOptions
            request={confirming.request}
            branch={branch}
            remotes={remotes}
            pushTarget={pushTarget}
            onChange={request => setConfirming({ ...confirming, request })}
          />
        </SyncConfirmDialog>
      )}
      {error !== null && (
        <section
          role="alert"
          className="flex max-h-40 min-h-0 flex-col gap-1 border-b border-border px-3 py-2 text-xs"
        >
          <div className="flex items-center gap-1 font-medium text-destructive">
            <Icon name="AlertTriangle" className="size-3.5 shrink-0" aria-hidden />
            <span className="flex-1">
              git {error.command} {error.isOutcomeUnknown ? "outcome unknown" : "failed"}
            </span>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Dismiss"
              onMouseDown={event => event.preventDefault()}
              onClick={() => updateSyncState(environmentId, () => ({ error: null }))}
              className="flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-state-hover"
            >
              <Icon name="X" className="size-3.5" aria-hidden />
            </button>
          </div>
          <pre className="min-h-0 overflow-auto font-mono leading-snug whitespace-pre-wrap">
            {error.message}
          </pre>
        </section>
      )}
    </>
  )
}
