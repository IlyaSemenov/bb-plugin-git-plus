import { sortByTreeOrder } from "../../contracts/change-order"
import type { Change } from "../../contracts/changes"
import { type LogCommit, logPageSize } from "../../contracts/log"
import { findRepositoryRoot, runGit, runGitBuffer } from "../git"

import { toChange } from "./change-codes"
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
  let incomplete = false
  for (let i = 0; i < fields.length;) {
    const code = fields[i++]!.text[0]!
    // Unlike porcelain status, --name-status puts the original path first.
    const from = code === "R" || code === "C" ? fields[i++] : undefined
    const path = fields[i++]!
    if (!path.isUtf8 || from?.isUtf8 === false) {
      incomplete = true
      continue
    }
    const change = toChange(code, path.text, from?.text)
    if (change) changes.push(change)
  }
  return { comparison, changes, incomplete }
}

/** Reads the diff introduced by a commit independently of the index and working tree. */
export async function readCommitDiff(cwd: string, sha: string, signal?: AbortSignal) {
  const root = await findRepositoryRoot(cwd, signal)
  if (root === null) return { outcome: "not_git_repo" as const }
  const { comparison, changes, incomplete } = await readCommitChanges(root, sha, signal)
  const ordered = sortByTreeOrder(changes).map(({ change }) => change)
  const diffs = await readDiffs(root, comparison, ordered, signal)
  return {
    outcome: "available" as const,
    files: diffs.files,
    truncated: diffs.truncated || incomplete,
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
