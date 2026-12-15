import { expect, test } from "vitest"

import { getViewState, resolveLogCursor, selectLogCommit, showView } from "./view"

test("restores Log and its page when returning to the same review", () => {
  const cursor = { skip: 100, index: 2 }
  showView("thread:env", "log")
  selectLogCommit("thread:env", "tip", cursor)
  expect(getViewState("other:env").view).toBe("changes")
  expect(getViewState("thread:other").view).toBe("changes")
  const { view, logCursor } = getViewState("thread:env")
  expect(view).toBe("log")
  expect(resolveLogCursor(logCursor, "tip")).toMatchObject(cursor)
  expect(resolveLogCursor(logCursor, "new-tip")).toEqual({ skip: 0, index: 0 })
})

test("starts at the tip after explicitly leaving and reopening Log", () => {
  showView("reopen", "log")
  selectLogCommit("reopen", "tip", { skip: 0, index: 3 })
  showView("reopen", "changes")
  showView("reopen", "log")
  expect(getViewState("reopen").logCursor).toBeNull()
})
