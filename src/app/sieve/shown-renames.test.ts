import { describe, expect, test } from "vitest"

import type { Change } from "../../contracts/changes"

import { findShownRenames } from "./shown-renames"

describe("findShownRenames", () => {
  const pair = { path: "to/new", origPath: "from/old" }
  const changes: Change[] = [
    { ...pair, kind: "renamed" },
    { path: "edited", kind: "modified" },
    { path: "to/copy", origPath: "edited", kind: "copied" },
  ]

  test("finds a rename by its selected new path", () => {
    expect(findShownRenames(changes, ["to/new"])).toEqual([pair])
  })

  test("finds a rename out of and into a selected directory", () => {
    expect(findShownRenames(changes, ["from/"])).toEqual([pair])
    expect(findShownRenames(changes, ["to/"])).toEqual([pair])
  })

  test("finds every rename for all changes, and no copy", () => {
    expect(findShownRenames(changes, "all")).toEqual([pair])
  })

  test("finds none for other changes", () => {
    expect(findShownRenames(changes, ["edited", "to/copy"])).toEqual([])
  })
})
