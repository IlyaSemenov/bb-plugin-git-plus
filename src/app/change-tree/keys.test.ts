import { describe, expect, test } from "vitest"

import {
  isPlainClick,
  type ListKeyPress,
  type RowClick,
  toListEnterAction,
  toRowClickAction,
} from "./keys"

const press = (overrides: Partial<ListKeyPress>): ListKeyPress => ({
  key: "Enter",
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...overrides,
})

describe("toListEnterAction", () => {
  test.each([
    ["Enter", press({}), "move"],
    ["Shift+Enter", press({ shiftKey: true }), "moveAll"],
    ["⌘Enter", press({ metaKey: true }), null],
    ["Ctrl+Enter", press({ ctrlKey: true }), null],
    ["Alt+Enter", press({ altKey: true }), null],
    ["another key", press({ key: "a" }), null],
  ])("%s", (_, keyPress, action) => {
    expect(toListEnterAction(keyPress)).toBe(action)
  })
})

describe("toRowClickAction", () => {
  const click = (overrides: Partial<RowClick>): RowClick => ({
    button: 0,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    ...overrides,
  })

  test.each([
    ["a click", click({}), true, "select"],
    ["a right click", click({ button: 2 }), true, "select"],
    ["Shift+click", click({ shiftKey: true }), true, "extend"],
    ["⌘-click on Apple's systems", click({ metaKey: true }), true, "toggle"],
    [
      "Ctrl+click on Apple's systems, which opens the context menu",
      click({ ctrlKey: true }),
      true,
      null,
    ],
    ["Ctrl+click elsewhere", click({ ctrlKey: true }), false, "toggle"],
    ["⌘-click elsewhere", click({ metaKey: true }), false, null],
    ["⌘-right-click", click({ button: 2, metaKey: true }), true, null],
    ["⌘Shift+click", click({ metaKey: true, shiftKey: true }), true, null],
    ["Alt+click", click({ altKey: true }), true, null],
  ])("%s", (_, rowClick, isApple, action) => {
    expect(toRowClickAction(rowClick, isApple)).toBe(action)
  })

  test("takes a click without modifiers as plain", () => {
    expect(isPlainClick(click({ button: 2 }))).toBe(true)
    expect(isPlainClick(click({ metaKey: true }))).toBe(false)
  })
})
