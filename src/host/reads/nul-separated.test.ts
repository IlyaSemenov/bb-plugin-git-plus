import { expect, test } from "vitest"

import { decodeNulSeparated } from "./nul-separated"

test("tells apart a path that is not UTF-8 from one with a replacement character", () => {
  const output = Buffer.concat([Buffer.of(0xff, 0), Buffer.from("\uFFFD\0")])
  expect(decodeNulSeparated(output)).toEqual([
    { text: "\uFFFD", isUtf8: false },
    { text: "\uFFFD", isUtf8: true },
  ])
})
