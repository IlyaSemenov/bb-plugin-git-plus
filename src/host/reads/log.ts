import { sortByTreeOrder } from "../../contracts/change-order"
import type { Change } from "../../contracts/changes"
import { type LogCommit, logPageSize } from "../../contracts/log"
import { createSelectionTest } from "../../contracts/path-selection"
import { findRepositoryRoot, runGit, runGitBuffer } from "../git"

import { toChange } from "./change-codes"
import { limitChanges } from "./change-limit"
import { readDiffs, toDiffTreeArgs } from "./diff"
import { readFileTexts } from "./file-texts"
import { decodeNulSeparated } from "./nul-separated"

/** Reads a page of git log from a fixed tip so that advancing HEAD cannot shift later pages. */
export async function readLog(cwd: string, tip: string, skip: number, signal?: AbortSignal) {
  const root = await findRepositoryRoot(cwd, signal)
  if (root === null) return { outcome: "not_git_repo" as const }
  // One extra commit tells whether there is another page without counting the entire history.
  const output = await runGit(
    root,
    [
      "log",
      "--no-show-signature",
      "--no-notes",
      "--no-decorate",
      "-z",
      // Include the offset so the browser can display every commit in its own time zone.
      "--format=%H%x00%an%x00%aI%x00%s",
      `--skip=${skip}`,
      `--max-count=${logPageSize + 1}`,
      `${tip}^{commit}`,
      "--",
    ],
    { signal },
  )
  const fields = output.split("\0")
  const commits: LogCommit[] = []
  for (let i = 0; i + 3 < fields.length; i += 4) {
    // Bound the JSON even when a commit has an exceptionally long subject or author name.
    commits.push({
      sha: fields[i]!,
      author: fields[i + 1]!.slice(0, 512),
      authoredAt: fields[i + 2]!,
      subject: fields[i + 3]!.slice(0, 4096),
    })
  }
  return {
    outcome: "available" as const,
    commits: commits.slice(0, logPageSize),
    hasMore: commits.length > logPageSize,
  }
}

/** Reads the file names and the first parent once for all patches of the commit. */
async function readCommitChanges(root: string, sha: string, signal?: AbortSignal) {
  // rev-list respects shallow boundaries, where the parent object is missing.
  const line = await runGit(root, ["rev-list", "--parents", "-1", `${sha}^{commit}`, "--"], {
    signal,
  })
  const comparison = { sha, parent: line.trim().split(" ")[1] ?? null }
  const output = await runGitBuffer(
    root,
    [...toDiffTreeArgs(comparison), "--name-status", "-z", "--"],
    { signal },
  )
  const fields = decodeNulSeparated(output)
  const changes: Change[] = []
  // The paths of the changes whose names are not UTF-8, decoded with replacement characters, as the status keeps its skipped ones.
  const skipped: string[] = []
  for (let i = 0; i < fields.length;) {
    const code = fields[i++]!.text[0]!
    // Unlike porcelain status, --name-status puts the original path first.
    const from = code === "R" || code === "C" ? fields[i++] : undefined
    const path = fields[i++]!
    if (!path.isUtf8 || from?.isUtf8 === false) {
      skipped.push(path.text)
      continue
    }
    const change = toChange(code, path.text, from?.text)
    if (change) changes.push(change)
  }
  return { comparison, changes, skipped }
}

/** The most bytes of JSON that the changes of a commit take in a response; the host RPC carries at most 8 MiB of JSON. */
const maxCommitChangesJsonBytes = 6 * 1024 * 1024

/** Reads the changes that a commit made, in tree order, as far as they fit {@link maxCommitChangesJsonBytes}. */
export async function readCommitChangeList(cwd: string, sha: string, signal?: AbortSignal) {
  const root = await findRepositoryRoot(cwd, signal)
  if (root === null) return { outcome: "not_git_repo" as const }
  const { changes, skipped } = await readCommitChanges(root, sha, signal)
  // In tree order before the budget, so that it leaves out the last files of the list.
  const ordered = sortByTreeOrder(changes).map(({ change }) => change)
  const limited = limitChanges(ordered, maxCommitChangesJsonBytes)
  return {
    outcome: "available" as const,
    changes: limited.changes,
    truncated: limited.truncated || skipped.length > 0,
  }
}

/** Reads the diff that a commit made at `paths`, or at every path for `"all"`, independently of the index and working tree. */
export async function readCommitDiff(
  cwd: string,
  sha: string,
  paths: readonly string[] | "all",
  signal?: AbortSignal,
) {
  const root = await findRepositoryRoot(cwd, signal)
  if (root === null) return { outcome: "not_git_repo" as const }
  const { comparison, changes, skipped } = await readCommitChanges(root, sha, signal)
  const isSelected = createSelectionTest(paths)
  const ordered = sortByTreeOrder(changes.filter(({ path }) => isSelected(path))).map(
    ({ change }) => change,
  )
  const diffs = await readDiffs(root, comparison, ordered, signal)
  return {
    outcome: "available" as const,
    files: diffs.files,
    // A selected path is UTF-8 and its directories end at a `/`, so a skipped path in it keeps the selected prefix after its lossy decoding; a match can only overstate.
    truncated: diffs.truncated || skipped.some(isSelected),
  }
}

/** Loads both historical versions of a changed file for expansion, including its original name on a rename. */
export async function readCommitFileTexts(
  cwd: string,
  sha: string,
  path: string,
  signal?: AbortSignal,
) {
  const root = await findRepositoryRoot(cwd, signal)
  if (root === null) return { outcome: "not_git_repo" as const }
  const { comparison, changes } = await readCommitChanges(root, sha, signal)
  const change = changes.find(file => file.path === path)
  if (!change)
    return { outcome: "unavailable" as const, message: "This commit did not change this file." }
  return readFileTexts(root, comparison, change, signal)
}
