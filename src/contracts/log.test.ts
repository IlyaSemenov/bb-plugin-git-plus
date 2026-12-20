import { expect, test } from "vitest"

import { diffComparisonSchema, diffSelectionSchema } from "./changes"
import { logInputSchema } from "./log"

test.each(["a".repeat(40), "b".repeat(64)])("accepts a full object name %s", sha => {
  expect(logInputSchema.parse({ tip: sha, skip: 0 }).tip).toBe(sha)
  expect(diffSelectionSchema.parse({ sha, paths: "all" })).toEqual({ sha, paths: "all" })
  expect(diffComparisonSchema.parse({ sha })).toEqual({ sha })
})
test.each(["HEAD", "--all", "a".repeat(39), "b".repeat(41), "a".repeat(40) + "^"])(
  "rejects a revision expression or partial hash %s",
  sha => {
    expect(logInputSchema.safeParse({ tip: sha, skip: 0 }).success).toBe(false)
    expect(diffSelectionSchema.safeParse({ sha, paths: "all" }).success).toBe(false)
    expect(diffComparisonSchema.safeParse({ sha }).success).toBe(false)
  },
)
