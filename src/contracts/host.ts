// The RPC contract of the host entry, which the server calls on the machine of a thread's environment.

import { defineRpcContract } from "@get-bb/plugin-sdk"
import * as z from "zod"

import {
  changeSchema,
  commitChangesSchema,
  diffComparisonSchema,
  diffSelectionSchema,
  diffsSchema,
  fileTextsResultSchema,
  moveFailedSchema,
  pathSelectionSchema,
  shownRenamesSchema,
  sideSchema,
  stagedCountSchema,
  workingTreeChangesSchema,
  workspacePrefixSchema,
} from "./changes"
import { commitInputSchema, commitResultSchema, lastCommitSchema } from "./commit"
import { commitShaSchema, logInputSchema, logPageSchema } from "./log"
import {
  pushTargetSchema,
  remotesSchema,
  syncRequestSchema,
  syncResultSchema,
  upstreamSchema,
} from "./sync"

/** An absolute directory on the host, inside the repository to read. */
const cwdSchema = z.string().min(1)

const notGitRepoSchema = z.object({ outcome: z.literal("not_git_repo") })

/** The RPC contract of the host entry. */
export const hostContract = defineRpcContract({
  /** Reads the changes, with `pairRenames` showing files moved in the working tree as renamed. */
  status: {
    input: z.object({ cwd: cwdSchema, pairRenames: z.boolean() }),
    output: z.discriminatedUnion("outcome", [
      workingTreeChangesSchema.extend({
        outcome: z.literal("available"),
        workspacePrefix: workspacePrefixSchema,
        stagedCount: stagedCountSchema,
        upstream: upstreamSchema,
        /** The current branch, such as `main`, or null when HEAD is detached. */
        branch: z.string().nullable(),
        remotes: remotesSchema,
        pushTarget: pushTargetSchema,
      }),
      notGitRepoSchema,
    ]),
    experimental_retryable: true,
  },
  /** Reads a page of the history reachable from a commit. */
  log: {
    input: logInputSchema.extend({ cwd: cwdSchema }),
    output: z.discriminatedUnion("outcome", [logPageSchema, notGitRepoSchema]),
    experimental_retryable: true,
  },
  /** Reads the changes of a commit against its first parent. */
  commitChanges: {
    input: z.object({ cwd: cwdSchema, sha: commitShaSchema }),
    output: z.discriminatedUnion("outcome", [
      commitChangesSchema.extend({ outcome: z.literal("available") }),
      notGitRepoSchema,
    ]),
    experimental_retryable: true,
  },
  diff: {
    input: diffSelectionSchema.and(z.object({ cwd: cwdSchema })),
    output: z.discriminatedUnion("outcome", [
      diffsSchema.extend({ outcome: z.literal("available") }),
      notGitRepoSchema,
    ]),
    experimental_retryable: true,
  },
  /**
   * Reads the whole text of both sides of the changed file at `path`, so that its diff can expand its unmodified lines.
   *
   * `origPath` is the path that the file was renamed or copied from.
   * Only a rename that Unstaged pairs needs it: git reports the original path of any other change itself.
   */
  fileTexts: {
    input: diffComparisonSchema.and(
      z.object({
        cwd: cwdSchema,
        path: changeSchema.shape.path,
        origPath: changeSchema.shape.origPath,
      }),
    ),
    output: z.union([fileTextsResultSchema, notGitRepoSchema]),
    experimental_retryable: true,
  },
  /** Moves the changes on `side` at `paths`, or all of them, to the other side: stages unstaged changes, or unstages staged ones. */
  move: {
    input: z.object({
      cwd: cwdSchema,
      side: sideSchema,
      paths: pathSelectionSchema,
      renames: shownRenamesSchema,
    }),
    output: z.discriminatedUnion("outcome", [
      moveFailedSchema,
      z.object({ outcome: z.literal("moved") }),
      notGitRepoSchema,
    ]),
  },
  /** Reads the message of the last commit, for an amend. */
  lastCommit: {
    input: z.object({ cwd: cwdSchema }),
    output: z.discriminatedUnion("outcome", [lastCommitSchema, notGitRepoSchema]),
    experimental_retryable: true,
  },
  /** Commits the index, or replaces the last commit with it. */
  commit: {
    input: commitInputSchema.extend({ cwd: cwdSchema }),
    output: z.union([commitResultSchema, notGitRepoSchema]),
  },
  /** Runs `git fetch`, `git pull`, or `git push` with the chosen options. */
  sync: {
    input: z.object({ cwd: cwdSchema, request: syncRequestSchema }),
    output: z.union([syncResultSchema, notGitRepoSchema]),
  },
})
