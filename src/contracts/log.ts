import * as z from "zod"

/** A full SHA-1 or SHA-256 object name, passed to git as a revision. */
export const commitShaSchema = z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/)

/** A request for a page of history from a fixed tip so that a branch update cannot shift later pages. */
export const logInputSchema = z.object({
  tip: commitShaSchema,
  skip: z.number().int().nonnegative(),
})

/** The number of commits in a full page of the log. */
export const logPageSize = 100

/** A page in git log order, with the information shown for each commit. */
export const logPageSchema = z.object({
  outcome: z.literal("available"),
  commits: z.array(
    z.object({
      sha: commitShaSchema,
      subject: z.string(),
      author: z.string(),
      authoredAt: z.iso.datetime({ offset: true }),
    }),
  ),
  hasMore: z.boolean(),
})

/** A commit as shown in the history list. */
export type LogCommit = z.infer<typeof logPageSchema>["commits"][number]
