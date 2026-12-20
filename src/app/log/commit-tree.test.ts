import { describe, expect, test } from "vitest"

import { initialTreeState, rootKey } from "../change-tree/tree"

import { type CommitTree, followCommit, toCommitTreeState } from "./commit-tree"

const storedSha = "a".repeat(40)
const otherSha = "b".repeat(40)
const fileState = { ...initialTreeState, cursor: "f:src/a.ts" }
/** The state of a tree with the root row alone selected and every directory expanded. */
const rootState = { cursor: rootKey, selected: null, anchor: null, collapsed: new Set() }

describe("toCommitTreeState", () => {
  test("shows the stored state of the same commit", () => {
    expect(toCommitTreeState({ sha: storedSha, state: fileState }, storedSha)).toBe(fileState)
  })

  test("shows the root row of another commit", () => {
    expect(toCommitTreeState({ sha: storedSha, state: fileState }, otherSha)).toEqual(rootState)
  })
})

describe("followCommit", () => {
  const stored: CommitTree = { sha: storedSha, state: fileState }

  test("keeps the tree of the same commit", () => {
    expect(followCommit(stored, storedSha)).toBe(stored)
  })

  test("keeps the tree while no commit is selected", () => {
    expect(followCommit(stored, null)).toBe(stored)
  })

  test("starts a return to the previous commit from the root row", () => {
    const back = followCommit(followCommit(stored, otherSha), storedSha)
    expect(toCommitTreeState(back, storedSha)).toEqual(rootState)
  })
})
