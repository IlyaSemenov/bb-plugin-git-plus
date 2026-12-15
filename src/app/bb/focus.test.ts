import { afterEach, describe, expect, test, vi } from "vitest"

import { focusGitTab, isGitTabFocused, registerFocusTarget, toGitTabRootProps } from "./focus"

describe("isGitTabFocused", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test("counts a focused commit input only in its own thread", () => {
    const props: Record<string, string> = toGitTabRootProps("thread-a")
    const root = { getAttribute: (name: string) => props[name] }
    const input = { closest: () => root }
    vi.stubGlobal("document", { activeElement: input })
    expect(isGitTabFocused("thread-a")).toBe(true)
    expect(isGitTabFocused("thread-b")).toBe(false)
  })

  test("ignores focus outside Git Plus", () => {
    vi.stubGlobal("document", { activeElement: { closest: () => null } })
    expect(isGitTabFocused("thread-a")).toBe(false)
  })
})

describe("focusGitTab", () => {
  test("focuses the tab of the command's thread among several", () => {
    const focusA = vi.fn(() => true)
    const focusB = vi.fn(() => true)
    const unregisterA = registerFocusTarget("thread-a", focusA)
    const unregisterB = registerFocusTarget("thread-b", focusB)
    expect(focusGitTab("thread-a")).toBe(true)
    unregisterB()
    expect(focusGitTab("thread-a")).toBe(true)
    expect(focusGitTab("thread-b")).toBe(false)
    expect({ a: focusA.mock.calls.length, b: focusB.mock.calls.length }).toEqual({ a: 2, b: 0 })
    unregisterA()
  })

  test("keeps a newer registration of a thread when an older one is removed", () => {
    const older = vi.fn(() => true)
    const newer = vi.fn(() => true)
    const unregisterOlder = registerFocusTarget("thread", older)
    const unregisterNewer = registerFocusTarget("thread", newer)
    unregisterOlder()
    expect(focusGitTab("thread")).toBe(true)
    expect({ older: older.mock.calls.length, newer: newer.mock.calls.length }).toEqual({
      older: 0,
      newer: 1,
    })
    unregisterNewer()
  })

  test("reports a tab that did not take the focus", () => {
    const focus = vi.fn(() => false)
    const unregister = registerFocusTarget("thread", focus)
    expect(focusGitTab("thread")).toBe(false)
    expect(focus).toHaveBeenCalledOnce()
    unregister()
  })

  test("reports a thread without a shown tab", () => {
    expect(focusGitTab("thread-none")).toBe(false)
  })
})
