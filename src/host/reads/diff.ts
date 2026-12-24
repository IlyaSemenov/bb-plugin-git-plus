// Reads the diff of each changed file in the workspace or a commit.

import type { Change, Diffs, FileDiff, Side } from "../../contracts/changes"
import { GitError, GitOutputTooLargeError, runGit, streamGit } from "../git"

import { createRenamePicker, toExactRenamePatch } from "./rename-patch"

/** The most bytes of JSON that the files of one diff response take; the host RPC carries at most 8 MiB of JSON. */
export const maxDiffJsonBytes = 4 * 1024 * 1024

/** The most files one diff response holds, which bounds the git processes that a selected directory starts. */
export const maxDiffFiles = 200

/** How many git processes one diff request runs at a time. */
const concurrency = 8

/** The number of context lines requested from git and used to detect a possibly hidden tail. */
const contextLines = 3

const diffOptions = [
  "--no-color",
  "--no-ext-diff",
  "--no-textconv",
  // Whole hashes, by which `toPatchRevision` tells revisions apart.
  "--full-index",
  "--src-prefix=a/",
  "--dst-prefix=b/",
]

interface CommitComparison {
  sha: string
  parent: string | null
}

/** The trees of a commit comparison, or a side of the index. */
export type Comparison = Side | CommitComparison

/** The `git diff-tree` arguments for comparing a commit with its first parent or, if it has none, the empty tree. */
export function toDiffTreeArgs({ sha, parent }: CommitComparison) {
  return ["diff-tree", "--root", "-r", "--no-commit-id", "-M", ...(parent ? [parent] : []), sha]
}

/** Whether `change` is a rename whose patch shows both of its paths. */
function isRename(change: Change): change is Change & { origPath: string } {
  return change.kind === "renamed" && change.origPath !== undefined
}

/**
 * The pathspecs that limit the diff of `change` to its files.
 *
 * A pathspec also matches the files under a directory of its path, and a deleted file and the directory that replaced it share a path, so a single path excludes that directory.
 * A rename cannot: one of its paths may lie in a directory of the other, such as `p/q` and `p`, so `createRenamePicker` picks its patch out of git's output instead.
 */
function toPathspecs(change: Change) {
  const literal = (path: string) => `:(top,literal)${path}`
  if (isRename(change)) return [literal(change.origPath), literal(change.path)]
  return change.path.endsWith("/")
    ? [literal(change.path)]
    : [literal(change.path), `:(top,literal,exclude)${change.path}/`]
}

/**
 * The operands of `git diff` that compare the two files of an unstaged rename: the original in the index and the new one in the working tree.
 *
 * Naming both files avoids another search for renames.
 */
function toUnstagedRenameOperands({ origPath, path }: { origPath: string; path: string }) {
  return [`:0:${origPath}`, "--", `:(top,literal)${path}`]
}

/** How much of a file its diff shows: its changes with the usual lines around them, or the whole file. */
type DiffExtent = "changes" | "whole"

/** The git arguments that print the diff of `change` for `comparison`. */
function toDiffArgs(comparison: Comparison, change: Change, extent: DiffExtent) {
  if (change.kind === "untracked") {
    // `git diff --no-index` reads standard input for the operand `-`, even after `--`.
    return [
      "diff",
      "--no-index",
      ...diffOptions,
      "--",
      "/dev/null",
      change.path === "-" ? "./-" : change.path,
    ]
  }
  return [
    // Prints paths with non-ASCII letters as they are, so that `createRenamePicker` finds a rename by its paths.
    "-c",
    "core.quotePath=false",
    // Prints an empty unmodified line with its space, without which bb's diff does not match it with the file's text.
    "-c",
    "diff.suppressBlankEmpty=false",
    ...(typeof comparison === "string"
      ? [
          "diff",
          ...(comparison === "staged" ? ["--cached"] : []),
          // Detect the rename even when the user's diff settings disable it.
          ...(isRename(change) ? ["-M"] : []),
        ]
      : [...toDiffTreeArgs(comparison), "--patch"]),
    ...diffOptions,
    // Overrides `diff.context` so `findPossibleTailAfter` knows how many lines git tried to include.
    // For the whole file, requests more lines than fit in the budget, since each takes at least a byte.
    `--unified=${extent === "whole" ? maxDiffJsonBytes : contextLines}`,
    ...(comparison === "unstaged" && isRename(change)
      ? toUnstagedRenameOperands(change)
      : // A copy's own diff is its addition: with its source in the pathspec, git would also print the source's unrelated changes.
        ["--", ...toPathspecs(change)]),
  ]
}

/** Reads the diff of one change. */
export async function readFileDiff(
  root: string,
  comparison: Comparison,
  change: Change,
  { extent = "changes", signal }: { extent?: DiffExtent; signal?: AbortSignal } = {},
): Promise<FileDiff> {
  const { path } = change
  const args = toDiffArgs(comparison, change, extent)
  // git lists an untracked directory, such as a nested repository, with a trailing slash, and cannot diff it.
  if (change.kind === "untracked" && path.endsWith("/")) {
    return {
      outcome: "error",
      ...change,
      message: "An untracked directory, such as a nested repository, has no diff.",
    }
  }
  try {
    if (isRename(change) && comparison !== "unstaged") {
      const picker = createRenamePicker(change.origPath, path, maxDiffJsonBytes)
      await streamGit(root, args, chunk => picker.push(chunk), { signal })
      const pick = picker.end()
      if (pick.outcome === "too_large")
        return { outcome: "omitted", ...change, reason: "too_large" }
      // git pairs the paths afresh, so another file among those it diffs could take the rename's place.
      if (pick.outcome === "missing") {
        return { outcome: "error", ...change, message: "git did not show this rename on its own." }
      }
      return toPatchDiff(change, pick.patch, extent)
    }
    const patch = await runGit(root, args, {
      signal,
      // `git diff --no-index` exits with 1 both when the files differ and when it cannot read one.
      okExitCodes: change.kind === "untracked" ? [0, 1] : [0],
      maxOutputBytes: maxDiffJsonBytes,
    })
    // A readable untracked file differs from /dev/null, so its diff is never empty, even for an empty file.
    if (change.kind === "untracked" && patch === "") {
      return { outcome: "error", ...change, message: "The untracked file could not be read." }
    }
    // git prints nothing for two named files with the same content.
    if (isRename(change) && patch === "") {
      return toPatchDiff(change, toExactRenamePatch(change.origPath, path), extent)
    }
    return toPatchDiff(change, patch, extent)
  } catch (error) {
    if (error instanceof GitOutputTooLargeError)
      return { outcome: "omitted", ...change, reason: "too_large" }
    if (error instanceof GitError) return { outcome: "error", ...change, message: error.message }
    throw error
  }
}

/** The last line shown on the new side when there may be more lines after it. */
function findPossibleTailAfter(patch: string) {
  // A shorter run of context, or a no-newline marker, proves that git reached EOF.
  let end = patch.length - 1
  for (let i = 0; i < contextLines; i++) {
    end = patch.lastIndexOf("\n", end - 1)
    if (end < 0 || patch[end + 1] !== " ") return
  }
  const last = patch.lastIndexOf("\n@@ ", end)
  // A multi-file patch has no single pair of texts for bb to expand.
  if (last < 0 || patch.includes("\ndiff --git ")) return
  const range = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(patch.slice(last + 1))
  if (range) return Number(range[1]) + Number(range[2] ?? 1) - 1
}

/** The diff of `change` with `patch`, or its omission when the diff exceeds the JSON budget. */
function toPatchDiff(change: Change, patch: string, extent: DiffExtent): FileDiff {
  const diff: FileDiff = { outcome: "patch", ...change, patch }
  if (extent === "changes") {
    const lastLine = findPossibleTailAfter(patch)
    if (lastLine !== undefined) diff.possibleTailAfter = lastLine
  }
  // JSON escaping can make a patch several times larger than its bytes.
  return measureDiff(diff) > maxDiffJsonBytes
    ? { outcome: "omitted", ...change, reason: "too_large" }
    : diff
}

/** The bytes of JSON that a diff takes in the response. */
function measureDiff(file: FileDiff) {
  return Buffer.byteLength(JSON.stringify(file))
}

/**
 * Reads the diffs of `changes` for `comparison` of the repository at `root`, in their order.
 *
 * The files stop at {@link maxDiffFiles} files and {@link maxDiffJsonBytes} of JSON in total: the changes past either limit are left out, and the result is `truncated`.
 */
export async function readDiffs(
  root: string,
  comparison: Comparison,
  allChanges: readonly Change[],
  signal?: AbortSignal,
): Promise<Diffs> {
  const changes = allChanges.slice(0, maxDiffFiles)
  const results: (FileDiff | undefined)[] = Array.from({ length: changes.length })
  let next = 0
  let readBytes = 0
  await Promise.all(
    Array.from({ length: Math.min(concurrency, changes.length) }, async () => {
      // Changes start in order, so once the read diffs exceed the budget, every unstarted change comes after the one that crosses it.
      while (next < changes.length && readBytes <= maxDiffJsonBytes) {
        const index = next++
        const file = await readFileDiff(root, comparison, changes[index]!, { signal })
        results[index] = file
        readBytes += measureDiff(file)
      }
    }),
  )
  const files: FileDiff[] = []
  let bytes = 0
  for (const file of results) {
    if (file === undefined) return { files, truncated: true }
    bytes += measureDiff(file)
    if (bytes > maxDiffJsonBytes) return { files, truncated: true }
    files.push(file)
  }
  return { files, truncated: changes.length < allChanges.length }
}
