import { describe, expect, test, vi } from "vitest"

import { type AppKeyPress, isCommandKeyPress, toAppKeyAction } from "./keys"

// bb provides the key matching at run time; this stands in for it by the key's position on a US layout, which the SDK's own matching covers for other layouts.
vi.mock("@get-bb/plugin-sdk/app", () => ({
  experimental_matchesShortcutKey: (event: { code: string }, key: string) =>
    event.code === `Key${key.toUpperCase()}`,
}))

const press = (overrides: Partial<AppKeyPress>): AppKeyPress => ({
  key: "a",
  code: "KeyA",
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  repeat: false,
  ...overrides,
})

describe("isCommandKeyPress", () => {
  test.each([
    ["⌘A on Apple's systems", press({ key: "a", code: "KeyA", metaKey: true }), true, true],
    ["Ctrl+A elsewhere", press({ key: "a", code: "KeyA", ctrlKey: true }), false, true],
    ["⌘A with Caps Lock", press({ key: "A", code: "KeyA", metaKey: true }), true, true],
    ["Ctrl+A on a Cyrillic layout", press({ key: "ф", code: "KeyA", ctrlKey: true }), false, true],
    ["Ctrl+A on Apple's systems", press({ key: "a", code: "KeyA", ctrlKey: true }), true, false],
    ["⌘A elsewhere", press({ key: "a", code: "KeyA", metaKey: true }), false, false],
    ["Ctrl+⌘A", press({ key: "a", code: "KeyA", metaKey: true, ctrlKey: true }), true, false],
    ["A", press({ key: "a", code: "KeyA" }), true, false],
    ["⌘Shift+A", press({ key: "A", code: "KeyA", metaKey: true, shiftKey: true }), true, false],
    ["⌘Alt+A", press({ key: "a", code: "KeyA", metaKey: true, altKey: true }), true, false],
    ["⌘Enter", press({ key: "Enter", code: "Enter", metaKey: true }), true, false],
    ["⌘C for C", press({ key: "c", code: "KeyC", metaKey: true }), true, false],
  ])("%s", (_, keyPress, isApple, isCommandA) => {
    expect(isCommandKeyPress(keyPress, "a", isApple)).toBe(isCommandA)
  })
})

describe("toAppKeyAction", () => {
  test.each([
    [
      "⌘Enter",
      press({ key: "Enter", code: "Enter", metaKey: true }),
      { kind: "selectView", view: "commit" },
    ],
    [
      "Ctrl+Enter",
      press({ key: "Enter", code: "Enter", ctrlKey: true }),
      { kind: "selectView", view: "commit" },
    ],
    [
      "⌘Shift+Enter",
      press({ key: "Enter", code: "Enter", metaKey: true, shiftKey: true }),
      { kind: "selectView", view: "commit" },
    ],
    ["L", press({ key: "l", code: "KeyL" }), { kind: "selectView", view: "log" }],
    ["Escape", press({ key: "Escape", code: "Escape" }), { kind: "leave" }],
    ["W", press({ key: "w", code: "KeyW" }), { kind: "toggleDiffOption", option: "wrap" }],
    ["U", press({ key: "u", code: "KeyU" }), { kind: "toggleDiffOption", option: "split" }],
    ["N", press({ key: "n", code: "KeyN" }), { kind: "toggleDiffOption", option: "lineNumbers" }],
    [
      "W on a Russian layout",
      press({ key: "ц", code: "KeyW" }),
      { kind: "toggleDiffOption", option: "wrap" },
    ],
    ["R", press({ key: "r", code: "KeyR" }), { kind: "togglePairRenames" }],
    ["F", press({ key: "f", code: "KeyF" }), { kind: "layout" }],
    ["-", press({ key: "-", code: "Minus" }), { kind: "zoom", zoom: "smaller" }],
    ["=", press({ key: "=", code: "Equal" }), { kind: "zoom", zoom: "larger" }],
    ["+", press({ key: "+", code: "Equal", shiftKey: true }), { kind: "zoom", zoom: "larger" }],
    ["0", press({ key: "0", code: "Digit0" }), { kind: "zoom", zoom: "reset" }],
    ["Space", press({ key: " ", code: "Space" }), { kind: "scroll", direction: 1 }],
    [
      "Shift+Space",
      press({ key: " ", code: "Space", shiftKey: true }),
      { kind: "scroll", direction: -1 },
    ],
    ["Page Down", press({ key: "PageDown", code: "PageDown" }), { kind: "scroll", direction: 1 }],
    ["Page Up", press({ key: "PageUp", code: "PageUp" }), { kind: "scroll", direction: -1 }],
  ])("%s", (_, keyPress, action) => {
    expect(toAppKeyAction(keyPress, "changes", true)).toEqual(action)
  })

  test.each([
    ["Escape", press({ key: "Escape", code: "Escape" })],
    ["L", press({ key: "l", code: "KeyL" })],
  ])("returns from Log to Changes with %s", (_, keyPress) => {
    expect(toAppKeyAction(keyPress, "log", true)).toEqual({ kind: "selectView", view: "changes" })
  })

  test("returns from Commit to Changes with Escape", () => {
    expect(toAppKeyAction(press({ key: "Escape", code: "Escape" }), "commit", true)).toEqual({
      kind: "selectView",
      view: "changes",
    })
  })

  test.each([
    ["⌘C", press({ key: "c", code: "KeyC", metaKey: true }), true],
    ["Ctrl+C on a Russian layout", press({ key: "с", code: "KeyC", ctrlKey: true }), false],
  ])("copies a SHA only in Log with %s", (_, keyPress, isApple) => {
    expect(toAppKeyAction(keyPress, "log", isApple)).toEqual({ kind: "copySha" })
    expect(toAppKeyAction(keyPress, "changes", isApple)).toBeNull()
    expect(toAppKeyAction(keyPress, "commit", isApple)).toBeNull()
  })

  test("leaves R in Log, which hides Unstaged", () => {
    expect(toAppKeyAction(press({ key: "r", code: "KeyR" }), "log", true)).toBeNull()
  })

  test.each([
    ["Enter, which the lists take", press({ key: "Enter", code: "Enter" })],
    ["⌘Alt+Enter", press({ key: "Enter", code: "Enter", metaKey: true, altKey: true })],
    ["⌘W", press({ key: "w", code: "KeyW", metaKey: true })],
    ["⌘R", press({ key: "r", code: "KeyR", metaKey: true })],
    ["Alt+F, which may be bb's full screen", press({ key: "ƒ", code: "KeyF", altKey: true })],
    ["O, which the lists take", press({ key: "o", code: "KeyO" })],
  ])("leaves %s", (_, keyPress) => {
    expect(toAppKeyAction(keyPress, "changes", true)).toBeNull()
  })

  test.each([
    ["⌘Enter", press({ key: "Enter", code: "Enter", metaKey: true, repeat: true })],
    ["L", press({ key: "l", code: "KeyL", repeat: true })],
    ["W", press({ key: "w", code: "KeyW", repeat: true })],
    ["R", press({ key: "r", code: "KeyR", repeat: true })],
    ["F", press({ key: "f", code: "KeyF", repeat: true })],
  ])("acts once on a held %s", (_, keyPress) => {
    expect(toAppKeyAction(keyPress, "changes", true)).toBeNull()
  })

  test.each([
    ["=", press({ key: "=", code: "Equal", repeat: true }), { kind: "zoom", zoom: "larger" }],
    ["Space", press({ key: " ", code: "Space", repeat: true }), { kind: "scroll", direction: 1 }],
  ])("repeats a held %s", (_, keyPress, action) => {
    expect(toAppKeyAction(keyPress, "changes", true)).toEqual(action)
  })
})
