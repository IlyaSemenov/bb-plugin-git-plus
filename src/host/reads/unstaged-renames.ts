// Pairs the deleted and untracked files of a working tree into renames, which git itself pairs only once the new files are in the index.

import { copyFile, lstat, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

import type { Change, RenamePair } from "../../contracts/changes"
import { runGit } from "../git"

import { findFailingPaths } from "./file-checks"

/** The most untracked files to look for renames among: git's time to add them grows with the square of their number. */
const maxUntrackedFiles = 2000

/** The largest untracked file to look for renames among, in bytes: git reads each of them whole on every search. */
export const maxRenameTargetBytes = 1024 * 1024

/** The untracked files among `unstaged` that may be the new names of deleted files, or none when git has nothing to pair or too much. */
export function findRenameTargets(unstaged: readonly Change[]) {
  if (!unstaged.some(({ kind }) => kind === "deleted")) return []
  const targets = unstaged
    // A path with a trailing slash is a nested repository, which git would add as a gitlink.
    .filter(({ kind, path }) => kind === "untracked" && !path.endsWith("/"))
    .map(({ path }) => path)
  return targets.length > maxUntrackedFiles ? [] : targets
}

/** Returns the `paths` of the repository at `root` whose files are at most {@link maxRenameTargetBytes} long, without those that vanished. */
export async function dropLargeFiles(root: string, paths: readonly string[], signal?: AbortSignal) {
  const isSmall = (path: string) =>
    lstat(join(root, path)).then(
      ({ size }) => size <= maxRenameTargetBytes,
      () => false,
    )
  const dropped = await findFailingPaths(paths, isSmall, signal)
  return paths.filter(path => !dropped.has(path))
}

/**
 * Returns the arguments of git that turn off its hooks and the external filters.
 *
 * `names` are the names of the `hook` and `filter` settings in the configuration.
 * It throws on a name with an equals sign, at which `git -c` would split it.
 */
export function toIsolatingArgs(names: readonly string[]) {
  const settings = new Set(["core.hooksPath=/dev/null"])
  for (const name of names) {
    if (name.includes("=")) throw new Error(`Cannot override the git setting ${name}`)
    // Such as `filter.lfs` of `filter.lfs.clean`; the middle part may contain dots.
    const section = name.slice(0, name.lastIndexOf("."))
    if (section.startsWith("hook.")) settings.add(`${section}.enabled=false`)
    if (section.startsWith("filter.")) {
      settings.add(`${section}.clean=`)
      settings.add(`${section}.process=`)
      // Without it, git fails on a file whose required filter is missing.
      settings.add(`${section}.required=false`)
    }
  }
  return [...settings].flatMap(setting => ["-c", setting])
}

/**
 * Reads the arguments that keep a git command in `root` from running the user's hooks and external filters, which may write files.
 *
 * The `core.fsmonitor` program stays on: it speeds up git, and every `git status` runs it anyway.
 */
async function readIsolatingArgs(root: string, signal?: AbortSignal) {
  const names = await runGit(
    root,
    ["config", "--null", "--name-only", "--get-regexp", "^(hook|filter)\\."],
    // 1 without a match.
    { signal, okExitCodes: [0, 1] },
  )
  return toIsolatingArgs(names.split("\0").filter(name => name !== ""))
}

/** How to run git with an index copy: the arguments before the command, and the environment variables. */
export interface IndexCopy {
  args: readonly string[]
  env: NodeJS.ProcessEnv
}

/**
 * Calls `read` with a copy of the index of the repository at `root`, in which `git add --intent-to-add` marked the untracked files at `paths`.
 *
 * It writes nothing into the repository.
 * The user's hooks and external filters are off, as {@link readIsolatingArgs} describes.
 * The copy is deleted when `read` settles.
 */
export async function withIntentToAdd<T>(
  root: string,
  paths: readonly string[],
  read: (copy: IndexCopy) => Promise<T>,
  signal?: AbortSignal,
) {
  const [indexPath, args] = await Promise.all([
    runGit(root, ["rev-parse", "--git-path", "index"], { signal }),
    readIsolatingArgs(root, signal),
  ])
  const directory = await mkdtemp(join(tmpdir(), "git-plus-index-"))
  try {
    const env = { GIT_INDEX_FILE: join(directory, "index") }
    // Only the newline git appends.
    await copyFile(resolve(root, indexPath.replace(/\n$/, "")), env.GIT_INDEX_FILE)
    await runGit(
      root,
      [
        ...args,
        // A split index would write its shared part into the repository.
        "-c",
        "core.splitIndex=false",
        "add",
        "--intent-to-add",
        "--pathspec-from-file=-",
        "--pathspec-file-nul",
      ],
      {
        signal,
        input: paths.map(path => `:(top,literal)${path}`).join("\0"),
        // git writes the empty blob of the marked files, which must not land in the repository.
        env: { ...env, GIT_OBJECT_DIRECTORY: directory },
      },
    )
    return await read({ args, env })
  } finally {
    // Retries, since an aborted git may still hold or write its files here.
    await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 })
  }
}

/**
 * Returns `status` with each deleted and untracked file that `pairs` name as one rename.
 *
 * It ignores a pair unless `status` lists its original path as deleted and its new path as untracked, since the working tree may have changed since the pairs were found.
 */
export function applyRenames<T extends { unstaged: Change[] }>(
  status: T,
  pairs: readonly RenamePair[],
): T {
  if (pairs.length === 0) return status
  const { unstaged } = status
  const toPaths = (kind: Change["kind"]) =>
    new Set(unstaged.filter(change => change.kind === kind).map(({ path }) => path))
  const deleted = toPaths("deleted")
  const untracked = toPaths("untracked")
  const origPaths = new Map<string, string>()
  for (const { path, origPath } of pairs) {
    // Taken out of the sets, so that no file is in two renames.
    if (deleted.has(origPath) && untracked.delete(path)) {
      deleted.delete(origPath)
      origPaths.set(path, origPath)
    }
  }
  return {
    ...status,
    unstaged: unstaged.flatMap((change): Change[] => {
      const origPath = origPaths.get(change.path)
      if (origPath !== undefined && change.kind === "untracked") {
        return [{ path: change.path, origPath, kind: "renamed" }]
      }
      return change.kind === "deleted" && !deleted.has(change.path) ? [] : [change]
    }),
  }
}
