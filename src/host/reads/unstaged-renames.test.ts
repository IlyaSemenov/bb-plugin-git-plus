import { describe, expect, test } from "vitest"

import type { Change } from "../../contracts/changes"

import { applyRenames, findRenameTargets, toIsolatingArgs } from "./unstaged-renames"

const deleted: Change = { path: "old", kind: "deleted" }
const untracked: Change = { path: "new", kind: "untracked" }
const rename: Change = { path: "new", origPath: "old", kind: "renamed" }

describe("findRenameTargets", () => {
  test("returns the untracked files beside a deleted one, without nested repositories", () => {
    expect(
      findRenameTargets([
        deleted,
        untracked,
        { path: "nested/", kind: "untracked" },
        { path: "edited", kind: "modified" },
      ]),
    ).toEqual(["new"])
  })

  test("returns nothing without a deleted file", () => {
    expect(findRenameTargets([untracked])).toEqual([])
  })

  test("returns nothing for too many untracked files", () => {
    const many = Array.from({ length: 2001 }, (_, index): Change => ({
      path: `new ${index}`,
      kind: "untracked",
    }))
    expect(findRenameTargets([deleted, ...many.slice(1)])).toHaveLength(2000)
    expect(findRenameTargets([deleted, ...many])).toEqual([])
  })
})

describe("toIsolatingArgs", () => {
  test("turns off the hooks of the repository without any configured ones", () => {
    expect(toIsolatingArgs([])).toEqual(["-c", "core.hooksPath=/dev/null"])
  })

  test("turns off each configured hook and filter once, whatever dots its name has", () => {
    expect(
      toIsolatingArgs(["hook.lint.v2.event", "hook.lint.v2.command", "filter.lfs.clean"]),
    ).toEqual(
      [
        "core.hooksPath=/dev/null",
        "hook.lint.v2.enabled=false",
        "filter.lfs.clean=",
        "filter.lfs.process=",
        "filter.lfs.required=false",
      ].flatMap(setting => ["-c", setting]),
    )
  })

  test("rejects a name that `git -c` would split", () => {
    expect(() => toIsolatingArgs(["hook.a=b.command"])).toThrow("hook.a=b.command")
  })
})

describe("applyRenames", () => {
  const pair = { path: "new", origPath: "old" }
  const apply = (unstaged: Change[], pairs = [pair]) => applyRenames({ unstaged }, pairs).unstaged

  test("replaces both files of a rename with it", () => {
    const edited: Change = { path: "edited", kind: "modified" }
    expect(apply([edited, deleted, untracked])).toEqual([edited, rename])
  })

  test("ignores a rename whose files changed since it was found", () => {
    expect(apply([deleted])).toEqual([deleted])
    expect(apply([untracked])).toEqual([untracked])
    expect(apply([{ path: "new", kind: "modified" }, deleted])).toEqual([
      { path: "new", kind: "modified" },
      deleted,
    ])
  })

  test("puts no file in two renames", () => {
    const other: Change = { path: "other", kind: "untracked" }
    expect(apply([deleted, untracked, other], [pair, { path: "other", origPath: "old" }])).toEqual([
      rename,
      other,
    ])
  })
})
