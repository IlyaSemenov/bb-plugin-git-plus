// The diffs of the selected changes or commit.

import {
  experimental_Diff as Diff,
  experimental_Icon as Icon,
  experimental_useRpcQuery,
} from "@get-bb/plugin-sdk/app"
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useMemo,
  useRef,
  useState,
} from "react"

import {
  type ChangeKind,
  type DiffComparison,
  type Diffs,
  type DiffSelection,
  type FileDiff,
  maxSelectedPaths,
} from "../contracts/changes"
import { serverContract } from "../contracts/server"

import type { FileOpener } from "./bb/open-file"
import { useDiffExpansion } from "./diff-expansion"
import { DiffSeparator } from "./diff-separator"
import { DiffWindow } from "./diff-window"
import { NoChanges } from "./no-changes"
import { toPatchRendering } from "./patch-rendering"
import { defaultDiffFontSize, type Preferences } from "./preferences"
import { WithTooltip } from "./with-tooltip"

interface DiffPaneProps {
  environmentId: string
  selection: DiffSelection
  /** Whether the tab is visible and should load patches and track scrolling. */
  enabled: boolean
  /** The scroll pane that determines which parts of the diff to mount. */
  scrollRef: RefObject<HTMLDivElement | null>
  /** How the diffs show. */
  view: DiffView
  /** What the header of each file offers: copying its path, and opening its working copy in Changes. */
  headers: FileHeaderActions
}

/** The preferences of how the diffs show. */
type DiffView = Pick<Preferences, "wrap" | "split" | "lineNumbers" | "diffFontSize">

/** bb's line height in pixels for a given font size. */
function toLineHeight(size: number) {
  return Math.round(size * 1.5)
}

/**
 * The style that sets the font size of the diffs within an element to `size` pixels, which {@link zoomedDiffClass} passes to bb's diffs, or none at the default size, which leaves bb's own.
 *
 * bb's renderer reads `--diffs-font-size` and `--diffs-line-height` inside its shadow root; the SDK does not offer a size, so a renderer that stops reading them leaves the default size.
 */
function toDiffFontStyle(size: number) {
  if (size === defaultDiffFontSize) return undefined
  return {
    "--git-plus-diff-font-size": `${size}px`,
    "--git-plus-diff-line-height": `${toLineHeight(size)}px`,
  } as CSSProperties
}

/** The class of a zoomed diff, which sets the size on every element inside it, since bb's diff sets its own in the inline style of an inner element, hence `!important`. */
const zoomedDiffClass =
  "**:[--diffs-font-size:var(--git-plus-diff-font-size)]! **:[--diffs-line-height:var(--git-plus-diff-line-height)]!"

/** The environment, comparison, visibility and scroll pane shared by all files in the diff. */
type DiffSource = Pick<DiffPaneProps, "environmentId" | "scrollRef" | "enabled"> & {
  comparison: DiffComparison
}

/** The actions of a file's header, and the paths that were just copied, which their headers mark. */
interface FileHeaderActions {
  opener: FileOpener
  copiedPaths: ReadonlySet<string>
  onCopy(paths: readonly string[]): void
}

/**
 * Shows the diffs of the selected changes or commit.
 *
 * While another selection in the same change list or commit loads, it keeps the previous diffs dimmed to avoid a flash on every move.
 * Switching lists or commits hides the previous diffs because they could show the same files at a different revision.
 */
export function DiffPane({
  environmentId,
  selection,
  enabled,
  scrollRef,
  view,
  headers,
}: DiffPaneProps) {
  const comparison = "sha" in selection ? { sha: selection.sha } : { side: selection.side }
  const { paths } = selection
  const isSendable = paths === "all" || (paths.length > 0 && paths.length <= maxSelectedPaths)
  const query = experimental_useRpcQuery({
    contract: serverContract,
    method: "diff",
    // The query is disabled for a selection that the request does not take, so it is never sent.
    input: { environmentId, ...selection },
    enabled: enabled && isSendable,
  })
  // Also the key of the shown files, so that a file expanded in one list starts collapsed in the other.
  const listKey = `${environmentId}\0${"sha" in selection ? selection.sha : selection.side}`
  const source = { environmentId, comparison, scrollRef, enabled }
  const last = useRef<{ listKey: string; data: NonNullable<typeof query.data> } | null>(null)
  if (query.data !== undefined) last.current = { listKey, data: query.data }

  if (paths !== "all" && paths.length === 0) {
    return (
      <Message>
        <NoChanges />
      </Message>
    )
  }
  if (!isSendable) {
    return <Message>Select at most {maxSelectedPaths} entries to see their diffs.</Message>
  }
  if (query.data === undefined) {
    if (query.error !== null) return <Message isError>{query.error.message}</Message>
    // Another selection's diffs stand in only while this one's first read is in progress, not while it waits for the connection.
    const previous =
      query.isFetching && last.current?.listKey === listKey ? last.current.data : undefined
    if (previous === undefined || previous.outcome === "not_applicable") {
      return <Message>Loading…</Message>
    }
    return (
      <Files
        key={listKey}
        source={source}
        diffs={previous}
        isStale
        refreshError={null}
        view={view}
        headers={headers}
      />
    )
  }
  if (query.data.outcome === "not_applicable") return <Message>{query.data.message}</Message>
  return (
    <Files
      key={listKey}
      source={source}
      diffs={query.data}
      isStale={false}
      refreshError={query.error === null ? null : query.error.message}
      view={view}
      headers={headers}
    />
  )
}

function Files({
  source,
  diffs,
  isStale,
  refreshError,
  view,
  headers,
}: {
  source: DiffSource
  diffs: Diffs
  isStale: boolean
  refreshError: string | null
  view: DiffView
  headers: FileHeaderActions
}) {
  return (
    <div
      className={`flex flex-col gap-3 p-3 ${isStale ? "opacity-60" : ""}`}
      style={toDiffFontStyle(view.diffFontSize)}
    >
      {refreshError !== null && (
        <p className="text-xs text-destructive">Could not refresh the diff: {refreshError}</p>
      )}
      {diffs.files.length === 0 && (
        <p className="text-xs">
          <NoChanges />
        </p>
      )}
      {diffs.files.map(file => (
        <FileDiffView
          key={file.path}
          source={source}
          file={file}
          // bb opens the working copy, which may have nothing in common with the historical file.
          canOpen={!("sha" in source.comparison) && headers.opener.canOpen(file)}
          view={view}
          headers={headers}
        />
      ))}
      {diffs.truncated && (
        <p className="text-xs text-muted-foreground">
          Some changes of the selection may not be shown.
        </p>
      )}
    </div>
  )
}

/** The words before the path that a file came from, which git reports for a rename and for a copy alone. */
function toOriginLabel(kind: ChangeKind) {
  return kind === "copied" ? "Copied from" : "Renamed from"
}

/** One file's diff under a header: its path, which a click opens in Changes when the file has a working copy, a button that copies the path, and under them the path that a renamed or copied file came from. */
function FileDiffView({
  source,
  file,
  canOpen,
  view,
  headers,
}: {
  source: DiffSource
  file: FileDiff
  canOpen: boolean
  view: DiffView
  headers: FileHeaderActions
}) {
  const isCopied = headers.copiedPaths.has(file.path)
  return (
    <div className="overflow-clip rounded-lg border border-border">
      <div className="border-b border-border bg-surface-raised px-3 py-2">
        {/* The path breaks at any character, like the path the file came from, so that a narrow panel cuts neither of them and fills each line, and the copy button follows its last line. */}
        <div className="font-mono text-xs leading-4 break-all">
          {/* The tooltips name no keys: O and ⌘C act on the list's selection rather than on this file, such as when a directory is selected. */}
          {canOpen ? (
            <WithTooltip text="Open file">
              {/* An inline span rather than a button, whose box would push the copy button to a line of its own. */}
              <span
                role="button"
                tabIndex={-1}
                onClick={() => headers.opener.open(file.path)}
                className="cursor-pointer text-file-accent hover:underline"
              >
                {file.path}
              </span>
            </WithTooltip>
          ) : (
            <span>{file.path}</span>
          )}
          {/* The negative margin keeps the button, taller than a line, from spreading the lines of the path apart. */}
          <WithTooltip text="Copy file path">
            <button
              type="button"
              tabIndex={-1}
              aria-label={isCopied ? "Copied" : "Copy file path"}
              onClick={() => headers.onCopy([file.path])}
              className="-my-0.5 ml-1.5 inline-flex size-5 cursor-pointer items-center justify-center rounded align-top text-muted-foreground hover:bg-state-hover hover:text-foreground"
            >
              <Icon name={isCopied ? "Check" : "Copy"} className="size-3.5" aria-hidden />
            </button>
          </WithTooltip>
        </div>
        {/* The original path wraps on a line of its own, so that its directories stay visible in a narrow panel, and breaks at any character, unlike the words before it. */}
        {file.origPath !== undefined && (
          <div className="text-[11px] wrap-anywhere text-muted-foreground">
            {/* Fainter than the path, so that the words do not read as a part of it. */}
            <span className="text-subtle-foreground/65">{toOriginLabel(file.kind)}</span>{" "}
            <span className="font-mono break-all">{file.origPath}</span>
          </div>
        )}
      </div>
      {file.outcome === "patch" ? (
        <PatchView source={source} file={file} view={view} />
      ) : file.outcome === "omitted" ? (
        <p className="px-3 py-2 text-xs text-muted-foreground">The diff is too large to show.</p>
      ) : (
        <p className="px-3 py-2 text-xs text-destructive">{file.message}</p>
      )}
    </div>
  )
}

interface PatchProps {
  source: DiffSource
  file: Extract<FileDiff, { outcome: "patch" }>
  view: DiffView
}

/** Shows a patch in bb's viewer or, for a large patch, in blocks of unified plain text until the user asks for bb's viewer. */
function PatchView({ source, file, view }: PatchProps) {
  const rendering = useMemo(() => toPatchRendering(file.patch), [file.patch])
  // Kept across refreshes of the patch, so that a file the user asked to see in bb's viewer stays in it.
  const [isForced, setIsForced] = useState(false)
  const lineHeight = toLineHeight(view.diffFontSize)
  if (rendering.kind === "highlighted" || isForced) {
    const lines =
      rendering.kind === "highlighted"
        ? rendering.lines
        : rendering.blocks.reduce((sum, block) => sum + block.lines, 0)
    return (
      <DiffWindow
        enabled={source.enabled}
        scrollRef={source.scrollRef}
        estimatedHeight={lines * lineHeight}
      >
        <HighlightedPatch source={source} file={file} view={view} />
      </DiffWindow>
    )
  }
  return (
    <div className="bg-background">
      <DiffSeparator edge="top" fontSize={view.diffFontSize}>
        <span>This diff is large or has very long lines, so it appears as plain text.</span>
        <button
          type="button"
          tabIndex={-1}
          className="cursor-pointer text-foreground hover:underline"
          onClick={() => setIsForced(true)}
        >
          Render anyway
        </button>
      </DiffSeparator>
      <div
        className={`overflow-x-auto px-3 py-2 font-mono ${view.wrap ? "whitespace-pre-wrap wrap-anywhere" : "whitespace-pre"}`}
        style={{ fontSize: view.diffFontSize, lineHeight: `${lineHeight}px` }}
      >
        {rendering.blocks.map(({ text, lines }, index) => (
          <DiffWindow
            key={index}
            enabled={source.enabled}
            scrollRef={source.scrollRef}
            estimatedHeight={lines * lineHeight}
          >
            {text}
          </DiffWindow>
        ))}
      </div>
    </div>
  )
}

/** A mounted bb viewer, with on-demand expansion scoped to its lifetime. */
function HighlightedPatch({ source, file, view }: PatchProps) {
  const expansion = useDiffExpansion({
    enabled: source.enabled,
    environmentId: source.environmentId,
    comparison: source.comparison,
    path: file.path,
    origPath: file.origPath,
    patch: file.patch,
  })
  const { possibleTailAfter } = file
  return (
    <div {...expansion.containerProps}>
      <Diff
        patch={file.patch}
        path={file.path}
        view={view.split ? "split" : "unified"}
        overflow={view.wrap ? "wrap" : "scroll"}
        showLineNumbers={view.lineNumbers}
        experimental_fullFileContents={expansion.texts}
        className={view.diffFontSize === defaultDiffFontSize ? undefined : zoomedDiffClass}
      />
      {/* Match bb's separator outside its shadow root until bb has both texts and can render it itself. */}
      {possibleTailAfter !== undefined && expansion.texts === undefined && (
        <DiffSeparator
          edge="bottom"
          fontSize={view.diffFontSize}
          onClick={() => expansion.onTailClick(possibleTailAfter)}
        >
          Show remaining lines
        </DiffSeparator>
      )}
    </div>
  )
}

function Message({ children, isError = false }: { children: ReactNode; isError?: boolean }) {
  return (
    <p className={`px-3 py-3 text-xs ${isError ? "text-destructive" : "text-muted-foreground"}`}>
      {children}
    </p>
  )
}
