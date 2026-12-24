import { expect, test } from "vitest"

import { findFailingPaths } from "./file-checks"

const paths = Array.from({ length: 100 }, (_, index) => `file ${index}`)

test("returns the paths that fail the check, running a bounded number at a time", async () => {
  let running = 0
  let most = 0
  const failing = await findFailingPaths(paths, async path => {
    most = Math.max(most, ++running)
    await Promise.resolve()
    running--
    return !path.endsWith("7")
  })
  expect([...failing].sort()).toEqual(paths.filter(path => path.endsWith("7")).sort())
  expect(most).toBe(16)
})

test("starts no further check after an abort, and rejects with its reason", async () => {
  const abort = new AbortController()
  const reason = new Error("stopped")
  let checks = 0
  await expect(
    findFailingPaths(
      paths,
      async () => {
        checks++
        abort.abort(reason)
        return true
      },
      abort.signal,
    ),
  ).rejects.toBe(reason)
  expect(checks).toBe(1)
})
