import { experimental_useRpcQuery } from "@get-bb/plugin-sdk/app"
import { type KeyboardEvent, useId, useLayoutEffect, useRef } from "react"

import { logPageSize } from "../../contracts/log"
import { serverContract } from "../../contracts/server"

import { type LogCursor, moveLogCursor } from "./cursor"
import { formatLocalTime } from "./time"

/** The commit list and the revision whose diff belongs beside it, or null until a commit is selected. */
export function useLog({
  environmentId,
  tip,
  cursor,
  onSelect,
  enabled,
  placeholder,
  error,
  onFocus,
  onSwitch,
}: {
  environmentId: string
  /** The current tip, or null outside Log, during loading or on an unborn branch. */
  tip: string | null
  cursor: LogCursor
  onSelect(tip: string, cursor: LogCursor): void
  enabled: boolean
  /** What to show while the tip loads or the branch has no commits. */
  placeholder: string
  /** A failure to read the tip, shown above any cached commits. */
  error: string | null
  /** Called when the list takes focus. */
  onFocus(): void
  /** Called on Tab and Shift+Tab, which move focus to the commit's files. */
  onSwitch(): void
}) {
  const listRef = useRef<HTMLDivElement>(null)
  const selectedRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const { skip, index } = cursor
  const page = experimental_useRpcQuery({
    contract: serverContract,
    method: "log",
    input: { environmentId, tip: tip ?? "", skip },
    enabled: enabled && tip !== null,
  })
  const data = tip === null ? undefined : page.data
  const commits = data?.outcome === "available" ? data.commits : []
  const hasMore = data?.outcome === "available" && data.hasMore
  const failure =
    error ??
    (tip === null ? null : page.error?.message) ??
    (data?.outcome === "not_applicable" ? data.message : null)
  const selected = commits[index]
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    if (!selected) list.scrollTop = 0
    else selectedRef.current?.scrollIntoView({ block: "nearest" })
  }, [selected?.sha])
  const select = (next: LogCursor) => {
    listRef.current?.focus()
    if (tip !== null) onSelect(tip, next)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key === "Tab") {
      event.preventDefault()
      onSwitch()
      return
    }
    if (event.shiftKey) return
    const next = moveLogCursor(cursor, event.key, commits.length, hasMore)
    if (next) {
      event.preventDefault()
      select(next)
    }
  }
  const list = (
    <>
      {failure && (
        <p
          role="alert"
          className="max-h-20 overflow-auto px-3 py-2 text-xs wrap-anywhere text-destructive"
        >
          {failure}
        </p>
      )}
      <div
        ref={listRef}
        role="listbox"
        aria-label="Commit history"
        aria-activedescendant={selected ? `${id}-${index}` : undefined}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        className="group/log min-h-0 flex-1 overflow-auto text-xs outline-none select-none"
      >
        {commits.map(({ sha, subject, author, authoredAt }, row) => (
          <div
            key={sha}
            ref={row === index ? selectedRef : null}
            id={`${id}-${row}`}
            role="option"
            aria-selected={row === index}
            onClick={() => select({ skip, index: row })}
            className={`cursor-default px-3 py-1 ${
              row === index
                ? "bg-state-active group-focus/log:bg-file-accent group-focus/log:text-primary-foreground"
                : "hover:bg-state-hover"
            }`}
          >
            <div className="truncate font-medium">{subject || "(no subject)"}</div>
            <div
              className={`flex flex-wrap items-baseline gap-x-2 text-[11px] text-muted-foreground/80 ${row === index ? "group-focus/log:text-inherit" : ""}`}
            >
              <span className="flex min-w-0 flex-[1_1_8rem] items-baseline gap-1">
                <code className="rounded-sm bg-current/8 px-1 font-mono">{sha.slice(0, 8)}</code>
                <span aria-hidden>·</span>
                <span className="truncate">{author}</span>
              </span>
              <time className="tabular-nums" dateTime={authoredAt}>
                {formatLocalTime(authoredAt)}
              </time>
            </div>
          </div>
        ))}
        {!commits.length && !failure && (
          <p className="px-3 py-2 text-muted-foreground">
            {tip === null ? placeholder : data ? "No commits" : "Loading…"}
          </p>
        )}
      </div>
      {(skip > 0 || hasMore) && (
        <div className="flex items-center justify-between gap-1 border-t border-border px-2 py-1 text-xs">
          <button
            type="button"
            disabled={!skip}
            className="cursor-pointer disabled:cursor-default disabled:opacity-50"
            onClick={() => select({ skip: skip - logPageSize, index: 0 })}
          >
            Newer
          </button>
          {commits.length > 0 && (
            <span className="min-w-0 truncate text-muted-foreground">
              {skip + 1}–{skip + commits.length}
            </span>
          )}
          <button
            type="button"
            disabled={!hasMore}
            className="cursor-pointer disabled:cursor-default disabled:opacity-50"
            onClick={() => select({ skip: skip + logPageSize, index: 0 })}
          >
            Older
          </button>
        </div>
      )}
    </>
  )
  return { list, listRef, sha: selected?.sha ?? null }
}
