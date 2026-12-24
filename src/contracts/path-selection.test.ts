import { describe, expect, test } from "vitest"

import { createSelectionTest } from "./path-selection"

describe("createSelectionTest", () => {
  test("selects a file by its path alone", () => {
    const isSelected = createSelectionTest(["dir"])
    expect([isSelected("dir"), isSelected("dir/a"), isSelected("dir.txt")]).toEqual([
      true,
      false,
      false,
    ])
  })

  test("selects everything in a directory by its path with a slash, and not a file of that path", () => {
    const isSelected = createSelectionTest(["dir/sub/"])
    expect([isSelected("dir/sub/a/b"), isSelected("dir/sub/"), isSelected("dir/sub")]).toEqual([
      true,
      true,
      false,
    ])
  })

  test("selects every path for all", () => {
    expect(createSelectionTest("all")("any")).toBe(true)
  })
})
