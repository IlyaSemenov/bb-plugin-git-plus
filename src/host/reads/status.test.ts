import { chmodSync, existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, test } from "vitest"

import { createTestRepository, type TestRepository } from "../testing"

import { decodeNulSeparated } from "./nul-separated"
import { parseStatus, readStatus } from "./status"
import { maxRenameTargetBytes } from "./unstaged-renames"

/** Joins porcelain v2 records as `git status -z` prints them. */
function toOutput(...records: (string | Buffer)[]) {
  return Buffer.concat(records.map(record => Buffer.concat([Buffer.from(record), Buffer.of(0)])))
}

/** Parses porcelain v2 records as `readStatus` does. */
function parse(...records: (string | Buffer)[]) {
  return parseStatus(decodeNulSeparated(toOutput(...records)))
}

/** A record field whose bytes are not UTF-8: `prefix` followed by the byte 0xff. */
function toInvalidField(prefix: string) {
  return Buffer.concat([Buffer.from(prefix), Buffer.of(0xff)])
}

const modes = "N... 100644 100644 100644"
const hashes = "1111111111111111111111111111111111111111 2222222222222222222222222222222222222222"

describe("parseStatus", () => {
  test("splits a partly staged file into a staged and an unstaged change", () => {
    expect(parse(`1 MM ${modes} ${hashes} src/app.ts`)).toEqual({
      unstaged: [{ path: "src/app.ts", kind: "modified" }],
      staged: [{ path: "src/app.ts", kind: "modified" }],
      skipped: { unstaged: [], staged: [] },
      uncommittedSubmodules: [],
      upstream: null,
      branch: null,
    })
  })

  test("reads a change on one side only", () => {
    expect(
      parse(
        `1 A. ${modes} ${hashes} added.ts`,
        `1 .D ${modes} ${hashes} deleted.ts`,
        `1 .T ${modes} ${hashes} link`,
      ),
    ).toEqual({
      unstaged: [
        { path: "deleted.ts", kind: "deleted" },
        { path: "link", kind: "type-changed" },
      ],
      staged: [{ path: "added.ts", kind: "added" }],
      skipped: { unstaged: [], staged: [] },
      uncommittedSubmodules: [],
      upstream: null,
      branch: null,
    })
  })

  test("keeps spaces in paths", () => {
    expect(parse(`1 .M ${modes} ${hashes} docs/read me.md`, "? notes/to do.txt")).toEqual({
      unstaged: [
        { path: "docs/read me.md", kind: "modified" },
        { path: "notes/to do.txt", kind: "untracked" },
      ],
      staged: [],
      skipped: { unstaged: [], staged: [] },
      uncommittedSubmodules: [],
      upstream: null,
      branch: null,
    })
  })

  test("reads the original path of a rename from the next field", () => {
    expect(parse(`2 RM ${modes} ${hashes} R100 new name.ts`, "old name.ts", "? after.ts")).toEqual({
      unstaged: [
        { path: "new name.ts", kind: "modified" },
        { path: "after.ts", kind: "untracked" },
      ],
      staged: [{ path: "new name.ts", origPath: "old name.ts", kind: "renamed" }],
      skipped: { unstaged: [], staged: [] },
      uncommittedSubmodules: [],
      upstream: null,
      branch: null,
    })
  })

  test("reads a copy", () => {
    expect(parse(`2 C. ${modes} ${hashes} C75 copy.ts`, "source.ts")).toEqual({
      unstaged: [],
      staged: [{ path: "copy.ts", origPath: "source.ts", kind: "copied" }],
      skipped: { unstaged: [], staged: [] },
      uncommittedSubmodules: [],
      upstream: null,
      branch: null,
    })
  })

  test("reads an unmerged file as an unstaged conflict", () => {
    const unmergedModes = "N... 100644 100644 100644 100644"
    const unmergedHashes = `${hashes} 3333333333333333333333333333333333333333`
    expect(parse(`u UU ${unmergedModes} ${unmergedHashes} merge me.ts`)).toEqual({
      unstaged: [{ path: "merge me.ts", kind: "conflicted" }],
      staged: [],
      skipped: { unstaged: [], staged: [] },
      uncommittedSubmodules: [],
      upstream: null,
      branch: null,
    })
  })

  test("skips a change whose path is not UTF-8 on its side", () => {
    expect(
      parse(
        toInvalidField("? untracked"),
        `1 .M ${modes} ${hashes} good.ts`,
        toInvalidField(`1 M. ${modes} ${hashes} staged`),
        toInvalidField(
          `u UU N... 100644 100644 100644 100644 ${hashes} ${hashes.slice(0, 40)} conflicted`,
        ),
      ),
    ).toEqual({
      unstaged: [{ path: "good.ts", kind: "modified" }],
      staged: [],
      skipped: { unstaged: ["untracked\uFFFD", "conflicted\uFFFD"], staged: ["staged\uFFFD"] },
      uncommittedSubmodules: [],
      upstream: null,
      branch: null,
    })
  })

  test("skips only the rename of a renamed and modified file whose original path is not UTF-8", () => {
    expect(
      parse(`2 RM ${modes} ${hashes} R100 new.ts`, toInvalidField("? old"), "? after.ts"),
    ).toEqual({
      unstaged: [
        { path: "new.ts", kind: "modified" },
        { path: "after.ts", kind: "untracked" },
      ],
      staged: [],
      skipped: { unstaged: [], staged: ["new.ts"] },
      uncommittedSubmodules: [],
      upstream: null,
      branch: null,
    })
  })

  test("keeps a leading byte order mark in the original path of a rename", () => {
    expect(parse(`2 R. ${modes} ${hashes} R100 new.ts`, "\uFEFFold.ts").staged).toEqual([
      { path: "new.ts", origPath: "\uFEFFold.ts", kind: "renamed" },
    ])
  })

  test("lists the submodules whose unstaged change has no new commit", () => {
    expect(
      parse(
        `1 .M S.M. 160000 160000 160000 ${hashes} dirty`,
        `1 .M SCM. 160000 160000 160000 ${hashes} moved`,
        `1 .D S... 160000 160000 000000 ${hashes} deleted`,
      ),
    ).toMatchObject({ uncommittedSubmodules: ["dirty"] })
  })

  test("ignores the branch oid header and ignored files", () => {
    expect(parse("# branch.oid (initial)", "! build/out.js")).toEqual({
      unstaged: [],
      staged: [],
      skipped: { unstaged: [], staged: [] },
      uncommittedSubmodules: [],
      upstream: null,
      branch: null,
    })
  })

  test("reads how the branch differs from its upstream", () => {
    expect(
      parse(
        "# branch.oid 1111111111111111111111111111111111111111",
        "# branch.head main",
        "# branch.upstream origin/main",
        "# branch.ab +2 -1",
      ),
    ).toMatchObject({
      branch: "main",
      upstream: { name: "origin/main", counts: { ahead: 2, behind: 1 } },
    })
  })

  test("reads an upstream whose branch is gone", () => {
    expect(
      parse(
        "# branch.oid 1111111111111111111111111111111111111111",
        "# branch.head main",
        "# branch.upstream origin/gone",
      ),
    ).toMatchObject({ upstream: { name: "origin/gone", counts: null } })
  })

  test("reads a detached HEAD, which has no upstream", () => {
    expect(
      parse("# branch.oid 1111111111111111111111111111111111111111", "# branch.head (detached)"),
    ).toMatchObject({ upstream: null, branch: null })
  })

  test("reads empty output as no changes", () => {
    expect(parse()).toEqual({
      unstaged: [],
      staged: [],
      skipped: { unstaged: [], staged: [] },
      uncommittedSubmodules: [],
      upstream: null,
      branch: null,
    })
  })

  test("rejects an unknown record", () => {
    expect(() => parse("x what")).toThrow("Unknown git status record")
  })
})

describe("readStatus", () => {
  describe("files moved in the working tree", () => {
    const text = Array.from({ length: 40 }, (_, index) => `line ${index}\n`).join("")
    let repository: TestRepository

    beforeEach(() => {
      repository = createTestRepository()
      repository.write("old.txt", text)
      repository.git(["add", "."])
      repository.git(["commit", "--quiet", "-m", "initial"])
      repository.removePath("old.txt")
    })

    afterEach(() => {
      repository.remove()
    })

    const readUnstaged = async (root = repository.root) =>
      (await readStatus(root, { pairRenames: true })).unstaged

    test("pairs a moved and edited file into a rename, and keeps the other changes", async () => {
      repository.write("dir/[new] ü.txt", `${text}edited\n`)
      repository.write("other.txt", "other\n")
      expect(await readUnstaged()).toEqual([
        { path: "dir/[new] ü.txt", origPath: "old.txt", kind: "renamed" },
        { path: "other.txt", kind: "untracked" },
      ])
    })

    test("pairs a file moved after its edit was staged, which stays staged", async () => {
      repository.write("old.txt", `${text}staged\n`)
      repository.git(["add", "."])
      repository.removePath("old.txt")
      repository.write("new.txt", `${text}staged\n`)
      expect(await readStatus(repository.root, { pairRenames: true })).toMatchObject({
        unstaged: [{ path: "new.txt", origPath: "old.txt", kind: "renamed" }],
        staged: [{ path: "old.txt", kind: "modified" }],
      })
    })

    test("pairs files beside an untracked nested repository", async () => {
      repository.write("new.txt", text)
      repository.git(["init", "--quiet", "nested"])
      expect(await readUnstaged()).toEqual([
        { path: "nested/", kind: "untracked" },
        { path: "new.txt", origPath: "old.txt", kind: "renamed" },
      ])
    })

    test("leaves files that are not similar apart", async () => {
      repository.write("new.txt", "different\n")
      expect(await readUnstaged()).toEqual([
        { path: "old.txt", kind: "deleted" },
        { path: "new.txt", kind: "untracked" },
      ])
    })

    test("leaves files apart without `pairRenames`", async () => {
      repository.write("new.txt", text)
      expect((await readStatus(repository.root)).unstaged).toEqual([
        { path: "old.txt", kind: "deleted" },
        { path: "new.txt", kind: "untracked" },
      ])
    })

    test("leaves files apart when the user's settings turn renames off", async () => {
      repository.git(["config", "status.renames", "false"])
      repository.write("new.txt", text)
      expect(await readUnstaged()).toEqual([
        { path: "old.txt", kind: "deleted" },
        { path: "new.txt", kind: "untracked" },
      ])
    })

    test("pairs files in a linked worktree, whose index lies outside it", async () => {
      repository.git(["worktree", "add", "--quiet", "linked"])
      repository.removePath("linked/old.txt")
      repository.write("linked/new.txt", text)
      expect(await readUnstaged(`${repository.root}/linked`)).toEqual([
        { path: "new.txt", origPath: "old.txt", kind: "renamed" },
      ])
    })

    test("does not pair a file too large to read on every search", async () => {
      repository.write("new.txt", text)
      repository.write("large.txt", "x".repeat(maxRenameTargetBytes + 1))
      repository.write("dir/large.txt", "x".repeat(maxRenameTargetBytes + 1))
      repository.git(["add", "dir"])
      repository.git(["commit", "--quiet", "-m", "large"])
      repository.removePath("dir")
      expect(await readUnstaged()).toEqual([
        { path: "dir/large.txt", kind: "deleted" },
        { path: "large.txt", kind: "untracked" },
        { path: "new.txt", origPath: "old.txt", kind: "renamed" },
      ])
    })

    test("runs no post-index-change hook and no clean filter", async () => {
      const marker = join(repository.root, ".git", "marker")
      const command = `echo ran >> '${marker}'`
      repository.write(".git/hooks/post-index-change", `#!/bin/sh\n${command}\n`)
      chmodSync(join(repository.root, ".git/hooks/post-index-change"), 0o755)
      repository.git(["config", "hook.mark.event", "post-index-change"])
      repository.git(["config", "hook.mark.command", command])
      repository.git(["config", "filter.mark.clean", `${command}; cat`])
      repository.git(["config", "filter.mark.required", "true"])
      repository.write(".git/info/attributes", "*.bin filter=mark\n")
      repository.write("other.bin", "other\n")
      repository.write("new.txt", text)
      expect(await readUnstaged()).toEqual([
        { path: "new.txt", origPath: "old.txt", kind: "renamed" },
        { path: "other.bin", kind: "untracked" },
      ])
      expect(existsSync(marker)).toBe(false)
    })

    test("keeps the contents of git's files, with a split index too", async () => {
      repository.git(["config", "core.splitIndex", "true"])
      repository.git(["update-index", "--split-index"])
      repository.write("new.txt", text)
      const gitDirectory = join(repository.root, ".git")
      const readGitFiles = () =>
        readdirSync(gitDirectory, { recursive: true, encoding: "utf8" })
          .sort()
          .filter(path => statSync(join(gitDirectory, path)).isFile())
          .map(path => [path, readFileSync(join(gitDirectory, path), "base64")])
      const before = readGitFiles()
      expect(await readUnstaged()).toEqual([
        { path: "new.txt", origPath: "old.txt", kind: "renamed" },
      ])
      expect(readGitFiles()).toEqual(before)
    })
  })
})
