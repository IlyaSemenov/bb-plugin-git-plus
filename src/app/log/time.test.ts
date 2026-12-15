import { expect, test } from "vitest"

import { formatLocalTime } from "./time"

test("shows the same local time for the same instant across author time zones", () => {
  expect(formatLocalTime("2026-03-04T01:06:07+07:00")).toBe(
    formatLocalTime("2026-03-03T18:06:07+00:00"),
  )
})

test.each([0, 19])("shows the local date and hour %i on a 24-hour clock", hour => {
  const local = new Date(2026, 2, 4, hour, 6, 7)
  const formatted = formatLocalTime(local.toISOString())
  expect(formatted).toContain(local.toLocaleDateString())
  expect(formatted).toContain(
    local.toLocaleTimeString(undefined, {
      hourCycle: "h23",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
  )
})
