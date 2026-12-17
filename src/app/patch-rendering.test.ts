import { expect, test } from "vitest"

import { toPatchRendering } from "./patch-rendering"

test("highlights a patch up to the line limit, counting an unterminated last line", () => {
  const patch = "+\n".repeat(1499) + "+last"
  expect(toPatchRendering(patch)).toEqual({ kind: "highlighted", lines: 1500 })
  expect(toPatchRendering(patch + "\n")).toEqual({ kind: "highlighted", lines: 1500 })
})

test("splits many short lines into plain blocks without dropping the last line", () => {
  const block = "+\n".repeat(1500)
  expect(toPatchRendering(block + block + "+last")).toEqual({
    kind: "plain",
    blocks: [
      { text: block, lines: 1500 },
      { text: block, lines: 1500 },
      { text: "+last", lines: 1 },
    ],
  })
})

test("bounds the text per block even when the lines would fit", () => {
  const block = ("+".repeat(1022) + "\r\n").repeat(64)
  expect(toPatchRendering(block)).toEqual({ kind: "highlighted", lines: 64 })
  expect(toPatchRendering(block + "+🙂\n")).toEqual({
    kind: "plain",
    blocks: [
      { text: block, lines: 64 },
      { text: "+🙂\n", lines: 1 },
    ],
  })
})

test("highlights a line at the length limit including its newline", () => {
  const patch = "+" + "a".repeat(4094) + "\n"
  expect(toPatchRendering(patch)).toEqual({ kind: "highlighted", lines: 1 })
})

test("keeps a minified line in plain text even in a short patch", () => {
  const patch = "@@ -0,0 +1 @@\n+" + "a".repeat(4096)
  expect(toPatchRendering(patch)).toEqual({ kind: "plain", blocks: [{ text: patch, lines: 2 }] })
})

test("isolates a line longer than a block without breaking it", () => {
  const line = "+" + "a".repeat(100_000) + "\n"
  expect(toPatchRendering("header\n" + line + "+tail\n")).toEqual({
    kind: "plain",
    blocks: [
      { text: "header\n", lines: 1 },
      { text: line, lines: 1 },
      { text: "+tail\n", lines: 1 },
    ],
  })
})
