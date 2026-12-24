// The RPC contract of the server entry, which the frontend calls.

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

const environmentIdSchema = z.string().min(1)

/** The id of one run of a sync command, which Cancel names to stop that run alone. */
const syncRunIdSchema = z.string().min(1)

const notApplicableSchema = z.object({ outcome: z.literal("not_applicable"), message: z.string() })

/** The tag of every read of an environment's changes, which the server invalidates when bb reports a change of its workspace. */
export function toChangesTag(environmentId: string) {
  return `changes:${environmentId}`
}

/** The RPC contract of the server entry. */
export const serverContract = defineRpcContract({
  /** Reads the changes, with `pairRenames` showing files moved in the working tree as renamed. */
  status: {
    input: z.object({ environmentId: environmentIdSchema, pairRenames: z.boolean() }),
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
      notApplicableSchema,
    ]),
    tags: ({ environmentId }) => [toChangesTag(environmentId)],
  },
  /** Reads a page of the history reachable from a commit. */
  log: {
    input: logInputSchema.extend({ environmentId: environmentIdSchema }),
    output: z.discriminatedUnion("outcome", [logPageSchema, notApplicableSchema]),
  },
  /** Reads the changes of a commit against its first parent. */
  commitChanges: {
    input: z.object({ environmentId: environmentIdSchema, sha: commitShaSchema }),
    output: z.discriminatedUnion("outcome", [
      commitChangesSchema.extend({ outcome: z.literal("available") }),
      notApplicableSchema,
    ]),
  },
  diff: {
    input: diffSelectionSchema.and(z.object({ environmentId: environmentIdSchema })),
    output: z.discriminatedUnion("outcome", [
      diffsSchema.extend({ outcome: z.literal("available") }),
      notApplicableSchema,
    ]),
    tags: input => ("sha" in input ? [] : [toChangesTag(input.environmentId)]),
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
        environmentId: environmentIdSchema,
        path: changeSchema.shape.path,
        origPath: changeSchema.shape.origPath,
      }),
    ),
    output: z.union([fileTextsResultSchema, notApplicableSchema]),
    tags: input => ("sha" in input ? [] : [toChangesTag(input.environmentId)]),
  },
  /** Moves the changes on `side` at `paths`, or all of them, to the other side: stages unstaged changes, or unstages staged ones. */
  move: {
    input: z.object({
      environmentId: environmentIdSchema,
      side: sideSchema,
      paths: pathSelectionSchema,
      renames: shownRenamesSchema,
    }),
    output: z.discriminatedUnion("outcome", [
      moveFailedSchema,
      z.object({ outcome: z.literal("moved") }),
      notApplicableSchema,
    ]),
  },
  /** Reads the message of the last commit, for an amend. */
  lastCommit: {
    input: z.object({ environmentId: environmentIdSchema }),
    output: z.discriminatedUnion("outcome", [lastCommitSchema, notApplicableSchema]),
    tags: ({ environmentId }) => [toChangesTag(environmentId)],
  },
  /** Commits the index, or replaces the last commit with it. */
  commit: {
    input: commitInputSchema.extend({ environmentId: environmentIdSchema }),
    output: z.union([commitResultSchema, notApplicableSchema]),
  },
  /** Runs `git fetch`, `git pull`, or `git push` with the chosen options as the run `runId`, which the frontend chooses; it is `canceled` when `cancelSync` stops it. */
  sync: {
    input: z.object({
      environmentId: environmentIdSchema,
      request: syncRequestSchema,
      runId: syncRunIdSchema,
    }),
    output: z.union([
      syncResultSchema,
      z.object({ outcome: z.literal("canceled") }),
      notApplicableSchema,
    ]),
  },
  /** Stops the sync command of the run `runId`; it does nothing once the run ended. */
  cancelSync: {
    input: z.object({ runId: syncRunIdSchema }),
    output: z.null(),
  },
})
