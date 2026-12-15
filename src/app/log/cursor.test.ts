import { describe, expect, test } from "vitest"

import { logPageSize } from "../../contracts/log"

import { moveLogCursor } from "./cursor"

describe("moveLogCursor", () => {
  const first = { skip: 0, index: 0 }
  const lastOnPage = { skip: 0, index: logPageSize - 1 }
  const next = { skip: logPageSize, index: 0 }
  const last = { skip: logPageSize, index: 1 }

  test("moves across page boundaries in either direction", () => {
    expect(moveLogCursor(lastOnPage, "ArrowDown", logPageSize, true)).toEqual(next)
    expect(moveLogCursor(next, "ArrowUp", 2, false)).toEqual(lastOnPage)
  })
  test("stays within a short final page", () => {
    expect(moveLogCursor(next, "ArrowDown", 2, false)).toEqual(last)
    expect(moveLogCursor(last, "ArrowDown", 2, false)).toEqual(last)
    expect(moveLogCursor(last, "ArrowUp", 2, false)).toEqual(next)
  })
  test("stops at the tip and returns there with Home", () => {
    expect(moveLogCursor(first, "ArrowUp", logPageSize, true)).toEqual(first)
    expect(moveLogCursor(last, "Home", 2, false)).toEqual(first)
    expect(moveLogCursor(next, "End", 2, false)).toEqual(last)
  })
  test("does not move into an empty page or take the diff's keys", () => {
    expect(moveLogCursor(first, "ArrowDown", 0, false)).toBeNull()
    expect(moveLogCursor(first, "PageDown", logPageSize, true)).toBeNull()
  })
})
