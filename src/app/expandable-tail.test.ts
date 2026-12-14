import { expect, test } from "vitest"

import { hasExpandableTail } from "./expandable-tail"

test.each([
  ["4", false],
  ["4\n", false],
  ["4\n5", false],
  ["4\n5\n", false],
  ["4\n5\n6", true],
  ["4\n5\n6\n", true],
])("requires two lines after line 4 when the file ends with %j", (ending, expected) => {
  expect(hasExpandableTail(`1\n2\n3\n${ending}`, 4)).toBe(expected)
})
