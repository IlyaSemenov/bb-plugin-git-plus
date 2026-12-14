import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import { runGit } from "../git"
import { createTestRepository, type TestRepository } from "../testing"

import { maxDiffFiles, maxDiffJsonBytes, readDiffs } from "./diff"

// Counts the git commands that diffs run, while they still run them.
vi.mock("../git", async importOriginal => {
  const git = await importOriginal<typeof import("../git")>()
  return { ...git, runGit: vi.fn(git.runGit) }
})

describe("readDiffs", () => {
  let repository: TestRepository

  beforeEach(() => {
    repository = createTestRepository()
  })

  afterEach(() => {
    repository.remove()
  })

  describe("possible tail", () => {
    test("uses three context lines even when diff.context is zero", async () => {
      repository.git(["config", "diff.context", "0"])
      const lines = Array.from({ length: 115 }, (_, index) => `line ${index}\n`)
      repository.write("queries.md", lines.join(""))
      repository.git(["add", "."])
      lines.splice(83, 0, "added\n".repeat(14))
      repository.write("queries.md", lines.join(""))
      const { files } = await readDiffs(repository.root, "unstaged", [
        { path: "queries.md", kind: "modified" },
      ])
      expect(files).toMatchObject([{ possibleTailAfter: 100 }])
    })

    test("uses the last hunk of a staged patch even when the working file differs", async () => {
      const lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
      repository.write("file", lines.join("\n"))
      repository.git(["add", "."])
      repository.git(["commit", "--quiet", "-m", "initial"])
      lines[0] = "start"
      lines[12] = "middle"
      repository.write("file", lines.join("\n"))
      repository.git(["add", "."])
      repository.write("file", "other")
      const { files } = await readDiffs(repository.root, "staged", [
        { path: "file", kind: "modified" },
      ])
      expect(files).toMatchObject([{ possibleTailAfter: 16 }])
    })

    test.each([
      ["", undefined],
      ["one\ntwo\n", undefined],
      ["one\ntwo\nthree", undefined],
      ["one\ntwo\nthree\n", 4],
      ["one\n\nthree\nfour\n", 4],
    ])("offers to load a possible tail for context %j", async (tail, expected) => {
      repository.write("file", `old\n${tail}`)
      repository.git(["add", "."])
      repository.write("file", `new\n${tail}`)
      const { files } = await readDiffs(repository.root, "unstaged", [
        { path: "file", kind: "modified" },
      ])
      const file = files[0]
      expect(file.outcome === "patch" && file.possibleTailAfter).toBe(expected)
    })
  })

  test("reads an untracked file named -", async () => {
    repository.write("-", "dash\n")
    const { files } = await readDiffs(repository.root, "unstaged", [
      { path: "-", kind: "untracked" },
    ])
    expect(files).toEqual([
      { outcome: "patch", path: "-", kind: "untracked", patch: expect.stringContaining("+dash\n") },
    ])
  })

  test("reports an untracked file that vanished as an error and still reads the next one", async () => {
    repository.write("present.txt", "here\n")
    const { files } = await readDiffs(repository.root, "unstaged", [
      { path: "vanished.txt", kind: "untracked" },
      { path: "present.txt", kind: "untracked" },
    ])
    expect(files.map(({ outcome }) => outcome)).toEqual(["error", "patch"])
  })

  test("reports an untracked nested repository as an error", async () => {
    repository.git(["init", "--quiet", "nested"])
    const { files } = await readDiffs(repository.root, "unstaged", [
      { path: "nested/", kind: "untracked" },
    ])
    expect(files.map(({ outcome }) => outcome)).toEqual(["error"])
  })

  test("includes the change kind and original path in rename and copy diffs", async () => {
    repository.write("old.txt", "moved\n".repeat(10))
    repository.write("source.txt", "copied\n".repeat(10))
    repository.git(["add", "."])
    repository.git(["commit", "--quiet", "-m", "initial"])
    repository.git(["mv", "old.txt", "new.txt"])
    repository.write("copy.txt", "copied\n".repeat(10))
    repository.git(["add", "."])
    const { files } = await readDiffs(repository.root, "staged", [
      { path: "copy.txt", origPath: "source.txt", kind: "copied" },
      { path: "new.txt", origPath: "old.txt", kind: "renamed" },
    ])
    expect(files).toEqual([
      {
        outcome: "patch",
        path: "copy.txt",
        origPath: "source.txt",
        kind: "copied",
        patch: expect.stringContaining("+copied\n"),
      },
      {
        outcome: "patch",
        path: "new.txt",
        origPath: "old.txt",
        kind: "renamed",
        patch: expect.stringContaining("rename from old.txt\n"),
      },
    ])
  })

  test("keeps the original path when git cannot pair a rename", async () => {
    repository.write("old.txt", "old\n".repeat(10))
    repository.git(["add", "."])
    repository.git(["commit", "--quiet", "-m", "initial"])
    repository.git(["rm", "--quiet", "old.txt"])
    // Shares no line with the deleted file, so git does not pair the two as a rename.
    repository.write("new.txt", "new\n".repeat(10))
    repository.git(["add", "."])
    const { files } = await readDiffs(repository.root, "staged", [
      { path: "new.txt", origPath: "old.txt", kind: "renamed" },
    ])
    expect(files).toEqual([
      {
        outcome: "error",
        path: "new.txt",
        origPath: "old.txt",
        kind: "renamed",
        message: expect.any(String),
      },
    ])
  })

  test("reads at most the file limit", async () => {
    const changes = Array.from({ length: maxDiffFiles + 1 }, (_, index) => {
      const path = `file ${index}.txt`
      repository.write(path, `${index}\n`)
      return { path, kind: "untracked" as const }
    })
    vi.mocked(runGit).mockClear()
    const { files, truncated } = await readDiffs(repository.root, "unstaged", changes)
    expect({ paths: files.map(({ path }) => path), truncated }).toEqual({
      paths: changes.slice(0, maxDiffFiles).map(({ path }) => path),
      truncated: true,
    })
    expect(runGit).toHaveBeenCalledTimes(maxDiffFiles)
  })

  describe("size budget", () => {
    test("omits a file whose diff alone is over the budget", async () => {
      repository.write("huge.txt", "x".repeat(maxDiffJsonBytes) + "\n")
      expect(
        await readDiffs(repository.root, "unstaged", [{ path: "huge.txt", kind: "untracked" }]),
      ).toEqual({
        files: [{ outcome: "omitted", path: "huge.txt", kind: "untracked", reason: "too_large" }],
        truncated: false,
      })
    })

    test("keeps the original path when a rename diff exceeds the budget", async () => {
      // Long lines, so that the patch exceeds the budget in few lines.
      const lineBytes = 1024
      const toLines = (text: string, bytes: number) =>
        `${text.padEnd(lineBytes - 1, ".")}\n`.repeat(bytes / lineBytes)
      // The kept lines are most of the file, so git shows a rename, and the changed lines alone exceed the budget.
      const kept = toLines("kept", maxDiffJsonBytes)
      repository.write("old.txt", kept + toLines("old", maxDiffJsonBytes / 2))
      repository.git(["add", "."])
      repository.git(["commit", "--quiet", "-m", "initial"])
      repository.git(["mv", "old.txt", "new.txt"])
      repository.write("new.txt", kept + toLines("new", maxDiffJsonBytes / 2))
      repository.git(["add", "."])
      const { files } = await readDiffs(repository.root, "staged", [
        { path: "new.txt", origPath: "old.txt", kind: "renamed" },
      ])
      expect(files).toEqual([
        {
          outcome: "omitted",
          path: "new.txt",
          origPath: "old.txt",
          kind: "renamed",
          reason: "too_large",
        },
      ])
    })

    test("counts the JSON escaping of a patch against the budget", async () => {
      // Each control character takes 6 bytes of JSON, so the patch fits the budget only as raw bytes.
      repository.write("escaped.txt", "\u0001".repeat(maxDiffJsonBytes / 2) + "\n")
      const { files } = await readDiffs(repository.root, "unstaged", [
        { path: "escaped.txt", kind: "untracked" },
      ])
      expect(files).toEqual([
        { outcome: "omitted", path: "escaped.txt", kind: "untracked", reason: "too_large" },
      ])
    })

    test("leaves out the files from the one that crosses the budget", async () => {
      const half = "x".repeat(maxDiffJsonBytes / 2) + "\n"
      repository.write("half 1.txt", half)
      repository.write("half 2.txt", half)
      repository.write("small.txt", "small\n")
      const { files, truncated } = await readDiffs(repository.root, "unstaged", [
        { path: "half 1.txt", kind: "untracked" },
        { path: "half 2.txt", kind: "untracked" },
        { path: "small.txt", kind: "untracked" },
      ])
      expect({ paths: files.map(({ path }) => path), truncated }).toEqual({
        paths: ["half 1.txt"],
        truncated: true,
      })
    })
  })
})
