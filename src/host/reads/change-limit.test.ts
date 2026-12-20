import { expect, test } from "vitest"

import type { Change } from "../../contracts/changes"

import { limitChanges } from "./change-limit"

const change = (path: string): Change => ({ path, kind: "modified" })
const countCodeUnits = (changes: Change[]) =>
  changes.reduce((units, item) => units + JSON.stringify(item).length + 1, 0)

test("keeps the leading changes that fit the budget", () => {
  const changes = [change("a"), change("b"), change("c")]
  expect(limitChanges(changes, countCodeUnits(changes.slice(0, 2)))).toEqual({
    changes: changes.slice(0, 2),
    truncated: true,
  })
})

test("keeps every change within the budget", () => {
  const changes = [change("a"), change("b")]
  expect(limitChanges(changes, countCodeUnits(changes))).toEqual({ changes, truncated: false })
})

test("counts the bytes of non-ASCII paths", () => {
  const changes = [change("ä"), change("b")]
  expect(limitChanges(changes, countCodeUnits(changes))).toEqual({
    changes: changes.slice(0, 1),
    truncated: true,
  })
})
